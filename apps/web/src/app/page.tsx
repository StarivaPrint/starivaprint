import { publishedCatalog } from "@starivaprint/catalog/store";
import { connection } from "next/server";
import { Suspense } from "react";
import { CatalogContext } from "./catalog-context";
import Storefront from "./storefront";

async function CatalogStorefront() {
  await connection();
  return (
    <CatalogContext value={await publishedCatalog()}>
      <Storefront />
    </CatalogContext>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="wrap">Загружаем каталог…</p>}>
      <CatalogStorefront />
    </Suspense>
  );
}
