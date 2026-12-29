import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createTestDb } from "@starivaprint/db/testing";
import { initial } from "@starivaprint/orders";
import {
  createOrder,
  readOrder,
  saveProduction,
} from "@starivaprint/orders/store";
import { processPayment } from "./yookassa";

const config = {
  shop: "100",
  secret: "fixture",
  returnUrl: "https://example.com/",
};

for (const sandbox of [true, false]) {
  test(`ЮKassa: повтор после таймаута и сверка оплаты, test=${sandbox}`, async () => {
    const { db, close } = await createTestDb();
    try {
      const id = randomUUID();
      assert.equal(
        await createOrder(
          id,
          { name: "Тест", contact: "test", note: "" },
          initial,
          db,
        ),
        true,
      );
      let key = "";
      let wrong = true;
      const send = async (url: RequestInfo | URL, init?: RequestInit) => {
        const posting = init?.method === "POST";
        if (posting) {
          const header = new Headers(init.headers).get("Idempotence-Key");
          assert.ok(header);
          if (!key) {
            key = header;
            throw new Error("timeout");
          }
          assert.equal(header, key);
          assert.equal(JSON.parse(String(init.body)).amount.value, "110.05");
        } else assert.ok(String(url).endsWith("/payment-1"));
        return Response.json({
          id: "payment-1",
          status: posting ? "pending" : "succeeded",
          paid: !posting,
          amount: {
            value: !posting && wrong ? "0.01" : "110.05",
            currency: "RUB",
          },
          recipient: { account_id: config.shop },
          test: sandbox,
          metadata: { order_id: id, invoice_id: key },
          confirmation: { confirmation_url: "https://example.com/pay" },
        });
      };
      const quote = { goods: 100.05, shipping: 10 };
      await assert.rejects(
        processPayment(id, 1, config, quote, send, db),
        /timeout/,
      );
      assert.equal(await processPayment(id, 2, config, null, send, db), "");
      const pending = await readOrder(id, db);
      assert.equal(pending?.record.invoice?.status, "pending");
      assert.ok(await processPayment(id, 3, config, quote, send, db));
      assert.equal(
        await saveProduction(id, 3, { ...pending!.record, received: 100 }, db),
        false,
      );
      await assert.rejects(
        processPayment(id, 3, config, null, send, db),
        /verification/,
      );
      assert.equal((await readOrder(id, db))?.record.received, 0);
      wrong = false;
      assert.equal(await processPayment(id, 3, config, null, send, db), "");
      const paid = await readOrder(id, db);
      assert.equal(paid?.record.received, sandbox ? 0 : 110.05);
      assert.equal(paid?.record.invoice?.status, "succeeded");
      assert.ok(await processPayment(id, 4, config, null, send, db));
    } finally {
      await close();
    }
  });
}
