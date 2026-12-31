import { listUserOrders } from "@starivaprint/orders/store";

import { protectedProcedure } from "../../orpc";
import { accountOrderPayload } from "./shared";

const activeStages = new Set(["Новая", "В работе", "Готова"]);

/**
 * Customer account overview: order history plus compact dashboard counters.
 *
 * @example client.shop.overview()
 */
export const overview = protectedProcedure.handler(async ({ context }) => {
  const orders = await listUserOrders(context.session.user.id, context.db);
  const active = orders.filter((order) => activeStages.has(order.record.stage));
  const completed = orders.filter((order) => order.record.stage === "Выдана");
  const spentCents = orders
    .filter((order) => order.record.stage !== "Отменена")
    .reduce((sum, order) => sum + Math.round((order.total ?? 0) * 100), 0);

  return {
    stats: {
      total: orders.length,
      active: active.length,
      completed: completed.length,
      spentCents,
    },
    orders: orders.map(accountOrderPayload),
  };
});
