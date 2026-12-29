import type { StoredOrder } from "@starivaprint/orders";

/** Sanitized customer-facing view of an order. The order id is the secret:
 *  contact details, pickup point and file keys never leave the server. */
export function trackPayload(order: StoredOrder) {
  const { invoice } = order.record;
  return {
    id: order.id,
    created: order.created,
    name: order.name.split(" ")[0] ?? order.name,
    stage: order.record.stage,
    ...(order.record.due ? { due: order.record.due } : {}),
    ...(invoice ? { payment: invoice.status } : {}),
    ...(invoice?.test ? { paymentTest: true } : {}),
    ...(order.business
      ? {
          business: {
            company: order.business.company,
            quantity: order.business.quantity,
            ...(order.business.requestedDate
              ? { requestedDate: order.business.requestedDate }
              : {}),
          },
        }
      : {}),
    ...(order.delivery ? { delivery: order.delivery } : {}),
    items: (order.items ?? []).map((line) => ({
      title: line.title,
      details: line.details,
      qty: line.qty,
      subtotal: line.subtotal,
      preview: Boolean(line.previewFileKey),
      ...(line.payload?.input ? { input: line.payload.input } : {}),
    })),
    ...(order.total !== undefined ? { total: order.total } : {}),
  };
}

export type TrackPayload = ReturnType<typeof trackPayload>;

export const flow = ["Новая", "В работе", "Готова", "Выдана"] as const;

/** Progress through production as a step index; -1 when cancelled. */
export function progress(stage: string) {
  if (stage === "Отменена") return -1;
  const index = (flow as readonly string[]).indexOf(stage);
  return index < 0 ? 0 : index;
}
