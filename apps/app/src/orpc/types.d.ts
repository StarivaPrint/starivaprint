import type { RouterClient } from "@orpc/server";
import type { appRouter } from "@starivaprint/api";

declare global {
  // eslint-disable-next-line no-var
  var $client: RouterClient<typeof appRouter> | undefined;
}
