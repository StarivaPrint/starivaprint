import { test } from "bun:test";
import assert from "node:assert/strict";
import type { Invoice, StoredOrder } from "@starivaprint/orders";
import { initial } from "@starivaprint/orders";
import { progress, trackPayload } from "./track";

function order(overrides: Partial<StoredOrder> = {}): StoredOrder {
  return {
    id: "0f0f0f0f-1234-4abc-8def-000000000000",
    created: "2026-01-10T12:00:00.000Z",
    name: "Максим Сидоров",
    contact: "+7 900 000-00-00",
    note: "",
    pickupPoint: "Озон, ул. Ленина 1",
    total: 292.5,
    items: [
      {
        title: "3D-бирка",
        details: "45 × 15 мм",
        qty: 5,
        subtotal: 292.5,
        previewFileKey: "orders/x/items/0-abc.png",
        payload: { input: { id: 0, qty: 5, custom: { cat: 0 } } },
      },
    ],
    version: 1,
    record: { ...initial, stage: "В работе", due: "2026-01-20" },
    ...overrides,
  };
}

test("Отслеживание не раскрывает контакты, пункт выдачи и ключи файлов", () => {
  const payload = trackPayload(order());
  const serialized = JSON.stringify(payload);
  assert(!serialized.includes("900 000"), "contact leaked");
  assert(!serialized.includes("Ленина"), "pickup point leaked");
  assert(!serialized.includes("orders/x/items"), "file key leaked");
  assert.equal(payload.name, "Максим");
  assert.equal(payload.stage, "В работе");
  assert.equal(payload.due, "2026-01-20");
  assert.equal(payload.items[0]?.preview, true);
  assert.deepEqual(payload.items[0]?.input, {
    id: 0,
    qty: 5,
    custom: { cat: 0 },
  });
});

test("Этапы производства выстраиваются в шкалу прогресса", () => {
  assert.equal(progress("Новая"), 0);
  assert.equal(progress("В работе"), 1);
  assert.equal(progress("Готова"), 2);
  assert.equal(progress("Выдана"), 3);
  assert.equal(progress("Отменена"), -1);
});

test("Статус оплаты и B2B-запрос попадают в карточку заказа", () => {
  const invoice: Invoice = {
    key: "0f0f0f0f-1234-4abc-8def-000000000001",
    created: "2026-01-10T12:00:00.000Z",
    shop: "test",
    returnUrl: "https://example.org/back",
    goods: 100,
    shipping: 0,
    status: "succeeded",
  };
  for (const sandbox of [undefined, false, true]) {
    const payload = trackPayload(
      order({
        business: { company: "ООО Ромашка", quantity: 500 },
        record: {
          ...initial,
          invoice: { ...invoice, test: sandbox },
        },
      }),
    );
    assert.equal(payload.payment, "succeeded");
    assert.equal(payload.paymentTest, sandbox || undefined);
    assert.equal(payload.business?.company, "ООО Ромашка");
  }
});
