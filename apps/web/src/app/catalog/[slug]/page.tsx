import { rubles } from "@starivaprint/products";
import { productBySlug, publishedProducts } from "@starivaprint/products/store";
import { CircleCheck, Layers, Truck } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ProductGallery } from "../../product-gallery";
import { ShopCard } from "../../shop-card";
import { ShopHeader } from "../../shop-header";
import {
  collectCategories,
  colorFamily,
  discountPercent,
  displayName,
  productChips,
  type ShopProduct,
  shortCategory,
  stockLabel,
} from "../../shop-utils";
import { OrderForm } from "./order-form";

type Params = { params: Promise<{ slug: string }> };

/** Ozon descriptions may carry HTML markup; keep the text, drop the tags. */
function plainText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const product = await productBySlug(slug).catch(() => null);
  if (!product) return {};
  return {
    title: `${displayName(product.name)} — StarivaPrint`,
    description:
      plainText(product.description).slice(0, 160) ||
      `${product.name}. Доставка в пункт выдачи Ozon.`,
  };
}

async function getCatalogProducts() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 240 });
  return publishedProducts();
}

function relatedProducts(rows: ShopProduct[], slug: string, family: string) {
  return rows
    .filter((row) => row.slug !== slug)
    .sort(
      (a, b) =>
        Number(colorFamily(b.name) === family) -
          Number(colorFamily(a.name) === family) ||
        Number(b.stock > 0) - Number(a.stock > 0) ||
        a.priceCents - b.priceCents,
    )
    .slice(0, 4);
}

export const instant = false;

export default async function ProductPage({ params }: Params) {
  await connection();
  const { slug } = await params;
  const [product, catalogProducts] = await Promise.all([
    productBySlug(slug).catch(() => null),
    getCatalogProducts().catch(() => []),
  ]);
  if (!product) notFound();

  const categories = collectCategories(catalogProducts);
  const description = plainText(product.description);
  const category = shortCategory(product.category?.name ?? null);
  const discount = discountPercent(product);
  const chips = productChips(product.name);
  const related = relatedProducts(
    catalogProducts,
    product.slug,
    colorFamily(product.name),
  );

  return (
    <>
      <ShopHeader
        categories={categories}
        activeCategory={product.category?.slug ?? undefined}
      />
      <main className="shop-catalog shop-product">
        <nav className="shop-crumbs" aria-label="Хлебные крошки">
          <Link href="/catalog">Каталог</Link>
          {category &&
            (product.category ? (
              <span>
                <Link
                  href={{
                    pathname: "/catalog",
                    query: { category: product.category.slug },
                  }}
                >
                  {category}
                </Link>
              </span>
            ) : (
              <span>{category}</span>
            ))}
        </nav>
        <div className="shop-detail">
          <ProductGallery
            images={product.images.map((image) => ({ id: image.id }))}
            name={product.name}
          />
          <div className="shop-info">
            {category && <span className="shop-category">{category}</span>}
            <h1>{displayName(product.name)}</h1>
            {chips.length > 0 && (
              <div className="shop-attribute-row">
                {chips.map((chip) => (
                  <span key={chip}>{chip}</span>
                ))}
              </div>
            )}
            <p className="shop-price-lg">
              {rubles(product.priceCents)}
              {product.oldPriceCents ? (
                <s>{rubles(product.oldPriceCents)}</s>
              ) : null}
              {discount > 0 && (
                <span className="shop-discount">−{discount}%</span>
              )}
            </p>
            <p
              className={
                product.stock > 0 ? "shop-stock in-stock" : "shop-stock"
              }
            >
              {stockLabel(product.stock)}
            </p>
            <div className="shop-benefits">
              <span>
                <Layers aria-hidden />
                Аккуратная 3D-печать и ручная проверка
              </span>
              <span>
                <Truck aria-hidden />
                Отправка в пункт выдачи Ozon
              </span>
              <span>
                <CircleCheck aria-hidden />
                Оплата после подтверждения заказа
              </span>
            </div>
            <OrderForm
              slug={product.slug}
              name={product.name}
              priceCents={product.priceCents}
              stock={product.stock}
            />
          </div>
        </div>
        {description && (
          <section className="shop-description">
            <h2>Описание</h2>
            <p>{description}</p>
          </section>
        )}
        {related.length > 0 && (
          <section className="shop-related">
            <div className="shop-related-head">
              <h2>Смотрите также</h2>
              <Link href="/catalog">Весь каталог</Link>
            </div>
            <div className="shop-grid compact">
              {related.map((row) => (
                <ShopCard key={row.id} product={row} />
              ))}
            </div>
          </section>
        )}
        <p className="shop-article">Артикул: {product.offerId}</p>
      </main>
    </>
  );
}
