import { createHash, randomUUID } from "node:crypto";
import type { Catalog } from "@starivaprint/catalog";
import { publishedCatalog } from "@starivaprint/catalog/store";
import { initial, type NewOrder, type StoredOrder } from "@starivaprint/orders";
import {
  claimNotification,
  createOrder,
  finishNotification,
  readOrder,
} from "@starivaprint/orders/store";
import {
  downloadObject,
  isStorageConfigured,
  uploadBufferToS3,
} from "@starivaprint/storage";
import { z } from "zod";
import {
  canOrder,
  details,
  item,
  money,
  subtotal,
  title,
  total,
} from "../../products";
import { notifyOrder } from "./notify";

const contact = z.object({
  name: z.string().trim().min(1).max(100),
  contact: z.string().trim().min(4).max(120),
  pickupPoint: z.string().trim().min(2).max(240).optional(),
  note: z.string().trim().max(2000),
});
const business = z.object({
  company: z.string().trim().min(1).max(120),
  quantity: z.coerce.number().int().min(1).max(100000),
  requestedDate: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.iso.date().optional(),
  ),
});
const schema = contact
  .extend({
    delivery: z.literal("Ozon").default("Ozon"),
    kind: z.literal("b2b").optional(),
    ...business.partial().shape,
    items: z
      .string()
      .transform((s) => JSON.parse(s))
      .pipe(z.array(item).max(200))
      .optional(),
  })
  .transform(({ kind, company, quantity, requestedDate, ...data }, ctx) => {
    if (kind === "b2b") {
      const result = business.safeParse({ company, quantity, requestedDate });
      if (!result.success || !data.pickupPoint || data.items) {
        ctx.addIssue({ code: "custom", message: "Invalid business request" });
        return z.NEVER;
      }
      return { ...data, business: result.data };
    }
    if (data.items && (data.pickupPoint?.length ?? 0) < 4) {
      ctx.addIssue({ code: "custom", message: "Missing Ozon pickup point" });
      return z.NEVER;
    }
    return { ...data, business: undefined };
  });

const orderId = z.uuidv4();
const invalid = () => new Response(null, { status: 400 });
const saveFailed = () =>
  Response.json({ error: "save_failed" }, { status: 500 });
const storageFailed = () =>
  Response.json({ error: "storage_unavailable" }, { status: 503 });

function sha256(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 24);
}

function previewBytes(dataUrl: string) {
  const encoded = dataUrl.split(",")[1];
  return encoded ? Uint8Array.from(Buffer.from(encoded, "base64")) : null;
}

function payloadFor(line: z.infer<typeof item>) {
  const custom = line.custom
    ? Object.fromEntries(
        Object.entries(line.custom).filter(([key]) => key !== "png"),
      )
    : undefined;
  return {
    input: {
      id: line.id,
      size: line.size,
      color: line.color,
      qty: line.qty,
      ...(custom ? { custom } : {}),
      ...(line.design ? { design: line.design } : {}),
    },
  };
}

async function uploadOrderFiles(
  id: string,
  data: z.output<typeof schema>,
  file: FormDataEntryValue | null,
  catalog: Catalog,
): Promise<NewOrder> {
  const attachmentFile = file instanceof File && file.size ? file : null;
  const lines = data.items ?? [];
  const hasPreviews = lines.some((line) => line.custom?.png);
  if ((attachmentFile || hasPreviews) && !isStorageConfigured())
    throw new Error("storage_unavailable");

  let attachment: NewOrder["attachment"];
  if (attachmentFile) {
    const bytes = new Uint8Array(await attachmentFile.arrayBuffer());
    const safeName = attachmentFile.name
      .replace(/[^A-Za-z0-9._-]/g, "_")
      .slice(0, 120);
    const fileKey = `orders/${id}/attachment-${sha256(bytes)}-${safeName}`;
    await uploadBufferToS3(
      fileKey,
      bytes,
      attachmentFile.type || "application/octet-stream",
    );
    attachment = {
      fileName: attachmentFile.name,
      fileKey,
      fileSize: attachmentFile.size,
      ...(attachmentFile.type ? { contentType: attachmentFile.type } : {}),
    };
  }

  const items = lines.length
    ? await Promise.all(
        lines.map(async (line, index) => {
          let previewFileKey: string | undefined;
          const png = line.custom?.png;
          if (png) {
            const bytes = previewBytes(png);
            if (!bytes?.length) throw new Error("invalid_preview");
            previewFileKey = `orders/${id}/items/${index}-${sha256(bytes)}.png`;
            await uploadBufferToS3(previewFileKey, bytes, "image/png");
          }
          return {
            title: title(line, catalog) ?? "Изделие",
            details: details(line),
            qty: line.qty,
            subtotal: subtotal(lines, index, catalog),
            ...(previewFileKey ? { previewFileKey } : {}),
            payload: payloadFor(line),
          };
        }),
      )
    : undefined;

  return {
    name: data.name,
    contact: data.contact,
    note: data.note,
    ...(data.delivery ? { delivery: data.delivery } : {}),
    ...(data.pickupPoint ? { pickupPoint: data.pickupPoint } : {}),
    ...(data.business ? { business: data.business } : {}),
    ...(attachment ? { attachment } : {}),
    ...(data.items ? { total: total(data.items, catalog) } : {}),
    ...(items ? { items } : {}),
  };
}

