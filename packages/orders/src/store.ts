import {
  and,
  asc,
  type Database,
  db as defaultDb,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  or,
  shopOrder,
  shopOrderItem,
  shopOrderProduction,
  sql,
  syncState,
  workshopResource,
} from "@starivaprint/db";
import { z } from "zod";
import {
  initial,
  type NewOrder,
  newOrder,
  type Production,
  production,
  type Resource,
  resource,
  type StoredOrder,
} from "./index";

const cents = (value: number) => Math.round(value * 100);
const optionalCents = (value: number | undefined) =>
  value === undefined ? null : cents(value);
const rubles = (value: number | null) =>
  value === null ? undefined : value / 100;

type OrderRow = typeof shopOrder.$inferSelect;
type ItemRow = typeof shopOrderItem.$inferSelect;
type ProductionRow = typeof shopOrderProduction.$inferSelect;
type ResourceRow = typeof workshopResource.$inferSelect;

function productionValues(record: Production, version: number) {
  const parsed = production.parse(record);
  return {
    version,
    invoice: (parsed.invoice ?? null) as Record<string, unknown> | null,
    due: parsed.due ?? null,
    plannedMinutes: parsed.plannedMinutes,
    materialId: parsed.materialId ?? null,
    printerId: parsed.printerId ?? null,
    stage: parsed.stage,
    receivedCents: cents(parsed.received),
    grams: parsed.grams,
    perKgCents: cents(parsed.perKg),
    minutes: parsed.minutes,
    perHourCents: cents(parsed.perHour),
    otherCents: cents(parsed.other),
    updatedAt: new Date(),
  };
}

function mapProduction(row: ProductionRow | undefined) {
  if (!row) return { version: 0, record: initial };
  return {
    version: row.version,
    record: production.parse({
      invoice: row.invoice ?? undefined,
      due: row.due ?? undefined,
      plannedMinutes: row.plannedMinutes,
      materialId: row.materialId ?? undefined,
      printerId: row.printerId ?? undefined,
      stage: row.stage,
      received: row.receivedCents / 100,
      grams: row.grams,
      perKg: row.perKgCents / 100,
      minutes: row.minutes,
      perHour: row.perHourCents / 100,
      other: row.otherCents / 100,
    }),
  };
}

function mapOrder(
  row: OrderRow,
  itemRows: ItemRow[],
  productionRow: ProductionRow | undefined,
): StoredOrder {
  const { version, record } = mapProduction(productionRow);
  const items = itemRows
    .sort((a, b) => a.position - b.position)
    .map((item) => ({
      title: item.title,
      details: item.details,
      qty: item.qty,
      subtotal: item.subtotalCents / 100,
      previewFileKey: item.previewFileKey ?? undefined,
      payload: item.payload ?? undefined,
    }));
  return {
    id: row.id,
    userId: row.userId ?? undefined,
    created: row.createdAt.toISOString(),
    name: row.name,
    contact: row.contact,
    note: row.note,
    delivery: row.delivery ?? undefined,
    pickupPoint: row.pickupPoint ?? undefined,
    business:
      row.businessCompany && row.businessQuantity
        ? {
            company: row.businessCompany,
            quantity: row.businessQuantity,
            requestedDate: row.businessRequestedDate ?? undefined,
          }
        : undefined,
    attachment: row.attachmentFileName ?? undefined,
    attachmentFileKey: row.attachmentFileKey ?? undefined,
    attachmentFileSize: row.attachmentFileSize ?? undefined,
    attachmentContentType: row.attachmentContentType ?? undefined,
    total: rubles(row.totalCents),
    items: items.length ? items : undefined,
    version,
    record,
  };
}

function mapResource(row: ResourceRow): Resource {
  return resource.parse({
    id: row.id,
    kind: row.kind,
    name: row.name,
    rate: row.rateCents / 100,
    color: row.color ?? undefined,
    received: row.receivedGrams ?? undefined,
    threshold: row.thresholdGrams ?? undefined,
    state: row.state ?? undefined,
  });
}

