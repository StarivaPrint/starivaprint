import { sql } from "drizzle-orm";
import { index, pgTable, uniqueIndex } from "drizzle-orm/pg-core";

/**
 * E-commerce catalog for goods migrated from the Ozon seller account.
 * Separate from the handmade `catalog_entries` listings: those are a fixed
 * set of configurable products, while these are regular marketplace goods
 * with photos, stock and an article (Ozon `offer_id`).
 */

export const productCategory = pgTable(
  "product_categories",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    name: t.varchar({ length: 160 }).notNull(),
    slug: t.varchar({ length: 180 }).notNull(),
    ozonCategoryId: t.bigint({ mode: "number" }),
    position: t.integer().notNull().default(0),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => [
    uniqueIndex("product_categories_slug_unique").on(table.slug),
    index("product_categories_ozon_idx").on(table.ozonCategoryId),
  ],
);

export const product = pgTable(
  "products",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    /** Article — Ozon `offer_id`, or a generated one for manual goods. */
    offerId: t.varchar({ length: 100 }).notNull(),
    slug: t.varchar({ length: 200 }).notNull(),
    name: t.varchar({ length: 300 }).notNull(),
    description: t.text().notNull().default(""),
    priceCents: t.integer().notNull(),
    oldPriceCents: t.integer(),
    stock: t.integer().notNull().default(0),
    categoryId: t.uuid().references(() => productCategory.id, {
      onDelete: "set null",
    }),
    ozonProductId: t.bigint({ mode: "number" }),
    ozonCategoryId: t.bigint({ mode: "number" }),
    published: t.boolean().notNull().default(false),
    /** Gone from the Ozon feed at the last full sync. */
    archived: t.boolean().notNull().default(false),
    ozonSyncedAt: t.timestamp({ mode: "date", withTimezone: true }),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => [
    uniqueIndex("products_offer_id_unique").on(table.offerId),
    uniqueIndex("products_slug_unique").on(table.slug),
    index("products_ozon_product_idx").on(table.ozonProductId),
    index("products_category_idx").on(table.categoryId),
    index("products_published_idx").on(table.published, table.archived),
  ],
);

export const productImage = pgTable(
  "product_images",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    productId: t
      .uuid()
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    storageKey: t.varchar({ length: 500 }).notNull(),
    contentType: t.varchar({ length: 80 }).notNull().default("image/jpeg"),
    /** Ozon CDN URL the image was downloaded from — lets sync skip re-uploads. */
    sourceUrl: t.varchar({ length: 600 }),
    position: t.integer().notNull().default(0),
    createdAt: t.timestamp().defaultNow().notNull(),
  }),
  (table) => [
    uniqueIndex("product_images_product_position_unique").on(
      table.productId,
      table.position,
    ),
    index("product_images_product_idx").on(table.productId),
  ],
);

/** Single-row credentials holder, keyed like `sync_states`. */
export const ozonCredential = pgTable("ozon_credentials", (t) => ({
  scope: t.varchar({ length: 40 }).primaryKey(),
  clientId: t.varchar({ length: 120 }).notNull(),
  apiKey: t.varchar({ length: 200 }).notNull(),
  updatedAt: t
    .timestamp({ mode: "date", withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdateFn(() => sql`now()`),
}));

export const ozonSyncRun = pgTable(
  "ozon_sync_runs",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    status: t.varchar({ length: 20 }).notNull().default("running"),
    stats: t.jsonb().$type<{
      total?: number;
      created?: number;
      updated?: number;
      archived?: number;
      images?: number;
      imageErrors?: number;
    }>(),
    error: t.text(),
    createdAt: t.timestamp().defaultNow().notNull(),
    finishedAt: t.timestamp({ mode: "date", withTimezone: true }),
  }),
  (table) => [index("ozon_sync_runs_created_idx").on(table.createdAt)],
);
