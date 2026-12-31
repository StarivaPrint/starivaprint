import type { StoredOrder } from "@starivaprint/orders";

/**
 * Customer-facing projection of a workshop order. Never expose production
 * costs, printer/material assignments, storage keys or notification internals.
 */
export function accountOrderPayload(order: StoredOrder) {
  const { invoice } = order.record;
  const paymentUrl =
    invoice?.url &&
    (invoice.status === "creating" || invoice.status === "pending")
      ? invoice.url
      : undefined;

  return {
    id: order.id,
    created: order.created,
    name: order.name,
    contact: order.contact,
    ...(order.note ? { note: order.note } : {}),
    stage: order.record.stage,
    ...(order.record.due ? { due: order.record.due } : {}),
    ...(invoice ? { payment: invoice.status } : {}),
    ...(invoice?.test ? { paymentTest: true } : {}),
    ...(paymentUrl ? { paymentUrl } : {}),
    ...(order.delivery ? { delivery: order.delivery } : {}),
    ...(order.pickupPoint ? { pickupPoint: order.pickupPoint } : {}),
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
    items: (order.items ?? []).map((line) => ({
      title: line.title,
      details: line.details,
      qty: line.qty,
      subtotal: line.subtotal,
      preview: Boolean(line.previewFileKey),
      ...(typeof line.payload?.slug === "string"
        ? { productSlug: line.payload.slug }
        : {}),
      ...(typeof line.payload?.imageId === "string"
        ? { productImageId: line.payload.imageId }
        : {}),
    })),
    ...(order.total !== undefined ? { total: order.total } : {}),
  };
}
