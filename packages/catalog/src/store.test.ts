import assert from "node:assert/strict";
import { test } from "node:test";
import { createTestDb } from "@starivaprint/db/testing";
import { available, unitPrice } from "./index";
import {
  type CatalogObjectStore,
  photoResponse,
  publishedCatalog,
  readCatalog,
  saveListing,
} from "./store";

function memoryObjects() {
  const objects = new Map<string, Uint8Array>();
  const store: CatalogObjectStore = {
    async upload(key, body) {
      objects.set(key, body);
    },
    async download(key) {
      const body = objects.get(key);
      if (!body) throw new Error("missing object");
      return { body };
    },
  };
  return { objects, store };
}

test("Публикация, смена цены, скрытие фото и защита от одновременных правок", async () => {
  const { db, close } = await createTestDb();
  const { objects, store } = memoryObjects();
  try {
    const { entries } = await readCatalog(db);
    const id = entries.length;
    const draft = {
      ...entries[0]!,
      price: 10005,
      discount: 10,
      sizes: ["60 мм"],
      published: false,
    };
    assert.ok(
      await saveListing(0, null, draft, new Uint8Array([1, 2]), db, store),
    );
    const hidden = await publishedCatalog(db);
    assert.equal(hidden.entries[id], null);
    const photo = (await readCatalog(db)).entries[id]?.photo;
    assert.ok(photo);
    assert.equal(objects.size, 1);
    assert.equal((await photoResponse(photo, false, db, store)).status, 404);
    const active = { ...draft, published: true };
    const writes = await Promise.all([
      saveListing(1, id, active, undefined, db, store),
      saveListing(1, id, active, undefined, db, store),
    ]);
    assert.equal(writes.filter(Boolean).length, 1);
    const catalog = await publishedCatalog(db);
    const item = { id, color: 3, size: "60 мм" };
    assert.ok(available(catalog, item));
    assert.ok(!available(catalog, { ...item, size: "80 мм" }));
    assert.ok(!available(catalog, { ...item, color: 9 }));
    assert.equal(unitPrice(catalog.entries[id]!), 9005);
    assert.equal((await photoResponse(photo, false, db, store)).status, 200);
    assert.ok(
      await saveListing(
        2,
        id,
        { ...draft, price: 20000 },
        undefined,
        db,
        store,
      ),
    );
    assert.equal((await photoResponse(photo, false, db, store)).status, 404);
    assert.ok(!available(await publishedCatalog(db), item));
    assert.equal(unitPrice(catalog.entries[id]!), 9005);
  } finally {
    await close();
  }
});
