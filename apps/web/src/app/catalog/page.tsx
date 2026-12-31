import { publishedProducts } from "@starivaprint/products/store";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { connection } from "next/server";
import { CatalogBrowser } from "../catalog-browser";
import { ShopHeader } from "../shop-header";
import {
  collectCategories,
  pluralizeRu,
  shopCategorySlug,
} from "../shop-utils";

export const metadata: Metadata = {
  title: "Каталог готовых изделий — StarivaPrint",
  description:
    "Готовые изделия мастерской StarivaPrint: новогодние украшения и товары для дома с доставкой в пункт выдачи Ozon.",
};

async function getProducts() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 240 });
  return publishedProducts();
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export const instant = false;

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] | undefined }>;
}) {
  await connection();
  const [{ category: rawCategory }, products] = await Promise.all([
    searchParams,
    getProducts().catch(() => []),
  ]);
  const categories = collectCategories(products);
  const requestedCategory = firstParam(rawCategory);
  const selectedCategory = requestedCategory
    ? categories.find((category) => category.slug === requestedCategory)
    : undefined;
  const visibleProducts = selectedCategory
    ? products.filter((row) => shopCategorySlug(row) === selectedCategory.slug)
    : products;
  const inStock = visibleProducts.filter((row) => row.stock > 0).length;

  return (
    <>
      <ShopHeader
        categories={categories}
        activeCategory={selectedCategory?.slug}
        catalogPage
      />
      <main className="shop-catalog">
        <section className="shop-hero">
          <div>
            <span className="shop-eyebrow">Готовые изделия мастерской</span>
            <h1>
              {selectedCategory
                ? `${selectedCategory.shortName} — готовые изделия`
                : "Выберите украшение — мы бережно напечатаем и отправим"}
            </h1>
            <p className="shop-lead">
              {selectedCategory
                ? "Актуальные цены и остатки в выбранной категории, фотографии каждой модели и доставка в удобный пункт выдачи Ozon."
                : "Каталог перенесён из Ozon: актуальные цены и остатки, фотографии каждой модели, доставка в удобный пункт выдачи Ozon."}
            </p>
          </div>
          <div className="shop-stats">
            <div>
              <strong>{visibleProducts.length}</strong>
              <span>
                {pluralizeRu(
                  visibleProducts.length,
                  "модель",
                  "модели",
                  "моделей",
                )}
              </span>
            </div>
            <div>
              <strong>{inStock}</strong>
              <span>в наличии</span>
            </div>
            <div>
              <strong>2–4</strong>
              <span>дня под заказ</span>
            </div>
          </div>
        </section>

        {!products.length ? (
          <p className="shop-empty">
            Каталог наполняется — загляните чуть позже или соберите своё изделие
            в <Link href="/">конфигураторе</Link>.
          </p>
        ) : (
          <CatalogBrowser products={visibleProducts} />
        )}
      </main>
    </>
  );
}
