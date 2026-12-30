import { publishedCatalog } from "@starivaprint/catalog/store";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { CatalogContext } from "./catalog-context";
import Storefront from "./storefront";

async function getPublishedCatalog() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 240 });
  return publishedCatalog();
}

export const instant = false;

export default async function Page() {
  await connection();
  return (
    <CatalogContext value={await getPublishedCatalog()}>
      <Storefront />
    </CatalogContext>
  );
}
