"use client";

import {
  ArrowLeft,
  Check,
  CircleX,
  ClipboardCheck,
  Copy,
  PackageCheck,
  PackageOpen,
  PenLine,
  Printer,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { progress, type TrackPayload } from "~/app/api/orders/track";
import { contactEmail } from "~/app/contact";
import { money } from "~/app/products";
import { env } from "~/env";
import { tryShareHash } from "~/features/configurator/projects";

const steps = [
  { label: "Заявка принята", hint: "Макет у мастера", icon: ClipboardCheck },
  { label: "В работе", hint: "Печать на принтере", icon: Printer },
  { label: "Готово", hint: "Контроль качества", icon: PackageCheck },
  { label: "Выдано", hint: "Заказ у вас", icon: PackageOpen },
];

const PAYMENT_LABEL: Record<NonNullable<TrackPayload["payment"]>, string> = {
  creating: "Ожидает оплаты",
  pending: "Ожидает оплаты",
  succeeded: "Оплачен",
  canceled: "Платёж отменён",
};

function editLink(input: unknown) {
  const line = input as { qty?: number; custom?: Record<string, unknown> };
  if (!line?.custom || !line.qty) return;
  const hash = tryShareHash({ ...line.custom, q: line.qty });
  return hash ? `/${hash}` : undefined;
}

const date = (iso: string, timeZone?: "UTC") =>
  new Date(iso).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  });

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error" }
  | { kind: "ready"; order: TrackPayload; updated: Date };

