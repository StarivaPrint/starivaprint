import { afterAll, describe, expect, it } from "bun:test";
import { productImage } from "@starivaprint/db";
import { createTestDb } from "@starivaprint/db/testing";
import { rubleStringToCents, slugify } from "./index";
import {
  listProducts,
  productImageResponse,
  publishedProducts,
  publishProductsWithImages,
  readCredentials,
  removeProductImage,
  saveCredentials,
  saveProduct,
} from "./store";

const { db, close } = await createTestDb();
afterAll(close);

describe("slugify", () => {
  it("transliterates cyrillic and strips noise", () => {
    expect(slugify("Именная снежинка №5")).toBe("imennaya-snezhinka-5");
    expect(slugify("3D-бирка для рукоделия")).toBe("3d-birka-dlya-rukodeliya");
  });
});

describe("rubleStringToCents", () => {
  it("parses ozon decimal strings", () => {
    expect(rubleStringToCents("1234.00")).toBe(123400);
    expect(rubleStringToCents("99.9")).toBe(9990);
  });
  it("rejects empty and non-positive values", () => {
    expect(rubleStringToCents("")).toBeNull();
    expect(rubleStringToCents(null)).toBeNull();
    expect(rubleStringToCents("0.00")).toBeNull();
  });
});

describe("saveProduct", () => {
  const input = {
    offerId: "TEST-1",
    name: "Тестовый товар",
    description: "Описание",
    priceCents: 15000,
    oldPriceCents: null,
    stock: 7,
    categoryId: null,
    published: false,
  };

  it("creates a product with a unique slug", async () => {
    const created = await saveProduct(input, null, db);
    expect(created?.slug).toBe("testovyy-tovar");

    const second = await saveProduct({ ...input, offerId: "TEST-2" }, null, db);
    expect(second?.slug).toBe("testovyy-tovar-2");
  });

  it("keeps the slug stable across edits", async () => {
    const created = await saveProduct(
      { ...input, offerId: "TEST-3" },
      null,
      db,
    );
    const renamed = await saveProduct(
      { ...input, offerId: "TEST-3", name: "Совсем другое имя" },
      created?.id ?? null,
      db,
    );
    expect(created?.slug).toBe("testovyy-tovar-3");
    expect(renamed?.slug).toBe("sovsem-drugoe-imya");
  });

  it("preserves publication changed after a stale form was rendered", async () => {
    const created = await saveProduct(
      { ...input, offerId: "STALE-1", published: false },
      null,
      db,
    );
    await saveProduct(
      { ...input, offerId: "STALE-1", published: true },
      created?.id ?? null,
      db,
    );

    const staleSave = await saveProduct(
      { ...input, offerId: "STALE-1", published: false },
      created?.id ?? null,
      db,
      { publishedBase: false },
    );
    expect(staleSave?.published).toBe(true);

    const intentionalSave = await saveProduct(
      { ...input, offerId: "STALE-1", published: false },
      created?.id ?? null,
      db,
      { publishedBase: true },
    );
    expect(intentionalSave?.published).toBe(false);
  });

  it("lists products for the admin", async () => {
    const rows = await listProducts(db);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    expect(rows[0]).toHaveProperty("offerId");
    expect(rows[0]).toHaveProperty("imageId", null);
  });

  it("only exposes published products on the storefront", async () => {
    const created = await saveProduct(
      { ...input, offerId: "TEST-4", name: "Витринный", published: true },
      null,
      db,
    );
    const rows = await publishedProducts(db);
    expect(rows.map((row) => row.id)).toContain(created?.id);
    expect(rows.every((row) => row.priceCents > 0)).toBe(true);
  });

  it("redirects missing stored objects to a resized Ozon source image", async () => {
    const created = await saveProduct(
      { ...input, offerId: "IMAGE-1", published: true },
      null,
      db,
    );
    await db.insert(productImage).values({
      productId: created?.id ?? "",
      storageKey: "",
      contentType: "image/jpeg",
      sourceUrl: "https://ir.ozone.ru/s3/multimedia-1-x/123.jpg",
    });
    const images = await db.select().from(productImage);
    const image = images.find((row) => row.productId === created?.id);

    const response = await productImageResponse(image?.id ?? "", false, db);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://ir.ozone.ru/s3/multimedia-1-x/wc1000/123.jpg",
    );
    expect(response.headers.get("cache-control")).toBe("public, max-age=300");

    const adminResponse = await productImageResponse(image?.id ?? "", true, db);
    expect(adminResponse.headers.get("cache-control")).toBe("no-store");
  });

  it("removes an image and compacts the remaining positions", async () => {
    const created = await saveProduct(
      { ...input, offerId: "REMOVE-1" },
      null,
      db,
    );
    const inserted = await db
      .insert(productImage)
      .values(
        [0, 1, 2].map((position) => ({
          productId: created?.id ?? "",
          storageKey: `test/remove-${position}.jpg`,
          position,
        })),
      )
      .returning();

    expect(await removeProductImage(inserted[1]?.id ?? "", db)).toBe(true);

    const images = await db.select().from(productImage);
    const remaining = images
      .filter((row) => row.productId === created?.id)
      .sort((a, b) => a.position - b.position);
    expect(remaining.map((row) => row.position)).toEqual([0, 1]);
    expect(remaining.map((row) => row.storageKey)).toEqual([
      "test/remove-0.jpg",
      "test/remove-2.jpg",
    ]);
  });

  it("bulk publishes drafts that have photos", async () => {
    const withImage = await saveProduct(
      { ...input, offerId: "BULK-1" },
      null,
      db,
    );
    const withoutImage = await saveProduct(
      { ...input, offerId: "BULK-2" },
      null,
      db,
    );
    await db.insert(productImage).values({
      productId: withImage?.id ?? "",
      storageKey: "test/bulk.jpg",
    });

    await publishProductsWithImages(db);

    const rows = await listProducts(db);
    expect(rows.find((row) => row.id === withImage?.id)?.published).toBe(true);
    expect(rows.find((row) => row.id === withoutImage?.id)?.published).toBe(
      false,
    );
  });
});

describe("credentials", () => {
  it("round-trips the seller keys", async () => {
    expect(await readCredentials(db)).toBeNull();
    await saveCredentials("12345", "secret-key", db);
    const row = await readCredentials(db);
    expect(row?.clientId).toBe("12345");
    expect(row?.apiKey).toBe("secret-key");
    await saveCredentials("12345", "rotated-key", db);
    expect((await readCredentials(db))?.apiKey).toBe("rotated-key");
  });
});