export async function createOrder(
  id: string,
  data: NewOrder,
  record: Production,
  database: Database = defaultDb,
) {
  const orderId = z.uuidv4().parse(id);
  const input = newOrder.parse(data);
  const createdAt = new Date();
  return database.transaction(async (tx) => {
    const inserted = await tx
      .insert(shopOrder)
      .values({
        id: orderId,
        createdAt,
        name: input.name,
        contact: input.contact,
        note: input.note,
        delivery: input.delivery ?? null,
        pickupPoint: input.pickupPoint ?? null,
        businessCompany: input.business?.company ?? null,
        businessQuantity: input.business?.quantity ?? null,
        businessRequestedDate: input.business?.requestedDate ?? null,
        attachmentFileName: input.attachment?.fileName ?? null,
        attachmentFileKey: input.attachment?.fileKey ?? null,
        attachmentFileSize: input.attachment?.fileSize ?? null,
        attachmentContentType: input.attachment?.contentType ?? null,
        totalCents: optionalCents(input.total),
      })
      .onConflictDoNothing()
      .returning({ id: shopOrder.id });
    if (!inserted[0]) return false;

    if (input.items?.length) {
      await tx.insert(shopOrderItem).values(
        input.items.map((item, position) => ({
          orderId,
          position,
          title: item.title,
          details: item.details,
          qty: item.qty,
          subtotalCents: cents(item.subtotal),
          previewFileKey: item.previewFileKey ?? null,
          payload: (item.payload ?? null) as Record<string, unknown> | null,
        })),
      );
    }

    await tx.insert(shopOrderProduction).values({
      orderId,
      ...productionValues(record, 1),
    });
    return true;
  });
}

