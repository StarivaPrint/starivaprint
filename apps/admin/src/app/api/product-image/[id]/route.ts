import { productImageResponse } from "@starivaprint/products/store";
import { getOwner } from "~/auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getOwner())) return new Response(null, { status: 403 });
  return productImageResponse((await params).id, true);
}
