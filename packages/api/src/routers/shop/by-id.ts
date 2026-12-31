import { readOrder } from "@starivaprint/orders/store";
import { z } from "zod";

import { protectedProcedure } from "../../orpc";
import { accountOrderPayload } from "./shared";

/**
 * One order from the signed-in customer's account.
 *
 * @example client.shop.byId({ id: "7d4c…" })
 */
export const byId = protectedProcedure
  .errors({
    NOT_FOUND: { message: "Заказ не найден в вашем кабинете" },
  })
  .input(z.object({ id: z.uuid() }))
  .handler(async ({ context, input, errors }) => {
    if (!z.uuidv4().safeParse(input.id).success) throw errors.NOT_FOUND();
    const order = await readOrder(input.id, context.db);
    if (!order || order.userId !== context.session.user.id) {
      throw errors.NOT_FOUND();
    }
    return accountOrderPayload(order);
  });
