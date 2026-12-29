import { readOrder } from "@starivaprint/orders/store";
import { z } from "zod";
import { trackPayload } from "../track";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = z.uuidv4().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  try {
    const order = await readOrder(id.data);
    if (!order) return new Response(null, { status: 404 });
    return Response.json(trackPayload(order), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return new Response(null, { status: 500 });
  }
}
