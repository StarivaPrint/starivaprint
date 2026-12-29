import { photoResponse } from "@starivaprint/catalog/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return photoResponse((await params).id);
}
