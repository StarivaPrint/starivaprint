import { logger } from "@starivaprint/config";
import {
  and,
  asc,
  type Database,
  db as defaultDb,
  desc,
  eq,
  isNotNull,
  ne,
  product,
  productCategory,
  productImage,
} from "@starivaprint/db";
import { rubleStringToCents, slugify } from "./index";
import { type OzonInfoItem, OzonSeller, pooled } from "./ozon";
import { createSyncRun, finishSyncRun, readCredentials } from "./store";

/**
 * Full catalog mirror from the Ozon seller account.
 *
 * What sync overwrites on linked products: name, description, prices, stock,
 * images. What it never touches: `published`, the manually assigned category,
 * the slug (stable once created) and manually uploaded images
 * (`sourceUrl` is null). Products that disappear from the Ozon feed are
 * flagged `archived` — never deleted — and re-activated if they return.
 */

const IMAGE_CONCURRENCY = 4;
const DESCRIPTION_CONCURRENCY = 5;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export type SyncStats = {
  total: number;
  created: number;
  updated: number;
  archived: number;
  images: number;
  imageErrors: number;
};

/** Ozon sometimes leaves `images` empty and exposes only `primary_image`. */
export function ozonImageUrls(
  item: Pick<OzonInfoItem, "images" | "primary_image">,
) {
  const primary = Array.isArray(item.primary_image)
    ? item.primary_image
    : item.primary_image
      ? [item.primary_image]
      : [];
  return [...new Set([...primary, ...item.images])].filter(Boolean);
}

