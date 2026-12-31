import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  type Database,
  db as defaultDb,
  desc,
  eq,
  inArray,
  ne,
  ozonCredential,
  ozonSyncRun,
  product,
  productCategory,
  productImage,
  sql,
} from "@starivaprint/db";
import {
  deleteObject,
  downloadObject,
  uploadBufferToS3,
} from "@starivaprint/storage";
import { z } from "zod";
import { type ProductInput, type ProductListItem, slugify } from "./index";

export type ProductRow = typeof product.$inferSelect;
export type ProductImageRow = typeof productImage.$inferSelect;
export type CategoryRow = typeof productCategory.$inferSelect;

const imageKey = (id: string, ext: string) => `products/images/${id}.${ext}`;

const contentTypeExt: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function extFor(contentType: string) {
  return contentTypeExt[contentType] ?? "jpg";
}

async function uniqueSlug(
  database: Database,
  name: string,
  excludeId?: string,
) {
  const base = slugify(name) || "tovar";
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const rows = await database
      .select({ id: product.id })
      .from(product)
      .where(
        excludeId
          ? and(eq(product.slug, candidate), ne(product.id, excludeId))
          : eq(product.slug, candidate),
      )
      .limit(1);
    if (!rows.length) return candidate;
  }
  return `${base}-${randomUUID().slice(0, 8)}`;
}

/** Admin list: every product with its category name and first image. */
export async function listProducts(
  database: Database = defaultDb,
): Promise<ProductListItem[]> {
  const rows = await database
    .select({
      id: product.id,
      offerId: product.offerId,
      slug: product.slug,
      name: product.name,
      priceCents: product.priceCents,
      oldPriceCents: product.oldPriceCents,
      stock: product.stock,
      published: product.published,
      archived: product.archived,
      ozonProductId: product.ozonProductId,
      ozonSyncedAt: product.ozonSyncedAt,
      categoryName: productCategory.name,
    })
    .from(product)
    .leftJoin(productCategory, eq(product.categoryId, productCategory.id))
    .orderBy(desc(product.updatedAt));

  const images = await database
    .select({
      productId: productImage.productId,
      id: productImage.id,
      position: productImage.position,
    })
    .from(productImage)
    .orderBy(asc(productImage.position));
  const firstImage = new Map<string, string>();
  for (const image of images)
    if (!firstImage.has(image.productId))
      firstImage.set(image.productId, image.id);

  return rows.map((row) => ({
    ...row,
    categoryName: row.categoryName ?? null,
    imageId: firstImage.get(row.id) ?? null,
  }));
}

