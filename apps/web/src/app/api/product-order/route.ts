import { initial } from "@starivaprint/orders";
import {
  claimNotification,
  createOrder,
  finishNotification,
  readOrder,
} from "@starivaprint/orders/store";
import { rubles } from "@starivaprint/products";
import { productBySlug } from "@starivaprint/products/store";
import { z } from "zod";
import { notifyOrder } from "../orders/notify";

/**
 * One-product order from the catalog vitrine. The price is always re-read
 * from the database — the client only picks the product and quantity.
 * Idempotent: the client-generated `orderId` is the order's primary key,
 * so a repeated submit of the same form returns the existing order.
 */

const schema = z.object({
  orderId: z.uuid(),
  slug: z.string().trim().min(1).max(200),
  qty: z.coerce.number().int().min(1).max(100),
  name: z.string().trim().min(1).max(100),
  contact: z.string().trim().min(4).max(120),
  pickupPoint: z.string().trim().min(4).max(240),
  note: z.string().trim().max(2000).default(""),
});

const invalid = () => new Response(null, { status: 400 });
const saveFailed = () =>
  Response.json({ error: "save_failed" }, { status: 500 });

async function notify(id: string) {
  const order = await readOrder(id);
  if (!order) return;
  const claim = await claimNotification(id).catch(() => null);
  if (claim?.type !== "claimed") return;
  const shortId = id.slice(0, 8);
  const lines = (order.items ?? []).map(
    (line, index) =>
      `${index + 1}. ${line.title}\n${line.qty} шт. · ${rubles(Math.round(line.subtotal * 100))}`,
  );
  const header = [
    `Заказ из каталога №${shortId}`,
    `${order.name} · ${order.contact}`,
    `ПВЗ Ozon: ${order.pickupPoint ?? "уточнить"}`,
    order.note,
  ]
    .filter(Boolean)
    .join("\n");
  try {
    const result = await notifyOrder(
      shortId,
      header,
      lines,
      `Товары ${rubles((order.total ?? 0) * 100)}`,
      [],
    );
    await finishNotification(id, {
      notification: result.demo ? "demo" : "sent",
      demo: result.demo,
    });
  } catch {
    await finishNotification(id, { notification: "failed" }).catch(() => {});
  }
}

export async function POST(req: Request) {
  let data: z.output<typeof schema>;
  try {
    data = schema.parse(Object.fromEntries(await req.formData()));
  } catch {
    return invalid();
  }

  const existing = await readOrder(data.orderId).catch(() => null);
  if (existing)
    return Response.json({
      id: data.orderId,
      totalCents: Math.round((existing.total ?? 0) * 100),
    });

  const product = await productBySlug(data.slug).catch(() => null);
  if (!product) return Response.json({ error: "gone" }, { status: 409 });
  if (product.stock > 0 && data.qty > product.stock)
    return Response.json({ error: "out_of_stock" }, { status: 409 });

  const totalCents = data.qty * product.priceCents;
  const rubleTotal = totalCents / 100;
  try {
    const created = await createOrder(
      data.orderId,
      {
        name: data.name,
        contact: data.contact,
        note: data.note,
        delivery: "Ozon",
        pickupPoint: data.pickupPoint,
        total: rubleTotal,
        items: [
          {
            title: product.name,
            details: `Артикул ${product.offerId} · ${rubles(product.priceCents)} за шт.`,
            qty: data.qty,
            subtotal: rubleTotal,
            payload: {
              source: "catalog",
              productId: product.id,
              imageId: product.images[0]?.id ?? null,
              offerId: product.offerId,
              slug: product.slug,
            },
          },
        ],
      },
      initial,
    );
    if (!created)
      // Lost the idempotency race — the twin request created it first.
      return Response.json({ id: data.orderId, totalCents });
  } catch {
    return saveFailed();
  }

  await notify(data.orderId).catch(() => {});
  return Response.json({ id: data.orderId, totalCents });
}