async function downloadImage(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const contentType = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!contentType.startsWith("image/"))
    throw new Error(`unexpected content-type ${contentType}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES)
    throw new Error(`bad size ${bytes.length}`);
  return { bytes, contentType };
}

async function upsertSyncedImage(
  database: Database,
  input: {
    id: string;
    productId: string;
    sourceUrl: string;
    storageKey: string;
    contentType: string;
  },
) {
  return database.transaction(async (tx) => {
    const products = await tx
      .select({ id: product.id })
      .from(product)
      .where(eq(product.id, input.productId))
      .for("update")
      .limit(1);
    if (!products[0]) return null;
    const existing = await tx
      .select()
      .from(productImage)
      .where(
        and(
          eq(productImage.productId, input.productId),
          eq(productImage.sourceUrl, input.sourceUrl),
        ),
      )
      .limit(1);
    const row = existing[0];
    if (row) {
      if (
        input.storageKey &&
        (row.storageKey !== input.storageKey ||
          row.contentType !== input.contentType)
      )
        await tx
          .update(productImage)
          .set({
            storageKey: input.storageKey,
            contentType: input.contentType,
          })
          .where(eq(productImage.id, row.id));
      return row.id;
    }

    const positions = await tx
      .select({ position: productImage.position })
      .from(productImage)
      .where(eq(productImage.productId, input.productId))
      .orderBy(desc(productImage.position))
      .limit(1);
    await tx.insert(productImage).values({
      id: input.id,
      productId: input.productId,
      storageKey: input.storageKey,
      contentType: input.contentType,
      sourceUrl: input.sourceUrl,
      position: (positions[0]?.position ?? -1) + 1,
    });
    return input.id;
  });
}

export async function syncProductImages(
  database: Database,
  productId: string,
  ozonImages: string[],
  upload: (
    key: string,
    bytes: Uint8Array,
    contentType: string,
  ) => Promise<unknown>,
  keyFor: (id: string, ext: string) => string,
) {
  const existing = await database
    .select()
    .from(productImage)
    .where(eq(productImage.productId, productId))
    .orderBy(asc(productImage.position));

  const synced = existing.filter((image) => image.sourceUrl);
  let added = 0;
  let errors = 0;

  // Remove Ozon images that are gone from the feed.
  for (const image of synced) {
    if (image.sourceUrl && !ozonImages.includes(image.sourceUrl)) {
      await database.delete(productImage).where(eq(productImage.id, image.id));
      if (!image.storageKey) continue;
      const { deleteObject } = await import("@starivaprint/storage");
      await deleteObject(image.storageKey).catch(() => {});
    }
  }

  // Download and attach new ones, keeping the Ozon order.
  const current = synced.filter(
    (image) => image.sourceUrl && ozonImages.includes(image.sourceUrl),
  );
  const byUrl = new Map(
    current
      .filter((image) => image.storageKey)
      .map((image) => [image.sourceUrl as string, image]),
  );
  const referenceByUrl = new Map(
    current
      .filter((image) => !image.storageKey)
      .map((image) => [image.sourceUrl as string, image]),
  );

  for (const url of ozonImages) {
    const row = byUrl.get(url);
    if (row) {
      continue;
    }

    const reference = referenceByUrl.get(url);
    let downloaded: Awaited<ReturnType<typeof downloadImage>>;
    try {
      downloaded = await downloadImage(url);
    } catch (error) {
      errors++;
      logger.warn("ozon.sync_image_failed", {
        productId,
        url,
        error: error instanceof Error ? error.message : String(error),
      });
      continue;
    }

    const { bytes, contentType } = downloaded;
    const id = reference?.id ?? crypto.randomUUID();
    const ext = contentType.includes("png")
      ? "png"
      : contentType.includes("webp")
        ? "webp"
        : "jpg";
    const storageKey = keyFor(id, ext);
    try {
      await upload(storageKey, bytes, contentType);
      const imageId = await upsertSyncedImage(database, {
        id,
        productId,
        sourceUrl: url,
        storageKey,
        contentType,
      });
      if (!imageId) continue;
      added++;
    } catch (error) {
      errors++;
      logger.warn("ozon.sync_image_failed", {
        productId,
        url,
        error: error instanceof Error ? error.message : String(error),
      });
      if (!reference) {
        await upsertSyncedImage(database, {
          id,
          productId,
          sourceUrl: url,
          storageKey: "",
          contentType,
        });
      }
    }
  }

  // Compact positions atomically: Ozon order first, manual uploads after.
  await database.transaction(async (tx) => {
    await tx
      .select({ id: product.id })
      .from(product)
      .where(eq(product.id, productId))
      .for("update")
      .limit(1);
    const currentImages = await tx
      .select()
      .from(productImage)
      .where(eq(productImage.productId, productId))
      .orderBy(asc(productImage.position));
    const currentByUrl = new Map(
      currentImages
        .filter((image) => image.sourceUrl)
        .map((image) => [image.sourceUrl as string, image]),
    );
    const ozonIds = ozonImages
      .map((url) => currentByUrl.get(url)?.id)
      .filter((id): id is string => Boolean(id));
    const ozonIdSet = new Set(ozonIds);
    const sequence = [
      ...ozonIds,
      ...currentImages
        .filter((image) => !ozonIdSet.has(image.id))
        .map((image) => image.id),
    ];
    const temporaryBase =
      Math.max(-1, ...currentImages.map((image) => image.position)) +
      sequence.length +
      1;
    for (const [index, id] of sequence.entries())
      await tx
        .update(productImage)
        .set({ position: temporaryBase + index })
        .where(eq(productImage.id, id));
    for (const [index, id] of sequence.entries())
      await tx
        .update(productImage)
        .set({ position: index })
        .where(eq(productImage.id, id));
  });

  return { added, errors };
}

async function ensureCategory(
  database: Database,
  ozonCategoryId: number,
  remoteName: string | null,
) {
  const rows = await database
    .select()
    .from(productCategory)
    .where(eq(productCategory.ozonCategoryId, ozonCategoryId))
    .limit(1);
  if (rows[0]) {
    if (remoteName && rows[0].name !== remoteName)
      await database
        .update(productCategory)
        .set({ name: remoteName })
        .where(eq(productCategory.id, rows[0].id));
    return rows[0].id;
  }
  const name = remoteName ?? `Категория ${ozonCategoryId}`;
  const slug = `${slugify(name) || "kategoriya"}-${ozonCategoryId}`;
  const inserted = await database
    .insert(productCategory)
    .values({ name, slug, ozonCategoryId })
    .onConflictDoNothing()
    .returning();
  if (inserted[0]) return inserted[0].id;
  const retry = await database
    .select()
    .from(productCategory)
    .where(eq(productCategory.ozonCategoryId, ozonCategoryId))
    .limit(1);
  return retry[0]?.id ?? null;
}

export async function executeOzonSync(
  runId: string,
  database: Database = defaultDb,
): Promise<void> {
  const stats: SyncStats = {
    total: 0,
    created: 0,
    updated: 0,
    archived: 0,
    images: 0,
    imageErrors: 0,
  };
  try {
    const credentials = await readCredentials(database);
    if (!credentials) throw new Error("Не заданы ключи Ozon API");
    const client = new OzonSeller(credentials.clientId, credentials.apiKey);
    const { uploadBufferToS3 } = await import("@starivaprint/storage");

    const ids = await client.listProductIds();
    stats.total = ids.length;
    const [categoryNames] = await Promise.all([client.categoryNames()]);

    // Details in batches of 1000.
    const items: OzonInfoItem[] = [];
    for (let offset = 0; offset < ids.length; offset += 1000)
      items.push(
        ...(await client.productInfoList(ids.slice(offset, offset + 1000))),
      );

    const [prices, stocks] = await Promise.all([
      client.productPrices(ids),
      client.productStocks(ids),
    ]);
    const descriptions = await pooled(ids, DESCRIPTION_CONCURRENCY, (id) =>
      client.productDescription(id),
    );
    const descriptionById = new Map(
      ids.map((id, index) => [id, descriptions[index]]),
    );

    const seenOfferIds = new Set<string>();
    const syncedAt = new Date();
    const imageJobs: Array<[string, string[]]> = [];

    for (const item of items) {
      const offerId = item.offer_id || `ozon-${item.id}`;
      seenOfferIds.add(offerId);

      const priceRow = prices.get(item.id)?.price;
      const priceCents =
        rubleStringToCents(priceRow?.marketing_seller_price) ??
        rubleStringToCents(priceRow?.price) ??
        rubleStringToCents(item.marketing_seller_price) ??
        rubleStringToCents(item.price) ??
        100;
      const oldPriceCents =
        rubleStringToCents(priceRow?.old_price) ??
        rubleStringToCents(item.old_price);
      const stock =
        stocks.get(item.id) ??
        item.stocks?.stocks?.reduce((sum, entry) => sum + entry.present, 0) ??
        0;

      const syncedCategoryId = item.description_category_id
        ? await ensureCategory(
            database,
            item.description_category_id,
            categoryNames.get(item.description_category_id) ?? null,
          )
        : null;
      const existing = await database
        .select()
        .from(product)
        .where(eq(product.offerId, offerId))
        .limit(1);
      const row = existing[0];

      let productId: string;
      if (row) {
        // Keep the local category assignment and slug; mirror the rest.
        const categoryId = row.categoryId ?? syncedCategoryId;
        await database
          .update(product)
          .set({
            name: item.name.slice(0, 300) || row.name,
            description: descriptionById.get(item.id) ?? "",
            priceCents,
            oldPriceCents:
              oldPriceCents && oldPriceCents > priceCents
                ? oldPriceCents
                : null,
            stock,
            categoryId,
            ozonProductId: item.id,
            ozonCategoryId: item.description_category_id ?? null,
            archived: false,
            ozonSyncedAt: syncedAt,
            updatedAt: syncedAt,
          })
          .where(eq(product.id, row.id));
        productId = row.id;
        stats.updated++;
      } else {
        const categoryId = syncedCategoryId;
        const base = slugify(item.name) || offerId;
        let slug = base.slice(0, 180);
        for (let attempt = 0; attempt < 20; attempt++) {
          const clash = await database
            .select({ id: product.id })
            .from(product)
            .where(eq(product.slug, slug))
            .limit(1);
          if (!clash.length) break;
          slug = `${base.slice(0, 170)}-${attempt + 2}`;
        }
        const inserted = await database
          .insert(product)
          .values({
            offerId,
            slug,
            name: item.name.slice(0, 300) || offerId,
            description: descriptionById.get(item.id) ?? "",
            priceCents,
            oldPriceCents:
              oldPriceCents && oldPriceCents > priceCents
                ? oldPriceCents
                : null,
            stock,
            categoryId,
            ozonProductId: item.id,
            ozonCategoryId: item.description_category_id ?? null,
            published: false,
            archived: false,
            ozonSyncedAt: syncedAt,
          })
          .returning();
        if (!inserted[0]) continue;
        productId = inserted[0].id;
        stats.created++;
      }

      imageJobs.push([productId, ozonImageUrls(item)]);
    }

    // Images fan out across products — the slowest part of the sync.
    await pooled(imageJobs, IMAGE_CONCURRENCY, async ([productId, images]) => {
      const result = await syncProductImages(
        database,
        productId,
        images,
        (key, bytes, contentType) => uploadBufferToS3(key, bytes, contentType),
        (id, ext) => `products/images/${id}.${ext}`,
      );
      stats.images += result.added;
      stats.imageErrors += result.errors;
    });

    // Products linked to Ozon but missing from the feed → archived.
    const stale = await database
      .select({ id: product.id, offerId: product.offerId })
      .from(product)
      .where(
        and(
          isNotNull(product.ozonProductId),
          eq(product.archived, false),
          ne(product.offerId, ""),
        ),
      );
    for (const row of stale) {
      if (seenOfferIds.has(row.offerId)) continue;
      await database
        .update(product)
        .set({ archived: true, updatedAt: syncedAt })
        .where(eq(product.id, row.id));
      stats.archived++;
    }

    await finishSyncRun(runId, { status: "success", stats }, database);
    logger.info("ozon.sync_finished", { runId, ...stats });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishSyncRun(runId, { status: "error", error: message }, database);
    logger.error("ozon.sync_failed", { runId, error: message });
  }
}

/** Create the run row; the caller schedules `executeOzonSync` in `after()`. */
export async function prepareOzonSync(database: Database = defaultDb) {
  const run = await createSyncRun(database);
  if (!run) throw new Error("Не удалось создать запись синхронизации");
  return run.id;
}