export function Tracking({ id }: { id: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load(manual = false) {
      if (manual) setRefreshing(true);
      try {
        const response = await fetch(`/api/orders/${id}`, {
          cache: "no-store",
        });
        if (cancelled) return;
        if (response.status === 404) setState({ kind: "missing" });
        else if (!response.ok) setState({ kind: "error" });
        else
          setState({
            kind: "ready",
            order: await response.json(),
            updated: new Date(),
          });
      } catch {
        if (!cancelled) setState({ kind: "error" });
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    }
    load();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 30000);
    const wake = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [id]);

  const order = state.kind === "ready" ? state.order : undefined;
  const updated = state.kind === "ready" ? state.updated : undefined;
  const step = order ? progress(order.stage) : 0;
  const cancelled = order?.stage === "Отменена";
  const paid = order?.payment === "succeeded" && !order.paymentTest;
  const accountUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/orders?attach=${id}`;

  return (
    <div className="track-wrap">
      <header className="track-head">
        <a className="logo" href="/">
          <img src="/mark.svg" alt="" />
          Stariva<span>Print</span>
        </a>
        <div className="track-head-actions">
          <a
            className="account-entry account-entry-wide"
            href={accountUrl}
            aria-label="Сохранить в кабинете"
          >
            <UserRound size={15} aria-hidden="true" />
            <span>Сохранить в кабинете</span>
          </a>
          <a className="track-back" href="/">
            <ArrowLeft size={16} />В магазин
          </a>
        </div>
      </header>

      {state.kind === "loading" && (
        <p className="track-note">Загружаем заказ…</p>
      )}
      {state.kind === "missing" && (
        <div className="track-note">
          <h1>Заказ не найден</h1>
          <p>
            Проверьте ссылку из подтверждения заказа. Если она верная, напишите
            нам на {contactEmail}.
          </p>
        </div>
      )}
      {state.kind === "error" && (
        <div className="track-note">
          <h1>Не удалось загрузить заказ</h1>
          <p>Обновите страницу через минуту — мы уже разбираемся.</p>
        </div>
      )}

      {order && (
        <>
          <section className="track-hero">
            <div className="track-hello">
              <p className="track-order">
                Заказ № {order.id.slice(0, 8)} · от {date(order.created)}
              </p>
              <h1>
                {cancelled
                  ? "Заказ отменён"
                  : step >= 3
                    ? `${order.name}, заказ выдан`
                    : step === 2
                      ? `${order.name}, заказ готов!`
                      : `${order.name}, мы работаем над заказом`}
              </h1>
              <div className="track-chips">
                {order.due && !cancelled && step < 3 && (
                  <span className="chip">
                    Готовность до {date(order.due, "UTC")}
                  </span>
                )}
                {order.payment && (
                  <span className={paid ? "chip paid" : "chip"}>
                    {order.payment === "succeeded" && order.paymentTest
                      ? "Тестовый платёж выполнен"
                      : PAYMENT_LABEL[order.payment]}
                  </span>
                )}
                <button
                  type="button"
                  className="chip copy"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(location.href);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Скопирована" : "Ссылка на заказ"}
                </button>
                <a className="chip copy" href={accountUrl}>
                  <UserRound size={14} />В личный кабинет
                </a>
              </div>
            </div>
            <button
              type="button"
              className="track-refresh"
              disabled={refreshing}
              onClick={() => {
                setRefreshing(true);
                fetch(`/api/orders/${id}`, { cache: "no-store" })
                  .then((r) => (r.ok ? r.json() : Promise.reject()))
                  .then((next) =>
                    setState({
                      kind: "ready",
                      order: next,
                      updated: new Date(),
                    }),
                  )
                  .catch(() => setState({ kind: "error" }))
                  .finally(() => setRefreshing(false));
              }}
              aria-label="Обновить статус"
            >
              <RefreshCw size={16} className={refreshing ? "spin" : ""} />
              {updated?.toLocaleTimeString("ru-RU", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </button>
          </section>

          {cancelled ? (
            <div className="track-cancelled">
              <CircleX size={20} />
              Заказ отменён. Если это ошибка, свяжитесь с нами — {contactEmail}.
            </div>
          ) : (
            <ol
              className="track-flow"
              style={{ "--done": step / (steps.length - 1) } as object}
            >
              {steps.map((s, index) => {
                const Icon = s.icon;
                const stateName =
                  index < step ? "done" : index === step ? "now" : "next";
                return (
                  <li key={s.label} data-state={stateName}>
                    <span className="node">
                      <Icon size={19} />
                    </span>
                    <strong>{s.label}</strong>
                    <small>{s.hint}</small>
                  </li>
                );
              })}
            </ol>
          )}

          {order.items.length > 0 && (
            <section className="track-items">
              <h2>Состав заказа</h2>
              {order.items.map((line, index) => {
                const edit = line.input ? editLink(line.input) : undefined;
                return (
                  <article className="track-line" key={index}>
                    {line.preview ? (
                      <img
                        src={`/api/orders/${id}/preview/${index}`}
                        alt={`Макет — ${line.title}`}
                        width={96}
                        height={96}
                        loading="lazy"
                      />
                    ) : (
                      <div className="no-preview" aria-hidden />
                    )}
                    <div className="line-info">
                      <h3>{line.title}</h3>
                      {line.details && <p>{line.details}</p>}
                      {edit && (
                        <a className="edit-link" href={edit}>
                          <PenLine size={14} />
                          Открыть макет в студии
                        </a>
                      )}
                    </div>
                    <div className="line-total">
                      <span>{line.qty} шт.</span>
                      <strong>{money(line.subtotal)}</strong>
                    </div>
                  </article>
                );
              })}
              {order.total !== undefined && (
                <div className="track-total">
                  <span>Итого</span>
                  <strong>{money(order.total)}</strong>
                </div>
              )}
            </section>
          )}

          {order.business && (
            <section className="track-items">
              <h2>Запрос расчёта</h2>
              <p className="track-b2b">
                {order.business.company} · {order.business.quantity} шт.
                {order.business.requestedDate &&
                  ` · желаемая дата ${date(order.business.requestedDate, "UTC")}`}
              </p>
              {order.stage === "Новая" && (
                <p className="track-note-inline">
                  Мы готовим расчёт и свяжемся с вами.
                </p>
              )}
            </section>
          )}

          <footer className="track-foot">
            <p>
              Вопросы по заказу — {contactEmail}. Статус обновляется
              автоматически.
            </p>
          </footer>
        </>
      )}
    </div>
  );
}