export async function readProduct(id: string, database: Database = defaultDb) {
  const rows = await database
    .select()
    .from(product)
    .where(eq(product.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const images = await database
    .select()
    .from(productImage)
    .where(eq(productImage.productId, id))
    .orderBy(asc(productImage.position));
  return { ...row, images };
}

export async function listCategories(database: Database = defaultDb) {
  return database
    .select()
    .from(productCategory)
    .orderBy(asc(productCategory.position), asc(productCategory.name));
}

/**
 * Create or update a product from the admin editor.
 * Returns the row, or null when the target id does not exist.
 */
export async function saveProduct(
  input: ProductInput,
  id: string | null,
  database: Database = defaultDb,
  options?: { publishedBase?: boolean },
) {
  const slug = await uniqueSlug(database, input.name, id ?? undefined);
  const publishedBase = options?.publishedBase;
  const published =
    id && publishedBase !== undefined
      ? sql`case
          when ${product.published} <> ${publishedBase}
            and ${input.published} = ${publishedBase}
          then ${product.published}
          else ${input.published}
        end`
      : input.published;
  const values = {
    offerId: input.offerId,
    slug,
    name: input.name,
    description: input.description,
    priceCents: input.priceCents,
    oldPriceCents: input.oldPriceCents,
    stock: input.stock,
    categoryId: input.categoryId,
    published,
    updatedAt: new Date(),
  };
  if (id) {
    const rows = await database
      .update(product)
      .set(values)
      .where(eq(product.id, id))
      .returning();
    return rows[0] ?? null;
  }
  const rows = await database.insert(product).values(values).returning();
  return rows[0] ?? null;
}

export async function deleteProduct(
  id: string,
  database: Database = defaultDb,
) {
  const images = await database
    .select()
    .from(productImage)
    .where(eq(productImage.productId, id));
  await database.delete(product).where(eq(product.id, id));
  for (const image of images)
    await deleteObject(image.storageKey).catch(() => {});
}

export async function addProductImage(
  productId: string,
  bytes: Uint8Array,
  contentType: string,
  database: Database = defaultDb,
  sourceUrl?: string,
) {
  const id = randomUUID();
  const key = imageKey(id, extFor(contentType));
  await uploadBufferToS3(key, bytes, contentType);
  const rows = await database.transaction(async (tx) => {
    await tx
      .select({ id: product.id })
      .from(product)
      .where(eq(product.id, productId))
      .for("update")
      .limit(1);
    const positions = await tx
      .select({ position: productImage.position })
      .from(productImage)
      .where(eq(productImage.productId, productId))
      .orderBy(desc(productImage.position))
      .limit(1);
    const position = (positions[0]?.position ?? -1) + 1;
    return tx
      .insert(productImage)
      .values({
        id,
        productId,
        storageKey: key,
        contentType,
        position,
        sourceUrl,
      })
      .returning();
  });
  return rows[0];
}

export async function removeProductImage(
  imageId: string,
  database: Database = defaultDb,
) {
  const row = await database.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(productImage)
      .where(eq(productImage.id, imageId))
      .limit(1);
    const current = existing[0];
    if (!current) return null;
    await tx
      .select({ id: product.id })
      .from(product)
      .where(eq(product.id, current.productId))
      .for("update")
      .limit(1);
    const deleted = await tx
      .delete(productImage)
      .where(eq(productImage.id, imageId))
      .returning();
    const row = deleted[0];
    if (!row) return null;

    // Compact positions so the first remaining image becomes the cover.
    const rest = await tx
      .select()
      .from(productImage)
      .where(eq(productImage.productId, row.productId))
      .orderBy(asc(productImage.position));
    for (const [index, image] of rest.entries())
      if (image.position !== index)
        await tx
          .update(productImage)
          .set({ position: index })
          .where(eq(productImage.id, image.id));
    return row;
  });
  if (!row) return false;
  await deleteObject(row.storageKey).catch(() => {});
  return true;
}

const CREDENTIALS_SCOPE = "seller";

export async function readCredentials(database: Database = defaultDb) {
  const rows = await database
    .select()
    .from(ozonCredential)
    .where(eq(ozonCredential.scope, CREDENTIALS_SCOPE))
    .limit(1);
  return rows[0] ?? null;
}

export async function saveCredentials(
  clientId: string,
  apiKey: string,
  database: Database = defaultDb,
) {
  await database
    .insert(ozonCredential)
    .values({
      scope: CREDENTIALS_SCOPE,
      clientId,
      apiKey,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: ozonCredential.scope,
      set: { clientId, apiKey, updatedAt: new Date() },
    });
}

export async function createSyncRun(database: Database = defaultDb) {
  const rows = await database.insert(ozonSyncRun).values({}).returning();
  return rows[0];
}

export async function finishSyncRun(
  id: string,
  outcome:
    | {
        status: "success";
        stats: NonNullable<typeof ozonSyncRun.$inferSelect.stats>;
      }
    | { status: "error"; error: string },
  database: Database = defaultDb,
) {
  await database
    .update(ozonSyncRun)
    .set({
      status: outcome.status,
      ...(outcome.status === "success"
        ? { stats: outcome.stats }
        : { error: outcome.error }),
      finishedAt: new Date(),
    })
    .where(eq(ozonSyncRun.id, id));
}

export async function listSyncRuns(database: Database = defaultDb) {
  return database
    .select()
    .from(ozonSyncRun)
    .orderBy(desc(ozonSyncRun.createdAt))
    .limit(10);
}

export async function hasRunningSync(database: Database = defaultDb) {
  const rows = await database
    .select({ id: ozonSyncRun.id })
    .from(ozonSyncRun)
    .where(eq(ozonSyncRun.status, "running"))
    .limit(1);
  return rows.length > 0;
}

