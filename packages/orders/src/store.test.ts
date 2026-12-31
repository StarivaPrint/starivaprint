import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { user } from "@starivaprint/db";
import { createTestDb } from "@starivaprint/db/testing";
import {
  finances,
  initial,
  type NewOrder,
  type Resource,
  resourceUsage,
} from "./index";
import {
  claimNotification,
  claimOrder,
  createOrder,
  finishNotification,
  listUserOrders,
  loadOrders,
  loadResources,
  readOrder,
  saveProduction,
  saveResource,
} from "./store";

const orderData: NewOrder = {
  name: "Тест",
  contact: "test@example.com",
  note: "",
};

test("Исправление расхода заменяет прежний расход, не меняя тариф заказа", async () => {
  const { db, close } = await createTestDb();
  try {
    const id = randomUUID();
    const material: Resource = {
      id: randomUUID(),
      kind: "material",
      name: "PLA",
      color: "#abcdef",
      rate: 1200,
      received: 1000,
      threshold: 100,
    };
    const printer: Resource = {
      id: randomUUID(),
      kind: "printer",
      name: "№1",
      state: "Свободен",
      rate: 60,
    };
    assert.equal(await saveResource(0, material, db), true);
    assert.equal(await saveResource(0, printer, db), false);
    assert.equal(await saveResource(1, printer, db), true);
    assert.equal(await createOrder(id, orderData, initial, db), true);

    const record = {
      ...initial,
      materialId: material.id,
      printerId: printer.id,
      perKg: material.rate,
      perHour: printer.rate,
      grams: 100,
      minutes: 60,
    };
    assert.equal(
      await saveProduction(id, 1, { ...record, printerId: material.id }, db),
      false,
    );
    assert.equal(await saveProduction(id, 1, record, db), true);
    assert.equal(
      await saveProduction(id, 2, { ...record, grams: 200, minutes: 90 }, db),
      true,
    );
    assert.equal(await saveResource(2, { ...material, rate: 1500 }, db), true);
    const { orders } = await loadOrders(db);
    const usage = resourceUsage(orders);
    assert.equal(usage.get(material.id), 200);
    assert.equal(usage.get(printer.id), 90);
    assert.equal(finances(orders[0]?.record ?? initial).costs, 33000);
    assert.equal((await loadResources(db)).resources[0]?.rate, 1500);
  } finally {
    await close();
  }
});

test("Параллельные правки не перезаписывают заказ или сохранённую версию", async () => {
  const { db, close } = await createTestDb();
  try {
    const id = randomUUID();
    assert.equal(await createOrder(id, orderData, initial, db), true);
    const results = await Promise.all(
      [100, 200].map((received) =>
        saveProduction(id, 1, { ...initial, received }, db),
      ),
    );
    assert.equal(results.filter(Boolean).length, 1);
    const order = await readOrder(id, db);
    assert.equal(order?.version, 2);
    assert.equal(order?.record.received, results[0] ? 100 : 200);
  } finally {
    await close();
  }
});

test("Создание заказа идемпотентно и хранит позиции в Postgres", async () => {
  const { db, close } = await createTestDb();
  try {
    const id = randomUUID();
    const data: NewOrder = {
      ...orderData,
      delivery: "Ozon",
      pickupPoint: "Москва, ПВЗ Ozon",
      business: {
        company: "Studio",
        quantity: 50,
        requestedDate: "2027-01-20",
      },
      total: 5000,
      items: [
        {
          title: "Бирки",
          details: "PLA · белый",
          qty: 50,
          subtotal: 5000,
          previewFileKey: `orders/${id}/items/0-preview.png`,
        },
      ],
    };
    const record = { ...initial, stage: "В работе" as const };
    assert.equal(await createOrder(id, data, record, db), true);
    assert.equal(await createOrder(id, data, record, db), false);
    const { orders, skipped } = await loadOrders(db);
    assert.equal(skipped, 0);
    assert.equal(orders.length, 1);
    assert.equal(orders[0]?.id, id);
    assert.equal(orders[0]?.version, 1);
    assert.equal(orders[0]?.record.stage, "В работе");
    assert.equal(orders[0]?.business?.quantity, 50);
    assert.equal(
      orders[0]?.items?.[0]?.previewFileKey,
      `orders/${id}/items/0-preview.png`,
    );
  } finally {
    await close();
  }
});

test("Уведомление захватывается один раз и завершается идемпотентно", async () => {
  const { db, close } = await createTestDb();
  try {
    const id = randomUUID();
    assert.equal(await createOrder(id, orderData, initial, db), true);
    const claims = await Promise.all([
      claimNotification(id, db),
      claimNotification(id, db),
    ]);
    assert.equal(claims.filter((claim) => claim.type === "claimed").length, 1);
    await finishNotification(id, { notification: "sent" }, db);
    const completed = await claimNotification(id, db);
    assert.deepEqual(completed, {
      type: "completed",
      outcome: { notification: "sent", demo: undefined },
    });
  } finally {
    await close();
  }
});

test("Заказ прикрепляется только к одному аккаунту покупателя", async () => {
  const { db, close } = await createTestDb();
  try {
    const userId = randomUUID();
    await db.insert(user).values({
      id: userId,
      name: "Покупатель",
      email: `${userId}@test.local`,
    });
    const id = randomUUID();
    assert.equal(await createOrder(id, orderData, initial, db), true);

    assert.equal(await claimOrder(id, userId, db), "claimed");
    assert.equal(await claimOrder(id, userId, db), "already");
    assert.equal(await claimOrder(id, randomUUID(), db), "conflict");

    const mine = await listUserOrders(userId, db);
    assert.equal(mine.length, 1);
    assert.equal(mine[0]?.id, id);
    assert.equal(mine[0]?.userId, userId);
    assert.equal((await listUserOrders(randomUUID(), db)).length, 0);
  } finally {
    await close();
  }
});
