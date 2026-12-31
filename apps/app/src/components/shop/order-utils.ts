import type { RouterOutputs } from "@starivaprint/api";

type ShopOverview = RouterOutputs["shop"]["overview"];
export type AccountOrder = ShopOverview["orders"][number];

export const orderFlow = ["Новая", "В работе", "Готова", "Выдана"] as const;

export function stageIndex(stage: string) {
  const index = (orderFlow as readonly string[]).indexOf(stage);
  return Math.max(index, 0);
}

export function stageProgress(stage: string) {
  if (stage === "Отменена") return 0;
  return ((stageIndex(stage) + 1) / orderFlow.length) * 100;
}

export function stageBadgeVariant(
  stage: string,
): "default" | "secondary" | "outline" | "destructive" {
  if (stage === "Отменена") return "destructive";
  if (stage === "Выдана" || stage === "Готова") return "default";
  if (stage === "В работе") return "secondary";
  return "outline";
}

export function money(value: number) {
  return `${value.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ₽`;
}

export function moneyCents(cents: number) {
  return money(cents / 100);
}

const russianPlural = new Intl.PluralRules("ru-RU");

export function pluralRu(
  count: number,
  one: string,
  few: string,
  many: string,
) {
  const form = russianPlural.select(count);
  return form === "one" ? one : form === "few" ? few : many;
}

export function formatDate(iso: string, timeZone?: "UTC") {
  return new Date(iso).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  });
}

export function orderTitle(order: AccountOrder) {
  return (
    order.items[0]?.title ??
    (order.business
      ? `Тираж для ${order.business.company}`
      : "Заказ мастерской")
  );
}

export function orderSummary(order: AccountOrder) {
  if (order.items.length) {
    const names = order.items.slice(0, 2).map((item) => item.title);
    const rest = order.items.length - names.length;
    return `${names.join(" · ")}${rest > 0 ? ` · ещё ${rest}` : ""}`;
  }
  if (order.business) {
    return `${order.business.quantity.toLocaleString("ru-RU")} шт. · запрос расчёта`;
  }
  return "Индивидуальный заказ";
}

export function paymentLabel(payment: AccountOrder["payment"] | undefined) {
  if (!payment) return;
  return {
    creating: "Ожидает оплаты",
    pending: "Ожидает оплаты",
    succeeded: "Оплачен",
    canceled: "Платёж отменён",
  }[payment];
}

export function stripTrailingSlash(url: string) {
  return url.replace(/\/+$/, "");
}