async function notificationPhotos(order: StoredOrder) {
  return Promise.all(
    (order.items ?? []).map(async (line) => {
      if (!line.previewFileKey || !isStorageConfigured()) return {};
      try {
        const object = await downloadObject(line.previewFileKey);
        return { png: object.body };
      } catch {
        return {};
      }
    }),
  );
}

async function notifySavedOrder(order: StoredOrder) {
  const id = order.id;
  if (!order.items && !order.business) return Response.json({ id });
  const pending = () =>
    Response.json({ id, notification: "pending" }, { status: 202 });

  let claim: Awaited<ReturnType<typeof claimNotification>>;
  try {
    claim = await claimNotification(id);
  } catch {
    return pending();
  }
  if (claim.type === "pending") return pending();
  if (claim.type === "completed")
    return Response.json({ ...claim.outcome, id });

  const items = order.items ?? [];
  const business = order.business;
  const shortId = id.slice(0, 8);
  const header = [
    (business ? "B2B · Запрос расчёта №" : "Заказ №") + shortId,
    ...(business
      ? [
          `${business.company} · ${business.quantity} шт.`,
          `Желаемая дата: ${business.requestedDate ?? "обсудить"}`,
        ]
      : []),
    order.name + " · " + order.contact,
    "Доставка — " + (order.delivery || "по согласованию"),
    ...(order.pickupPoint ? [order.pickupPoint] : []),
    order.note,
  ].join("\n");
  const cards = items.map(
    (line, index) =>
      index +
      1 +
      ". " +
      line.title +
      " · " +
      line.details +
      "\n" +
      line.qty +
      " шт. · " +
      money(line.subtotal),
  );
  let outcome: { notification: "sent" | "demo" | "failed"; demo?: string };
  try {
    const result = await notifyOrder(
      shortId,
      header,
      cards,
      business ? "Требуется расчёт" : "Товары " + money(order.total!),
      await notificationPhotos(order),
    );
    outcome = {
      notification: result.demo ? "demo" : "sent",
      demo: result.demo,
    };
  } catch {
    outcome = { notification: "failed" };
  }
  try {
    await finishNotification(id, outcome);
  } catch {
    return pending();
  }
  return Response.json(
    { ...outcome, id },
    { status: outcome.notification === "failed" ? 202 : 200 },
  );
}

export async function POST(req: Request) {
  const key = orderId.safeParse(
    req.headers.get("Idempotency-Key") ?? randomUUID(),
  );
  if (!key.success || Number(req.headers.get("content-length")) > 11000000)
    return invalid();
  const id = key.data;
  let existing: StoredOrder | null;
  try {
    existing = await readOrder(id);
  } catch {
    return saveFailed();
  }
  if (existing) return notifySavedOrder(existing);

  let data: z.output<typeof schema>;
  let file: FormDataEntryValue | null;
  let revision: FormDataEntryValue | null;
  try {
    const form = await req.formData();
    revision = form.get("catalogVersion");
    data = schema.parse(Object.fromEntries(form));
    file = form.get("file");
    if (!data.items && data.note.length < 2) return invalid();
    if (data.items && !data.items.length) return invalid();
    if (
      file &&
      (!(file instanceof File) ||
        file.size > 10000000 ||
        (file.size && !/\.(jpg|jpeg|png|webp|pdf|stl)$/i.test(file.name)))
    )
      return invalid();
  } catch {
    return invalid();
  }
  try {
    const catalog = await publishedCatalog();
    if (
      data.items?.some(
        (line) =>
          !line.custom &&
          !line.design &&
          (String(catalog.version) !==
            (typeof revision === "string" ? revision : "0") ||
            !canOrder(catalog, line)),
      )
    ) {
      return Response.json({ error: "catalog_changed" }, { status: 409 });
    }
    const order = await uploadOrderFiles(id, data, file, catalog);
    await createOrder(id, order, initial);
    existing = await readOrder(id);
  } catch (error) {
    if (error instanceof Error && error.message === "storage_unavailable")
      return storageFailed();
    return saveFailed();
  }
  return existing ? notifySavedOrder(existing) : saveFailed();
}

export async function PATCH(req: Request) {
  const key = orderId.safeParse(req.headers.get("Idempotency-Key"));
  if (!key.success) return invalid();
  try {
    const existing = await readOrder(key.data);
    if (!existing?.items && !existing?.business)
      return new Response(null, { status: 404 });
    return notifySavedOrder(existing);
  } catch {
    return new Response(null, { status: 500 });
  }
}