export async function readOrder(
  id: string,
  database: Database = defaultDb,
): Promise<StoredOrder | null> {
  const orderId = z.uuidv4().parse(id);
  const rows = await database
    .select()
    .from(shopOrder)
    .where(eq(shopOrder.id, orderId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const [items, productionRows] = await Promise.all([
    database
      .select()
      .from(shopOrderItem)
      .where(eq(shopOrderItem.orderId, orderId))
      .orderBy(asc(shopOrderItem.position)),
    database
      .select()
      .from(shopOrderProduction)
      .where(eq(shopOrderProduction.orderId, orderId))
      .limit(1),
  ]);
  return mapOrder(row, items, productionRows[0]);
}

async function mapOrderRows(rows: OrderRow[], database: Database) {
  const ids = rows.map((row) => row.id);
  if (!ids.length) return [];
  const [items, productionRows] = await Promise.all([
    database
      .select()
      .from(shopOrderItem)
      .where(inArray(shopOrderItem.orderId, ids))
      .orderBy(asc(shopOrderItem.position)),
    database
      .select()
      .from(shopOrderProduction)
      .where(inArray(shopOrderProduction.orderId, ids)),
  ]);
  const itemsByOrder = new Map<string, ItemRow[]>();
  for (const item of items) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }
  const productionByOrder = new Map(
    productionRows.map((row) => [row.orderId, row]),
  );
  return rows.map((row) =>
    mapOrder(
      row,
      itemsByOrder.get(row.id) ?? [],
      productionByOrder.get(row.id),
    ),
  );
}

export async function loadOrders(database: Database = defaultDb) {
  const rows = await database
    .select()
    .from(shopOrder)
    .orderBy(desc(shopOrder.createdAt));
  return { orders: await mapOrderRows(rows, database), skipped: 0 };
}

/** Orders attached to one customer account, newest first. */
export async function listUserOrders(
  userId: string,
  database: Database = defaultDb,
  limit = 100,
  offset = 0,
) {
  const accountId = z.string().trim().min(1).max(120).parse(userId);
  const rows = await database
    .select()
    .from(shopOrder)
    .where(eq(shopOrder.userId, accountId))
    .orderBy(desc(shopOrder.createdAt), desc(shopOrder.id))
    .limit(limit)
    .offset(offset);
  return mapOrderRows(rows, database);
}

/** Customer totals across the whole history, without loading order items. */
export async function summarizeUserOrders(
  userId: string,
  database: Database = defaultDb,
) {
  const accountId = z.string().trim().min(1).max(120).parse(userId);
  const stage = sql`coalesce(${shopOrderProduction.stage}, ${initial.stage})`;
  const invoice = shopOrderProduction.invoice;
  const [stats] = await database
    .select({
      total: sql`count(*)`.mapWith(Number),
      active:
        sql`count(*) filter (where ${stage} in ('Новая', 'В работе', 'Готова'))`.mapWith(
          Number,
        ),
      completed: sql`count(*) filter (where ${stage} = 'Выдана')`.mapWith(
        Number,
      ),
      spentCents: sql`coalesce(sum(coalesce(
        ${shopOrder.totalCents},
        case when ${invoice}->>'status' = 'succeeded'
          and ${invoice}->>'test' is distinct from 'true'
          then round((${invoice}->>'goods')::numeric * 100)
        end
      )) filter (where ${stage} <> 'Отменена'), 0)`.mapWith(Number),
    })
    .from(shopOrder)
    .leftJoin(
      shopOrderProduction,
      eq(shopOrder.id, shopOrderProduction.orderId),
    )
    .where(eq(shopOrder.userId, accountId));
  return stats ?? { total: 0, active: 0, completed: 0, spentCents: 0 };
}

export type OrderClaim = "claimed" | "already" | "missing" | "conflict";

/**
 * Attach an order to a customer account. The order UUID is the capability:
 * whoever has the tracking link may claim an order that is still unattached,
 * but an order attached to another account is never reassigned.
 */
export async function claimOrder(
  id: string,
  userId: string,
  database: Database = defaultDb,
): Promise<OrderClaim> {
  const orderId = z.uuidv4().parse(id);
  const accountId = z.string().trim().min(1).max(120).parse(userId);
  const existing = await database
    .select({ id: shopOrder.id, userId: shopOrder.userId })
    .from(shopOrder)
    .where(eq(shopOrder.id, orderId))
    .limit(1);
  const row = existing[0];
  if (!row) return "missing";
  if (row.userId === accountId) return "already";
  if (row.userId) return "conflict";

  const updated = await database
    .update(shopOrder)
    .set({ userId: accountId, updatedAt: new Date() })
    .where(and(eq(shopOrder.id, orderId), isNull(shopOrder.userId)))
    .returning({ id: shopOrder.id });
  if (updated[0]) return "claimed";

  const raced = await database
    .select({ userId: shopOrder.userId })
    .from(shopOrder)
    .where(eq(shopOrder.id, orderId))
    .limit(1);
  return raced[0]?.userId === accountId ? "already" : "conflict";
}

export async function saveProduction(
  id: string,
  version: number,
  record: Production,
  database: Database = defaultDb,
) {
  const orderId = z.uuidv4().parse(id);
  const current = await readOrder(orderId, database);
  if (!current || current.version !== version) return false;
  const bill = current.record.invoice;
  if (
    bill &&
    bill.status !== "canceled" &&
    (record.received !== current.record.received ||
      (record.stage === "Отменена" && bill.status !== "succeeded"))
  )
    return false;
  if (record.materialId || record.printerId) {
    const { resources } = await loadResources(database);
    if (
      record.materialId &&
      !resources.some(
        (entry) => entry.kind === "material" && entry.id === record.materialId,
      )
    )
      return false;
    if (
      record.printerId &&
      !resources.some(
        (entry) => entry.kind === "printer" && entry.id === record.printerId,
      )
    )
      return false;
  }
  const updated = await database
    .update(shopOrderProduction)
    .set(productionValues({ ...record, invoice: bill }, version + 1))
    .where(
      and(
        eq(shopOrderProduction.orderId, orderId),
        eq(shopOrderProduction.version, version),
      ),
    )
    .returning({ orderId: shopOrderProduction.orderId });
  return updated.length === 1;
}

// A payment update and an order edit must compete for the same revision.
export async function savePayment(
  order: StoredOrder,
  record: Production,
  database: Database = defaultDb,
) {
  const updated = await database
    .update(shopOrderProduction)
    .set(productionValues(record, order.version + 1))
    .where(
      and(
        eq(shopOrderProduction.orderId, order.id),
        eq(shopOrderProduction.version, order.version),
      ),
    )
    .returning({ orderId: shopOrderProduction.orderId });
  return updated.length === 1;
}

export async function loadResources(database: Database = defaultDb) {
  const [stateRows, rows] = await Promise.all([
    database
      .select()
      .from(syncState)
      .where(eq(syncState.scope, "workshop_resources"))
      .limit(1),
    database
      .select()
      .from(workshopResource)
      .orderBy(asc(workshopResource.createdAt)),
  ]);
  return {
    resources: rows.map(mapResource),
    version: stateRows[0]?.version ?? 0,
  };
}

function resourceValues(entry: Resource) {
  return {
    id: entry.id,
    kind: entry.kind,
    name: entry.name,
    rateCents: cents(entry.rate),
    color: entry.kind === "material" ? entry.color : null,
    receivedGrams: entry.kind === "material" ? entry.received : null,
    thresholdGrams: entry.kind === "material" ? entry.threshold : null,
    state: entry.kind === "printer" ? entry.state : null,
    updatedAt: new Date(),
  };
}

export async function saveResource(
  version: number,
  value: Resource,
  database: Database = defaultDb,
) {
  const entry = resource.parse(value);
  return database.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(workshopResource)
      .where(eq(workshopResource.id, entry.id))
      .limit(1);
    const existing = existingRows[0];
    if (existing && existing.kind !== entry.kind) return false;

    const claimed = await tx
      .update(syncState)
      .set({
        version: sql`${syncState.version} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(syncState.scope, "workshop_resources"),
          eq(syncState.version, version),
        ),
      )
      .returning({ version: syncState.version });
    if (!claimed[0]) return false;

    const values = resourceValues(entry);
    if (existing) {
      await tx
        .update(workshopResource)
        .set(values)
        .where(eq(workshopResource.id, entry.id));
    } else {
      await tx.insert(workshopResource).values(values);
    }
    return true;
  });
}

export type NotificationOutcome = {
  notification: "sent" | "demo" | "failed";
  demo?: string;
};

export type NotificationClaim =
  | { type: "claimed" }
  | { type: "completed"; outcome: NotificationOutcome }
  | { type: "pending" }
  | { type: "missing" };

export async function claimNotification(
  id: string,
  database: Database = defaultDb,
  leaseMs = 120_000,
): Promise<NotificationClaim> {
  const orderId = z.uuidv4().parse(id);
  const now = new Date();
  const retry = await database
    .update(shopOrder)
    .set({
      notificationStatus: "sending",
      notificationAttemptAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(shopOrder.id, orderId),
        or(
          isNull(shopOrder.notificationStatus),
          eq(shopOrder.notificationStatus, "failed"),
        ),
      ),
    )
    .returning({ id: shopOrder.id });
  if (retry[0]) return { type: "claimed" };

  const staleBefore = new Date(now.getTime() - leaseMs);
  const stale = await database
    .update(shopOrder)
    .set({
      notificationStatus: "sending",
      notificationAttemptAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(shopOrder.id, orderId),
        eq(shopOrder.notificationStatus, "sending"),
        lt(shopOrder.notificationAttemptAt, staleBefore),
      ),
    )
    .returning({ id: shopOrder.id });
  if (stale[0]) return { type: "claimed" };

  const rows = await database
    .select({
      status: shopOrder.notificationStatus,
      demo: shopOrder.notificationDemo,
    })
    .from(shopOrder)
    .where(eq(shopOrder.id, orderId))
    .limit(1);
  const row = rows[0];
  if (!row) return { type: "missing" };
  if (row.status === "sent" || row.status === "demo") {
    return {
      type: "completed",
      outcome: {
        notification: row.status,
        demo: row.demo ?? undefined,
      },
    };
  }
  return { type: "pending" };
}

export async function finishNotification(
  id: string,
  outcome: NotificationOutcome,
  database: Database = defaultDb,
) {
  const now = new Date();
  await database
    .update(shopOrder)
    .set({
      notificationStatus: outcome.notification,
      notificationDemo: outcome.demo ?? null,
      notificationAttemptAt: now,
      updatedAt: now,
    })
    .where(eq(shopOrder.id, z.uuidv4().parse(id)));
}
