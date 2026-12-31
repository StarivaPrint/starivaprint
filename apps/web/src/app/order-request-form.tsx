"use client";

import {
  ArrowRight,
  CircleCheck,
  PackageSearch,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";
import { env } from "~/env";

export type Receipt = {
  id: string;
  demo?: string;
  notification?: "sent" | "demo" | "failed" | "pending";
};

export function OrderRequestForm({
  business = false,
  done,
}: {
  business?: boolean;
  done?: (receipt: Receipt) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt>();
  const attempt = useRef<{ id: string; body: FormData }>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    for (const key of ["name", "contact"]) {
      const input = form.elements.namedItem(key) as HTMLInputElement;
      if (input.value.trim().length < (key === "name" ? 1 : 4)) {
        input.setCustomValidity(
          key === "name"
            ? "Укажите имя"
            : "Укажите телефон или аккаунт для связи",
        );
        input.reportValidity();
        return;
      }
    }
    if (!attempt.current) {
      const body = new FormData(form);
      body.set("delivery", "Ozon");
      attempt.current = { id: crypto.randomUUID(), body };
    }
    const submitted = attempt.current;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Idempotency-Key": submitted.id },
        body: submitted.body,
      });
      if (!response.ok) {
        if (
          response.status === 400 ||
          (await response.json().catch(() => null))?.error === "save_failed"
        ) {
          attempt.current = null;
          setError(
            response.status === 400
              ? "Проверьте введённые данные и параметры заказа."
              : "Не удалось сохранить заявку. Попробуйте позже.",
          );
          return;
        }
        throw Error();
      }
      const next: Receipt = await response.json();
      attempt.current = null;
      form.reset();
      if (done) done(next);
      else setReceipt(next);
    } catch {
      setError("Не удалось получить ответ. Повторите отправку той же заявки.");
    } finally {
      setBusy(false);
    }
  }

  function edit(event: FormEvent<HTMLFormElement>) {
    if (event.target instanceof HTMLInputElement)
      event.target.setCustomValidity("");
    attempt.current = null;
    setError("");
  }

  if (!done && receipt) {
    const accountUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/orders?attach=${receipt.id}`;
    return (
      <div className="request-success" role="status">
        <CircleCheck aria-hidden="true" />
        <h3>Заявка отправлена</h3>
        <p>
          Номер заявки № {receipt.id.slice(0, 8)}. Свяжемся с вами для расчёта.
        </p>
        {receipt.notification === "failed" ||
        receipt.notification === "pending" ? (
          <p>
            Заявка сохранена, но уведомление мастерской ещё не подтверждено — мы
            увидим её в системе.
          </p>
        ) : null}
        <div className="request-success-actions">
          <a className="primary" href={`/track/${receipt.id}`}>
            <PackageSearch size={17} aria-hidden="true" />
            Отслеживать заявку
          </a>
          <a className="secondary" href={accountUrl}>
            <UserRound size={16} aria-hidden="true" />
            Сохранить в кабинете
          </a>
        </div>
        <button
          type="button"
          className="request-again"
          onClick={() => setReceipt(undefined)}
        >
          Отправить ещё одну заявку
        </button>
      </div>
    );
  }

  return (
    <form
      className={business ? "business-form" : "request-form"}
      onSubmit={submit}
      onInput={edit}
    >
      {business && (
        <>
          <input type="hidden" name="kind" value="b2b" />
          <label>
            Компания или бренд
            <input
              name="company"
              required
              maxLength={120}
              autoComplete="organization"
              placeholder="Название компании или ИП"
            />
          </label>
          <div className="batch-fields">
            <label>
              Тираж, шт.
              <input
                type="number"
                name="quantity"
                required
                min={1}
                max={100000}
                placeholder="100"
              />
            </label>
            <label>
              Желаемая дата
              <input type="date" name="requestedDate" />
            </label>
          </div>
          <label>
            Город доставки Ozon
            <input
              name="pickupPoint"
              autoComplete="address-level2"
              placeholder="Например, Москва"
              required
              minLength={2}
              maxLength={240}
            />
          </label>
        </>
      )}
      <input
        required
        name="name"
        maxLength={100}
        placeholder="Ваше имя"
        aria-label="Ваше имя"
        autoComplete="name"
      />
      <input
        required
        name="contact"
        minLength={4}
        maxLength={120}
        placeholder={
          business
            ? "Рабочая почта, телефон или Telegram"
            : "Телефон или Telegram / WhatsApp"
        }
        aria-label="Контакт"
        autoComplete={business ? "email" : "tel"}
      />
      <textarea
        name="note"
        required
        minLength={2}
        maxLength={2000}
        placeholder={
          business
            ? "Что печатаем? Укажите размеры, цвета, требования к логотипу и упаковке."
            : "Расскажите о своей идее"
        }
        aria-label="Описание идеи"
      />
      <label>
        Фото, макет или 3D-модель до 10 МБ
        <input
          type="file"
          name="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf,.stl"
        />
      </label>
      <small>
        Доставка в ПВЗ Ozon. Оплата через ЮKassa после согласования. Отправляя
        заявку, вы принимаете <Link href="/legal/offer">условия оферты</Link> и
        даёте{" "}
        <Link href="/legal/consent">
          согласие на обработку персональных данных
        </Link>
        .
      </small>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="primary">
        {busy
          ? "Отправляем…"
          : business
            ? "Запросить расчёт"
            : "Отправить заявку"}
        <ArrowRight aria-hidden="true" />
      </button>
    </form>
  );
}
