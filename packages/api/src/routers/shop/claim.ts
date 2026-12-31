import { claimOrder, readOrder } from "@starivaprint/orders/store";
import { z } from "zod";

import { protectedProcedure } from "../../orpc";
import { accountOrderPayload } from "./shared";

const orderIdInText = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i;

function extractOrderId(reference: string) {
  return reference.match(orderIdInText)?.[0];
}

/**
 * Attach a previously placed order to the signed-in customer's account.
 * The tracking UUID remains the ownership capability: it is shown to the buyer
 * after checkout, but never appears in public lists.
 *
 * @example client.shop.claim({ reference: "https://starivaprint.ru/track/…" })
 */
export const claim = protectedProcedure
  .errors({
    INVALID_REFERENCE: {
      message: "Вставьте полную ссылку на отслеживание или UUID заказа",
    },
    NOT_FOUND: { message: "Заказ не найден. Проверьте ссылку из заявки." },
    CONFLICT: { message: "Этот заказ уже привязан к другому аккаунту" },
  })
  .input(z.object({ reference: z.string().trim().min(8).max(500) }))
  .handler(async ({ context, input, errors }) => {
    const id = extractOrderId(input.reference);
    if (!id || !z.uuidv4().safeParse(id).success) {
      throw errors.INVALID_REFERENCE();
    }

    const result = await claimOrder(id, context.session.user.id, context.db);
    if (result === "missing") throw errors.NOT_FOUND();
    if (result === "conflict") throw errors.CONFLICT();

    const order = await readOrder(id, context.db);
    if (!order) throw errors.NOT_FOUND();
    return {
      status: result,
      order: accountOrderPayload(order),
    };
  });
