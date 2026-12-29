import { readOrder } from "@starivaprint/orders/store";
import { downloadObject, isStorageConfigured } from "@starivaprint/storage";
import { z } from "zod";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; index: string }> },
) {
  const { id, index } = await params;
  const key = z.uuidv4().safeParse(id);
  const position = z.coerce.number().int().min(0).max(199).safeParse(index);
  if (!key.success || !position.success || !isStorageConfigured())
    return new Response(null, { status: 404 });
  try {
    const order = await readOrder(key.data);
    const fileKey = order?.items?.[position.data]?.previewFileKey;
    if (!fileKey) return new Response(null, { status: 404 });
    const object = await downloadObject(fileKey);
    return new Response(new Uint8Array(object.body), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
