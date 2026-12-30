import { productImageResponse } from "@starivaprint/products/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return productImageResponse((await params).id);
}