/** Storefront: published, non-archived products with cover images. */
export async function publishedProducts(database: Database = defaultDb) {
  const rows = await database
    .select({
      id: product.id,
      slug: product.slug,
      name: product.name,
      priceCents: product.priceCents,
      oldPriceCents: product.oldPriceCents,
      stock: product.stock,
      categoryId: productCategory.id,
      categoryName: productCategory.name,
      categorySlug: productCategory.slug,
      categoryPosition: productCategory.position,
    })
    .from(product)
    .leftJoin(productCategory, eq(product.categoryId, productCategory.id))
    .where(and(eq(product.published, true), eq(product.archived, false)))
    .orderBy(asc(product.name));

  const ids = rows.map((row) => row.id);
  const covers = new Map<string, string>();
  if (ids.length) {
    const images = await database
      .select({
        productId: productImage.productId,
        id: productImage.id,
      })
      .from(productImage)
      .where(inArray(productImage.productId, ids))
      .orderBy(asc(productImage.position));
    for (const image of images)
      if (!covers.has(image.productId)) covers.set(image.productId, image.id);
  }
  return rows.map((row) => ({
    ...row,
    categoryName: row.categoryName ?? null,
    imageId: covers.get(row.id) ?? null,
  }));
}

export async function publishProductsWithImages(
  database: Database = defaultDb,
) {
  const images = await database
    .select({ productId: productImage.productId })
    .from(productImage);
  const ids = [...new Set(images.map((image) => image.productId))];
  if (!ids.length) return 0;
  const rows = await database
    .update(product)
    .set({ published: true, updatedAt: new Date() })
    .where(
      and(
        eq(product.published, false),
        eq(product.archived, false),
        inArray(product.id, ids),
      ),
    )
    .returning({ id: product.id });
  return rows.length;
}

export async function productBySlug(
  slug: string,
  database: Database = defaultDb,
) {
  const rows = await database
    .select()
    .from(product)
    .where(
      and(
        eq(product.slug, slug),
        eq(product.published, true),
        eq(product.archived, false),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const images = await database
    .select()
    .from(productImage)
    .where(eq(productImage.productId, row.id))
    .orderBy(asc(productImage.position));
  const category = row.categoryId
    ? (
        await database
          .select()
          .from(productCategory)
          .where(eq(productCategory.id, row.categoryId))
          .limit(1)
      )[0]
    : null;
  return { ...row, images, category: category ?? null };
}

/** Serve a product image from object storage, falling back to the source CDN. */
export async function productImageResponse(
  id: string,
  admin = false,
  database: Database = defaultDb,
) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return new Response(null, { status: 404 });
  const rows = await database
    .select()
    .from(productImage)
    .where(eq(productImage.id, parsed.data))
    .limit(1);
  const image = rows[0];
  if (!image) return new Response(null, { status: 404 });
  if (!admin) {
    const owner = await database
      .select({ published: product.published, archived: product.archived })
      .from(product)
      .where(eq(product.id, image.productId))
      .limit(1);
    if (!owner[0]?.published || owner[0].archived)
      return new Response(null, { status: 404 });
  }
  const sourceRedirect = () => {
    try {
      const url = new URL(image.sourceUrl ?? "");
      if (url.protocol !== "https:") return null;
      const segments = url.pathname.split("/");
      if (
        url.hostname === "ir.ozone.ru" &&
        segments[1] === "s3" &&
        !segments.some((segment) => /^wc\d+$/.test(segment))
      )
        segments.splice(-1, 0, "wc1000");
      url.pathname = segments.join("/");
      return new Response(null, {
        status: 307,
        headers: {
          Location: url.toString(),
          "Cache-Control": admin ? "no-store" : "public, max-age=300",
        },
      });
    } catch {
      return null;
    }
  };
  if (image.storageKey)
    try {
      const object = await downloadObject(image.storageKey);
      return new Response(new Uint8Array(object.body), {
        headers: {
          "Content-Type": image.contentType,
          "Cache-Control": admin
            ? "private, no-cache"
            : "public, max-age=3600, stale-while-revalidate=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      const redirect = sourceRedirect();
      if (redirect) return redirect;
    }
  return sourceRedirect() ?? new Response(null, { status: 502 });
}
