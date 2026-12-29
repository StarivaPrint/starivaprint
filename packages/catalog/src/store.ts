import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  catalogEntry,
  type Database,
  db as defaultDb,
  eq,
  sql,
  syncState,
} from "@starivaprint/db";
import { downloadObject, uploadBufferToS3 } from "@starivaprint/storage";
import { z } from "zod";
import { defaults } from "./defaults";
import { type Catalog, type Listing, listing } from "./index";

export interface CatalogObjectStore {
  upload(key: string, body: Uint8Array): Promise<unknown>;
  download(key: string): Promise<{ body: Uint8Array }>;
}

const s3Objects: CatalogObjectStore = {
  upload: (key, body) => uploadBufferToS3(key, body, "image/webp"),
  download: downloadObject,
};

type CatalogRow = typeof catalogEntry.$inferSelect;

const photoKey = (id: string) => `catalog/photos/${id}.webp`;

function mapEntry(row: CatalogRow): Listing {
  return listing.parse({
    name: row.name,
    description: row.description,
    category: row.category,
    price: row.priceCents,
    discount: row.discount,
    colors: row.colors,
    sizes: row.sizes,
    photo: row.photo ?? undefined,
    published: row.published,
  });
}

function materialize(rows: CatalogRow[], version: number): Listing[] {
  if (!rows.length && version === 0) return structuredClone(defaults);
  const entries: Listing[] = [];
  for (const row of rows) entries[row.position] = mapEntry(row);
  return entries;
}

function rowValues(position: number, entry: Listing) {
  return {
    position,
    name: entry.name,
    description: entry.description,
    category: entry.category,
    priceCents: entry.price,
    discount: entry.discount,
    colors: entry.colors,
    sizes: entry.sizes,
    photo: entry.photo ?? null,
    published: entry.published,
    updatedAt: new Date(),
  };
}

async function readRows(database: Database) {
  const [stateRows, rows] = await Promise.all([
    database
      .select()
      .from(syncState)
      .where(eq(syncState.scope, "catalog"))
      .limit(1),
    database.select().from(catalogEntry).orderBy(asc(catalogEntry.position)),
  ]);
  return { version: stateRows[0]?.version ?? 0, rows };
}

export async function readCatalog(database: Database = defaultDb) {
  const { version, rows } = await readRows(database);
  return { version, entries: materialize(rows, version) };
}

export async function publishedCatalog(
  database: Database = defaultDb,
): Promise<Catalog> {
  const { version, entries } = await readCatalog(database);
  return {
    version,
    entries: entries.map((entry) => (entry.published ? entry : null)),
  };
}

export async function saveListing(
  version: number,
  id: number | null,
  entry: Listing,
  photo?: Uint8Array,
  database: Database = defaultDb,
  objects: CatalogObjectStore = s3Objects,
) {
  const current = await readCatalog(database);
  if (current.version !== version || (id !== null && !current.entries[id]))
    return false;
  const index = id ?? current.entries.length;
  const filename = photo ? randomUUID() : current.entries[index]?.photo;
  if (entry.published && index >= defaults.length && !filename)
    throw new Error("Missing product image");

  if (photo && filename) await objects.upload(photoKey(filename), photo);

  return database.transaction(async (tx) => {
    const stateRows = await tx
      .select()
      .from(syncState)
      .where(eq(syncState.scope, "catalog"))
      .limit(1);
    const transactionVersion = stateRows[0]?.version ?? 0;
    if (transactionVersion !== version) return false;

    const rows = await tx
      .select()
      .from(catalogEntry)
      .orderBy(asc(catalogEntry.position));
    const entries = materialize(rows, transactionVersion);
    if (id !== null && !entries[id]) return false;
    const transactionIndex = id ?? entries.length;
    const nextPhoto = filename ?? entries[transactionIndex]?.photo;
    const next = listing.parse({ ...entry, photo: nextPhoto });
    entries[transactionIndex] = next;

    const claimed = await tx
      .update(syncState)
      .set({
        version: sql`${syncState.version} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(syncState.scope, "catalog"),
          eq(syncState.version, transactionVersion),
        ),
      )
      .returning({ version: syncState.version });
    if (!claimed[0]) return false;

    if (transactionVersion === 0 && rows.length === 0) {
      await tx
        .insert(catalogEntry)
        .values(entries.map((value, position) => rowValues(position, value)));
      return true;
    }

    const values = rowValues(transactionIndex, next);
    if (rows.some((row) => row.position === transactionIndex)) {
      await tx
        .update(catalogEntry)
        .set(values)
        .where(eq(catalogEntry.position, transactionIndex));
    } else {
      await tx.insert(catalogEntry).values(values);
    }
    return true;
  });
}

export async function photoResponse(
  id: string,
  admin = false,
  database: Database = defaultDb,
  objects: CatalogObjectStore = s3Objects,
) {
  const photo = z.uuidv4().safeParse(id);
  if (!photo.success) return new Response(null, { status: 404 });
  const rows = await database
    .select()
    .from(catalogEntry)
    .where(eq(catalogEntry.photo, photo.data))
    .limit(1);
  const entry = rows[0];
  if (!entry || (!admin && !entry.published))
    return new Response(null, { status: 404 });

  try {
    const object = await objects.download(photoKey(photo.data));
    return new Response(new Uint8Array(object.body), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
