import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { call } from "@orpc/server";
import { shopOrder, shopOrderProduction } from "@starivaprint/db";
import { initial } from "@starivaprint/orders";
import { createOrder } from "@starivaprint/orders/store";

import { createSession, setupTestApi } from "../../../test/helpers";
import { shopRouter } from ".";

let api: Awaited<ReturnType<typeof setupTestApi>>;

beforeAll(async () => {
  api = await setupTestApi();
});
afterAll(() => api.close());

async function createShopOrder() {
  const id = crypto.randomUUID();
  const created = await createOrder(
    id,
    {
      name: "Анна",
      contact: "+7 900 000-00-00",
      note: "Позвонить перед отправкой",
      delivery: "Ozon",
      pickupPoint: "Москва, ПВЗ Ozon",
      total: 1250,
      items: [
        {
          title: "Снежинка",
          details: "PLA · белый",
          qty: 2,
          subtotal: 1250,
          previewFileKey: `orders/${id}/items/0.png`,
          payload: {
            source: "catalog",
            slug: "snowflake",
            imageId: "4ec61b66-4c9f-4d1d-a58d-a7fc924d8556",
          },
        },
      ],
    },
    { ...initial, stage: "В работе" },
    api.db,
  );
  if (!created) throw new Error("Failed to create test order");
  return id;
}

describe("shop customer cabinet", () => {
  it("requires authentication", async () => {
    const promise = call(shopRouter.overview, undefined, {
      context: api.context(),
    });
    await expect(promise).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("claims an order from a tracking link and returns a sanitized overview", async () => {
    const session = await createSession(api.db, { name: "Анна" });
    const id = await createShopOrder();

    const claimed = await call(
      shopRouter.claim,
      { reference: `https://starivaprint.ru/track/${id}` },
      { context: api.context(session) },
    );
    expect(claimed.status).toBe("claimed");
    expect(claimed.order.id).toBe(id);
    expect(claimed.order).not.toHaveProperty("record");
    expect(claimed.order.items[0]).not.toHaveProperty("previewFileKey");
    expect(claimed.order.items[0]).toMatchObject({
      productSlug: "snowflake",
      productImageId: "4ec61b66-4c9f-4d1d-a58d-a7fc924d8556",
      preview: true,
    });

    const overview = await call(shopRouter.overview, undefined, {
      context: api.context(session),
    });
    expect(overview.stats).toEqual({
      total: 1,
      active: 1,
      completed: 0,
      spentCents: 125000,
    });
    expect(overview.orders[0]).toMatchObject({
      id,
      stage: "В работе",
      pickupPoint: "Москва, ПВЗ Ozon",
      note: "Позвонить перед отправкой",
    });
  });

  it("is idempotent for the owner but never reassigns another customer's order", async () => {
    const owner = await createSession(api.db);
    const intruder = await createSession(api.db);
    const id = await createShopOrder();

    await call(
      shopRouter.claim,
      { reference: id },
      { context: api.context(owner) },
    );
    const again = await call(
      shopRouter.claim,
      { reference: id },
      { context: api.context(owner) },
    );
    expect(again.status).toBe("already");

    const conflict = await call(
      shopRouter.claim,
      { reference: id },
      { context: api.context(intruder) },
    ).catch((error) => error);
    expect(conflict).toMatchObject({ code: "CONFLICT" });

    const hidden = await call(
      shopRouter.byId,
      { id },
      { context: api.context(intruder) },
    ).catch((error) => error);
    expect(hidden).toMatchObject({ code: "NOT_FOUND" });
  });

  it("paginates complete history and counts paid goods across all pages", async () => {
    const session = await createSession(api.db);
    const context = api.context(session);
    const owner = {
      userId: session.user.id,
      name: "Анна",
      contact: "buyer@example.com",
    };
    const oldId = crypto.randomUUID();
    const canceledId = crypto.randomUUID();
    await api.db.insert(shopOrder).values([
      ...Array.from({ length: 100 }, () => ({
        ...owner,
        id: crypto.randomUUID(),
        createdAt: new Date("2026-01-02"),
        totalCents: 250,
      })),
      { ...owner, id: oldId, createdAt: new Date("2026-01-01") },
      {
        ...owner,
        id: canceledId,
        createdAt: new Date("2026-01-01"),
        totalCents: 999,
      },
      { ...owner, id: crypto.randomUUID(), userId: null, totalCents: 100000 },
    ]);
    await api.db.insert(shopOrderProduction).values([
      {
        orderId: oldId,
        version: 1,
        stage: "Выдана",
        invoice: {
          key: crypto.randomUUID(),
          shop: "test-shop",
          created: "2026-01-01T00:00:00.000Z",
          returnUrl: "https://example.com",
          goods: 100.05,
          shipping: 10,
          status: "succeeded",
        },
      },
      { orderId: canceledId, version: 1, stage: "Отменена" },
    ]);

    const first = await call(shopRouter.overview, undefined, { context });
    const second = await call(shopRouter.overview, { page: 2 }, { context });
    expect(first.totalPages).toBe(2);
    expect(first.orders).toHaveLength(100);
    expect(second.orders.map((order) => order.id).sort()).toEqual(
      [oldId, canceledId].sort(),
    );
    expect(first.stats).toEqual({
      total: 102,
      active: 100,
      completed: 1,
      spentCents: 35005,
    });
    expect(second.stats).toEqual(first.stats);
  });

  it("handles unsupported UUID versions as missing orders or invalid references", async () => {
    const context = api.context(await createSession(api.db));
    const id = "0f0f0f0f-1234-1abc-8def-000000000000";
    await expect(
      call(shopRouter.byId, { id }, { context }),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      call(shopRouter.claim, { reference: id }, { context }),
    ).rejects.toMatchObject({ code: "INVALID_REFERENCE" });
  });

  it("rejects references without a full order UUID", async () => {
    const session = await createSession(api.db);
    const error = await call(
      shopRouter.claim,
      { reference: "заказ без номера" },
      { context: api.context(session) },
    ).catch((caught) => caught);
    expect(error).toMatchObject({ code: "INVALID_REFERENCE" });
  });
});
