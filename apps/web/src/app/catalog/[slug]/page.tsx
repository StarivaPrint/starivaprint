import { rubles } from "@starivaprint/products";
import { productBySlug } from "@starivaprint/products/store";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  collectCategories,
  getPublishedProducts,
  splitCategoryName,
} from "../../catalog-data";
import { ShopHeader } from "../../shop-header";
import { ShopImage } from "../../shop-image";
import { OrderForm } from "./order-form";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const product = await productBySlug(slug).catch(() => null);
  if (!product) return {};
  return {
    title: `${product.name} — StarivaPrint`,
    description: product.description.slice(0, 160) || product.name,
  };
}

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

export const instant = false;

export default async function ProductPage({ params }: Params) {
  await connection();
  const { slug } = await params;
  const [product, catalogProducts] = await Promise.all([
    productBySlug(slug).catch(() => null),
    getPublishedProducts().catch(() => []),
  ]);
  if (!product) notFound();

  const categories = collectCategories(catalogProducts);
  const categoryParts = product.category
    ? splitCategoryName(product.category.name)
    : null;
  const description = plainText(product.description);
  return (
    <>
      <ShopHeader
        categories={categories}
        activeCategory={product.category?.slug}
      />
      <main className="shop-catalog shop-product">
        <nav className="shop-crumbs" aria-label="Хлебные крошки">
          <Link href="/catalog">Каталог</Link>
          {product.category && (
            <Link
              href={{
                pathname: "/catalog",
                query: { category: product.category.slug },
              }}
              prefetch={true}
            >
              {categoryParts?.shortName}
            </Link>
          )}
          <span aria-current="page">{product.name}</span>
        </nav>
        <div className="shop-detail">
          <div className="shop-gallery">
            {product.images.length ? (
              <>
                <ShopImage
                  className="shop-main-photo"
                  src={`/api/product-image/${product.images[0]?.id}`}
                  alt={product.name}
                  eager
                />
                {product.images.length > 1 && (
                  <div className="shop-thumbs">
                    {product.images.slice(1).map((image, index) => (
                      <ShopImage
                        key={image.id}
                        src={`/api/product-image/${image.id}`}
                        alt={`${product.name}, фото ${index + 2}`}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <span className="shop-nophoto">фото скоро</span>
            )}
          </div>
          <div className="shop-info">
            {product.category && (
              <Link
                className="shop-category"
                href={{
                  pathname: "/catalog",
                  query: { category: product.category.slug },
                }}
                prefetch={true}
              >
                {categoryParts?.shortName}
              </Link>
            )}
            <h1>{product.name}</h1>
            <p className="shop-price-lg">
              {rubles(product.priceCents)}
              {product.oldPriceCents ? (
                <s>{rubles(product.oldPriceCents)}</s>
              ) : null}
            </p>
            <p className="shop-stock">
              {product.stock > 0
                ? `В наличии: ${product.stock} шт.`
                : "Печатаем под заказ — 2–4 дня"}
            </p>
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
        <p className="shop-article">Артикул: {product.offerId}</p>
      </main>
    </>
  );
}
