import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { asc, eq, product, productImage } from "@starivaprint/db";
import { createTestDb } from "@starivaprint/db/testing";
import { ozonImageUrls, syncProductImages } from "./sync";

const { db, close } = await createTestDb();
afterAll(close);
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function mockImageFetch() {
  globalThis.fetch = (() =>
    Promise.resolve(
      new Response(new Uint8Array([1, 2, 3]).buffer, {
        headers: { "content-type": "image/jpeg" },
      }),
    )) as typeof fetch;
}

async function createProduct(offerId: string) {
  const rows = await db
    .insert(product)
    .values({
      offerId,
      slug: offerId.toLowerCase(),
      name: `Товар ${offerId}`,
      priceCents: 1000,
    })
    .returning();
  const row = rows[0];
  if (!row) throw new Error("product insert failed");
  return row;
}

async function imagesFor(productId: string) {
  return db
    .select()
    .from(productImage)
    .where(eq(productImage.productId, productId))
    .orderBy(asc(productImage.position));
}

describe("ozonImageUrls", () => {
  it("uses primary_image when the images array is empty", () => {
    expect(
      ozonImageUrls({
        images: [],
        primary_image: ["https://cdn.example/primary.jpg"],
      }),
    ).toEqual(["https://cdn.example/primary.jpg"]);
    expect(
      ozonImageUrls({
        images: ["https://cdn.example/detail.jpg"],
        primary_image: "https://cdn.example/cover.jpg",
      }),
    ).toEqual([
      "https://cdn.example/cover.jpg",
      "https://cdn.example/detail.jpg",
    ]);
  });
});

describe("syncProductImages", () => {
  it("attaches several new images without position conflicts", async () => {
    mockImageFetch();
    const row = await createProduct("SYNC-1");
    const result = await syncProductImages(
      db,
      row.id,
      ["https://cdn.example/1.jpg", "https://cdn.example/2.jpg"],
      async () => ({}),
      (id, ext) => `test/${id}.${ext}`,
    );

    expect(result).toEqual({ added: 2, errors: 0 });
    const images = await imagesFor(row.id);
    expect(images.map((image) => image.position)).toEqual([0, 1]);
    expect(images.map((image) => image.sourceUrl)).toEqual([
      "https://cdn.example/1.jpg",
      "https://cdn.example/2.jpg",
    ]);
    expect(images.every((image) => image.storageKey.length > 0)).toBe(true);
  });

  it("reorders existing images in two phases", async () => {
    mockImageFetch();
    const row = await createProduct("SYNC-2");
    await db.insert(productImage).values([
      {
        productId: row.id,
        storageKey: "test/a.jpg",
        sourceUrl: "https://cdn.example/a.jpg",
        position: 0,
      },
      {
        productId: row.id,
        storageKey: "test/b.jpg",
        sourceUrl: "https://cdn.example/b.jpg",
        position: 1,
      },
    ]);

    const result = await syncProductImages(
      db,
      row.id,
      ["https://cdn.example/b.jpg", "https://cdn.example/a.jpg"],
      async () => ({}),
      (id, ext) => `test/${id}.${ext}`,
    );

    expect(result).toEqual({ added: 0, errors: 0 });
    const images = await imagesFor(row.id);
    expect(images.map((image) => image.sourceUrl)).toEqual([
      "https://cdn.example/b.jpg",
      "https://cdn.example/a.jpg",
    ]);
    expect(images.map((image) => image.position)).toEqual([0, 1]);
  });

  it("skips image insertion when the product was removed", async () => {
    mockImageFetch();
    const row = await createProduct("SYNC-DELETED");
    await db.delete(product).where(eq(product.id, row.id));

    const result = await syncProductImages(
      db,
      row.id,
      ["https://cdn.example/1.jpg"],
      async () => ({}),
      (id, ext) => `test/${id}.${ext}`,
    );

    expect(result).toEqual({ added: 0, errors: 0 });
    expect(await imagesFor(row.id)).toEqual([]);
  });

  it("keeps manual uploads after the Ozon image order", async () => {
    mockImageFetch();
    const row = await createProduct("SYNC-MANUAL");
    await db.insert(productImage).values({
      productId: row.id,
      storageKey: "manual/upload.jpg",
      position: 0,
    });

    const result = await syncProductImages(
      db,
      row.id,
      ["https://cdn.example/1.jpg", "https://cdn.example/2.jpg"],
      async () => ({}),
      (id, ext) => `test/${id}.${ext}`,
    );

    expect(result).toEqual({ added: 2, errors: 0 });
    const images = await imagesFor(row.id);
    expect(images.map((image) => image.position)).toEqual([0, 1, 2]);
    expect(images.map((image) => image.sourceUrl)).toEqual([
      "https://cdn.example/1.jpg",
      "https://cdn.example/2.jpg",
      null,
    ]);
  });

  it("keeps external references after an upload failure and repairs them later", async () => {
    mockImageFetch();
    const row = await createProduct("SYNC-3");
    const failed = await syncProductImages(
      db,
      row.id,
      ["https://cdn.example/repair.jpg"],
      async () => {
        throw new Error("storage unavailable");
      },
      (id, ext) => `test/${id}.${ext}`,
    );

    expect(failed).toEqual({ added: 0, errors: 1 });
    let images = await imagesFor(row.id);
    expect(images).toHaveLength(1);
    expect(images[0]?.storageKey).toBe("");

    const repaired = await syncProductImages(
      db,
      row.id,
      ["https://cdn.example/repair.jpg"],
      async () => ({}),
      (id, ext) => `test/${id}.${ext}`,
    );

    expect(repaired).toEqual({ added: 1, errors: 0 });
    images = await imagesFor(row.id);
    expect(images).toHaveLength(1);
    expect(images[0]?.storageKey).toBe(`test/${images[0]?.id}.jpg`);
    expect(images[0]?.position).toBe(0);
  });
});
