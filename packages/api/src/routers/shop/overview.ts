import {
  listUserOrders,
  summarizeUserOrders,
} from "@starivaprint/orders/store";
import { z } from "zod";

import { protectedProcedure } from "../../orpc";
import { accountOrderPayload } from "./shared";

const PAGE_SIZE = 100;

/**
 * Customer account overview: paginated order history and totals for all orders.
 *
 * @example client.shop.overview()
 */
export const overview = protectedProcedure
  .input(
    z.object({ page: z.number().int().min(1).max(1_000_000_000) }).optional(),
  )
  .handler(async ({ context, input }) => {
    const page = input?.page ?? 1;
    const userId = context.session.user.id;
    const [orders, stats] = await Promise.all([
      listUserOrders(userId, context.db, PAGE_SIZE, (page - 1) * PAGE_SIZE),
      summarizeUserOrders(userId, context.db),
    ]);

    return {
      stats,
      orders: orders.map(accountOrderPayload),
      totalPages: Math.max(1, Math.ceil(stats.total / PAGE_SIZE)),
    };
  });
