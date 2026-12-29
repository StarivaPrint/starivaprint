import { logger } from "@starivaprint/config";
import { readOrder } from "@starivaprint/orders/store";
import { downloadObject, isStorageConfigured } from "@starivaprint/storage";
import { z } from "zod";
import { getOwner } from "~/auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getOwner())) return new Response(null, { status: 403 });
  const id = z.uuidv4().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  if (!isStorageConfigured()) return new Response(null, { status: 503 });

  try {
    const order = await readOrder(id.data);
    if (!order?.attachmentFileKey) return new Response(null, { status: 404 });
    const object = await downloadObject(order.attachmentFileKey);
    const body = new Uint8Array(object.body.byteLength);
    body.set(object.body);
    const filename = encodeURIComponent(
      order.attachment || "attachment.bin",
    ).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
    return new Response(body, {
      headers: {
        "Content-Type":
          order.attachmentContentType ??
          object.contentType ??
          "application/octet-stream",
        ...(object.body.byteLength
          ? { "Content-Length": String(object.body.byteLength) }
          : {}),
        "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logger.error("workshop.attachment_download_failed", error);
    return new Response(null, { status: 404 });
  }
}
