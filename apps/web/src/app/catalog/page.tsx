import { rubles } from "@starivaprint/products";
import { ArrowDown, PackageOpen, WandSparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import {
  collectCategories,
  getPublishedProducts,
  plural,
  type StorefrontProduct,
  splitCategoryName,
} from "../catalog-data";
import { ShopHeader } from "../shop-header";
import { ShopImage } from "../shop-image";

export const metadata: Metadata = {
  title: "Каталог — StarivaPrint",
  description:
    "Готовые изделия мастерской StarivaPrint: бирки, украшения и товары для дома и сада с доставкой через Ozon.",
};

type Row = StorefrontProduct;

const productForms = { one: "товар", few: "товара", many: "товаров" };
const categoryForms = { one: "категория", few: "категории", many: "категорий" };

function Card({ row }: { row: Row }) {
  const discount =
    row.oldPriceCents && row.oldPriceCents > row.priceCents
      ? Math.round((1 - row.priceCents / row.oldPriceCents) * 100)
      : 0;
  return (
    <Link href={`/catalog/${row.slug}`} className="shop-card">
      <span className="shop-card-media">
        {row.imageId ? (
          <ShopImage src={`/api/product-image/${row.imageId}`} alt={row.name} />
        ) : (
          <span className="shop-nophoto">фото скоро</span>
        )}
        {discount > 0 && <span className="shop-discount">−{discount}%</span>}
        {row.stock === 0 && (
          <span className="shop-availability">под заказ</span>
        )}
      </span>
      <span className="shop-card-body">
        {row.categoryName && (
          <span className="shop-card-category">
            {splitCategoryName(row.categoryName).shortName}
          </span>
        )}
        <strong>{row.name}</strong>
        <span className="shop-card-foot">
          <span className="shop-price">
            {rubles(row.priceCents)}
            {row.oldPriceCents ? <s>{rubles(row.oldPriceCents)}</s> : null}
          </span>
          <span className="shop-card-arrow" aria-hidden="true">
            →
          </span>
        </span>
      </span>
    </Link>
  );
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
    getPublishedProducts().catch(() => []),
  ]);
  const requestedCategory = firstParam(rawCategory);
  const sections = collectCategories(products);
  const selectedCategory = requestedCategory
    ? sections.find((category) => category.slug === requestedCategory)
    : undefined;
  const invalidCategory = Boolean(requestedCategory) && !selectedCategory;
  const visibleSections = requestedCategory
    ? selectedCategory
      ? [selectedCategory]
      : []
    : sections;
  const cheapest = products.reduce(
    (min, row) => Math.min(min, row.priceCents),
    Number.POSITIVE_INFINITY,
  );

  return (
    <>
      <ShopHeader
        categories={sections}
        activeCategory={selectedCategory?.slug}
      />
      <main className="shop-catalog">
        <section className="shop-hero">
          <div className="shop-hero-copy">
            <p className="shop-eyebrow">
              Готовые изделия · доставка через Ozon
            </p>
            <h1>{selectedCategory?.shortName ?? "Каталог готовых изделий"}</h1>
            <p className="shop-lead">
              {selectedCategory
                ? `${selectedCategory.count} ${plural(selectedCategory.count, productForms)} в категории. Выберите изделие, посмотрите фотографии и оформите заказ в пару шагов.`
                : "Готовые бирки, украшения и полезные вещи для дома и сада. Выберите изделие, посмотрите фотографии и оформите заказ в пару шагов."}
            </p>
            <div className="shop-hero-actions">
              <a href="#catalog-content" className="shop-hero-primary">
                Смотреть товары
                <ArrowDown size={17} aria-hidden="true" />
              </a>
              <Link href="/" className="shop-hero-secondary">
                <WandSparkles size={17} aria-hidden="true" />
                Собрать своё изделие
              </Link>
            </div>
            <dl className="shop-hero-stats">
              <div>
                <dt>{products.length}</dt>
                <dd>{plural(products.length, productForms)}</dd>
              </div>
              <div>
                <dt>{sections.length}</dt>
                <dd>{plural(sections.length, categoryForms)}</dd>
              </div>
              <div>
                <dt>
                  {Number.isFinite(cheapest) ? rubles(cheapest) : "скоро"}
                </dt>
                <dd>минимальная цена</dd>
              </div>
            </dl>
          </div>
          <div className="shop-hero-visual" aria-hidden="true">
            <span className="shop-hero-orbit" />
            <PackageOpen size={74} strokeWidth={1.25} />
            <strong>Готово к отправке</strong>
            <span>печать · упаковка · ПВЗ Ozon</span>
          </div>
        </section>

        <div id="catalog-content" className="shop-content">
          {invalidCategory ? (
            <section className="shop-empty">
              <h2>Такой категории пока нет</h2>
              <p>
                Возможно, товары обновились. Вернитесь к полному каталогу и
                выберите актуальную категорию.
              </p>
              <Link href="/catalog" className="shop-empty-link">
                Показать все товары
              </Link>
            </section>
          ) : !products.length ? (
            <section className="shop-empty">
              <h2>Каталог наполняется</h2>
              <p>
                Загляните чуть позже или соберите своё изделие в{" "}
                <Link href="/">конфигураторе</Link>.
              </p>
            </section>
          ) : (
            visibleSections.map((category) => (
              <section
                key={category.id}
                className="shop-section"
                aria-labelledby={`category-${category.id}`}
              >
                {!selectedCategory && (
                  <div className="shop-section-head">
                    <div>
                      <span>{category.parentName ?? "Категория"}</span>
                      <h2 id={`category-${category.id}`}>
                        {category.shortName}
                      </h2>
                    </div>
                    <Link
                      href={{
                        pathname: "/catalog",
                        query: { category: category.slug },
                      }}
                      prefetch={true}
                      className="shop-section-link"
                    >
                      {category.count} {plural(category.count, productForms)}
                    </Link>
                  </div>
                )}
                <div className="shop-grid">
                  {category.products.map((row) => (
                    <Card key={row.id} row={row} />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </main>
    </>
  );
}
