"use client";

import { rubles } from "@starivaprint/products";
import { type FormEvent, useRef, useState } from "react";
import { env } from "~/env";

type Props = {
  slug: string;
  name: string;
  priceCents: number;
  stock: number;
};

type Done = { id: string; totalCents: number };

export function OrderForm({ slug, name, priceCents, stock }: Props) {
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const maxQty = stock > 0 ? Math.min(stock, 10) : 10;
  // Client-generated idempotency key: resubmitting the same form instance
  // never creates a duplicate order.
  const orderId = useRef(crypto.randomUUID());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    for (const key of ["name", "contact", "pickupPoint"] as const) {
      const input = form.elements.namedItem(key) as HTMLInputElement;
      if (
        input.value.trim().length <
        (key === "pickupPoint" ? 4 : key === "name" ? 1 : 4)
      ) {
        input.setCustomValidity(
          key === "name"
            ? "Укажите имя"
            : key === "contact"
              ? "Укажите телефон или аккаунт для связи"
              : "Укажите город и адрес пункта выдачи",
        );
        input.reportValidity();
        return;
      }
    }
    setBusy(true);
    setError("");
    try {
      const body = new FormData(form);
      body.set("slug", slug);
      body.set("qty", String(qty));
      body.set("orderId", orderId.current);
      const response = await fetch("/api/product-order", {
        method: "POST",
        body,
      });
      if (!response.ok) {
        setError(
          response.status === 400
            ? "Проверьте введённые данные."
            : response.status === 409
              ? "Этот товар только что закончился или снят с витрины. Обновите страницу."
              : "Не удалось сохранить заказ. Попробуйте позже.",
        );
        return;
      }
      setDone(await response.json());
    } catch {
      setError("Нет связи с сервером. Повторите отправку.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    const accountUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/orders?attach=${done.id}`;
    return (
      <div className="shop-order-done" role="status">
        <h2>Заказ принят!</h2>
        <p>
          Мы свяжемся с вами для подтверждения. Сумма:{" "}
          <strong>{rubles(done.totalCents)}</strong>
        </p>
        <div className="shop-order-actions">
          <a className="primary shop-track" href={`/track/${done.id}`}>
            Отслеживать заказ
          </a>
          <a className="secondary shop-track" href={accountUrl}>
            Сохранить в кабинете
          </a>
        </div>
      </div>
    );
  }

  return (
    <form
      className="shop-order"
      onSubmit={submit}
      onInput={(event) => {
        if (event.target instanceof HTMLInputElement)
          event.target.setCustomValidity("");
        setError("");
      }}
    >
      <div className="shop-qty">
        <button
          type="button"
          aria-label="Уменьшить количество"
          disabled={qty <= 1}
          onClick={() => setQty(Math.max(1, qty - 1))}
        >
          −
        </button>
        <span>{qty} шт.</span>
        <button
          type="button"
          aria-label="Увеличить количество"
          disabled={qty >= maxQty}
          onClick={() => setQty(Math.min(maxQty, qty + 1))}
        >
          +
        </button>
        <strong>{rubles(qty * priceCents)}</strong>
      </div>
      <label>
        Ваше имя
        <input
          name="name"
          autoComplete="name"
          required
          maxLength={100}
          placeholder="Как к вам обращаться?"
        />
      </label>
      <label>
        Телефон, Telegram или WhatsApp
        <input
          name="contact"
          autoComplete="tel"
          required
          minLength={4}
          maxLength={120}
          placeholder="+7 или @username"
        />
      </label>
      <label>
        Город и адрес ПВЗ Ozon
        <input
          name="pickupPoint"
          required
          minLength={4}
          maxLength={240}
          placeholder="Город, улица, дом"
        />
      </label>
      <label>
        Комментарий
        <input
          name="note"
          maxLength={2000}
          placeholder={`Пожелания к заказу «${name}»`}
        />
      </label>
      {error && (
        <p role="alert" className="shop-order-error">
          {error}
        </p>
      )}
      <button type="submit" className="primary shop-submit" disabled={busy}>
        {busy ? "Оформляем…" : `Заказать за ${rubles(qty * priceCents)}`}
      </button>
    </form>
  );
}
