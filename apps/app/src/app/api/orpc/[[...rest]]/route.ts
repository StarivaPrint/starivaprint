import { TmpFileUploadHandlerPlugin } from "@orpc/node";
import { onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { appRouter, createORPCContext } from "@starivaprint/api";
import { logger } from "@starivaprint/config";
import { B2B_ARTWORK_MAX_SIZE } from "@starivaprint/validators";

const maxBodySize = {
  memory: 2 * 1024 * 1024,
  file: B2B_ARTWORK_MAX_SIZE,
  stream: B2B_ARTWORK_MAX_SIZE,
};

const handler = new RPCHandler(appRouter, {
  plugins: [new TmpFileUploadHandlerPlugin({ maxBodySize })],
  interceptors: [
    onError((error) => {
      logger.error("orpc.handler_error", error);
    }),
  ],
});

async function handleRequest(request: Request) {
  const { auth } = await import("~/auth/server");

  const session = await auth.api.getSession({ headers: request.headers });

  const { response } = await handler.handle(request, {
    prefix: "/api/orpc",
    context: createORPCContext({
      headers: request.headers,
      session,
    }),
  });

  return response ?? new Response("Not found", { status: 404 });
}

// RPCHandler only accepts POST/PUT/PATCH/DELETE by default; GET and HEAD are
// treated as unmatched (and enabling them is unsafe with cookie-based auth),
// so they are not exported here.
export const POST = handleRequest;
export const PUT = handleRequest;
export const PATCH = handleRequest;
export const DELETE = handleRequest;
