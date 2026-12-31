import { sql } from "drizzle-orm";
import { index, pgTable, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../auth/user";

export const syncState = pgTable("sync_states", (t) => ({
  scope: t.varchar({ length: 40 }).primaryKey(),
  version: t.integer().notNull().default(0),
  updatedAt: t
    .timestamp({ mode: "date", withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdateFn(() => sql`now()`),
}));

export const catalogEntry = pgTable(
  "catalog_entries",
  (t) => ({
    position: t.integer().primaryKey(),
    name: t.varchar({ length: 100 }).notNull(),
    description: t.text().notNull(),
    category: t.varchar({ length: 40 }).notNull(),
    priceCents: t.integer().notNull(),
    discount: t.integer().notNull().default(0),
    colors: t.jsonb().$type<number[]>().notNull(),
    sizes: t.jsonb().$type<string[]>().notNull(),
    photo: t.uuid(),
    published: t.boolean().notNull().default(false),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => [index("catalog_entries_photo_idx").on(table.photo)],
);

export const workshopResource = pgTable("workshop_resources", (t) => ({
  id: t.uuid().notNull().primaryKey(),
  kind: t.varchar({ length: 20 }).notNull(),
  name: t.varchar({ length: 80 }).notNull(),
  rateCents: t.integer().notNull(),
  color: t.varchar({ length: 7 }),
  receivedGrams: t.integer(),
  thresholdGrams: t.integer(),
  state: t.varchar({ length: 30 }),
  createdAt: t.timestamp().defaultNow().notNull(),
  updatedAt: t
    .timestamp({ mode: "date", withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdateFn(() => sql`now()`),
}));

export const shopOrder = pgTable(
  "shop_orders",
  (t) => ({
    id: t.uuid().notNull().primaryKey(),
    userId: t.text().references(() => user.id, { onDelete: "set null" }),
    createdAt: t.timestamp().defaultNow().notNull(),
    name: t.varchar({ length: 100 }).notNull(),
    contact: t.varchar({ length: 120 }).notNull(),
    note: t.text().notNull().default(""),
    delivery: t.varchar({ length: 80 }),
    pickupPoint: t.varchar({ length: 240 }),
    businessCompany: t.varchar({ length: 120 }),
    businessQuantity: t.integer(),
    businessRequestedDate: t.date({ mode: "string" }),
    attachmentFileName: t.varchar({ length: 240 }),
    attachmentFileKey: t.varchar({ length: 500 }),
    attachmentFileSize: t.integer(),
    attachmentContentType: t.varchar({ length: 160 }),
    totalCents: t.integer(),
    notificationStatus: t.varchar({ length: 20 }),
    notificationDemo: t.text(),
    notificationAttemptAt: t.timestamp({
      mode: "date",
      withTimezone: true,
    }),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => [
    index("shop_orders_created_at_idx").on(table.createdAt),
    index("shop_orders_user_idx").on(table.userId),
  ],
);

export const shopOrderItem = pgTable(
  "shop_order_items",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    orderId: t
      .uuid()
      .notNull()
      .references(() => shopOrder.id, { onDelete: "cascade" }),
    position: t.integer().notNull(),
    title: t.varchar({ length: 240 }).notNull(),
    details: t.text().notNull(),
    qty: t.integer().notNull(),
    subtotalCents: t.integer().notNull(),
    previewFileKey: t.varchar({ length: 500 }),
    payload: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: t.timestamp().defaultNow().notNull(),
  }),
  (table) => [
    uniqueIndex("shop_order_items_order_position_unique").on(
      table.orderId,
      table.position,
    ),
    index("shop_order_items_order_idx").on(table.orderId),
  ],
);

export const shopOrderProduction = pgTable(
  "shop_order_production",
  (t) => ({
    orderId: t
      .uuid()
      .notNull()
      .primaryKey()
      .references(() => shopOrder.id, { onDelete: "cascade" }),
    version: t.integer().notNull(),
    invoice: t.jsonb().$type<Record<string, unknown>>(),
    due: t.date({ mode: "string" }),
    plannedMinutes: t.integer().notNull().default(0),
    materialId: t.uuid().references(() => workshopResource.id, {
      onDelete: "set null",
    }),
    printerId: t.uuid().references(() => workshopResource.id, {
      onDelete: "set null",
    }),
    stage: t.varchar({ length: 30 }).notNull(),
    receivedCents: t.integer().notNull().default(0),
    grams: t.integer().notNull().default(0),
    perKgCents: t.integer().notNull().default(0),
    minutes: t.integer().notNull().default(0),
    perHourCents: t.integer().notNull().default(0),
    otherCents: t.integer().notNull().default(0),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => [
    index("shop_order_production_material_idx").on(table.materialId),
    index("shop_order_production_printer_idx").on(table.printerId),
  ],
);
