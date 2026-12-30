import { publishedProducts } from "@starivaprint/products/store";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { CatalogBrowser } from "../catalog-browser";
import { pluralizeRu } from "../shop-utils";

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

export const instant = false;

export default async function CatalogPage() {
  await connection();
  const products = await getProducts().catch(() => []);
  const inStock = products.filter((row) => row.stock > 0).length;

  return (
    <main className="shop-catalog">
      <header className="shop-head">
        <a className="logo" href="/">
          <Image src="/mark.svg" alt="" width={34} height={34} />
          Stariva<span>Print</span>
        </a>
        <Link className="shop-back" href="/">
          Конфигуратор и индивидуальный заказ
        </Link>
      </header>

      <section className="shop-hero">
        <div>
          <span className="shop-eyebrow">Готовые изделия мастерской</span>
          <h1>Выберите украшение — мы бережно напечатаем и отправим</h1>
          <p className="shop-lead">
            Каталог перенесён из Ozon: актуальные цены и остатки, фотографии
            каждой модели, доставка в удобный пункт выдачи Ozon.
          </p>
        </div>
        <div className="shop-stats">
          <div>
            <strong>{products.length}</strong>
            <span>
              {pluralizeRu(products.length, "модель", "модели", "моделей")}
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
          Каталог наполняется — загляните чуть позже или соберите своё изделие в{" "}
          <Link href="/">конфигураторе</Link>.
        </p>
      ) : (
        <CatalogBrowser products={products} />
      )}
    </main>
  );
}
