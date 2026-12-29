import type { RouterClient } from "@orpc/server";
import type { webApiRouter } from "@starivaprint/web-api";

declare global {
  // eslint-disable-next-line no-var
  var $client: RouterClient<typeof webApiRouter> | undefined;
}
