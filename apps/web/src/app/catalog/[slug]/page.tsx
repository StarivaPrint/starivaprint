import { rubles } from "@starivaprint/products";
import { productBySlug } from "@starivaprint/products/store";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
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
  const product = await productBySlug(slug).catch(() => null);
  if (!product) notFound();

  const description = plainText(product.description);
  return (
    <main className="shop-catalog shop-product">
      <header className="shop-head">
        <a className="logo" href="/">
          <img src="/mark.svg" alt="" />
          Stariva<span>Print</span>
        </a>
        <Link className="shop-back" href="/catalog">
          Весь каталог
        </Link>
      </header>
      <nav className="shop-crumbs" aria-label="Хлебные крошки">
        <Link href="/catalog">Каталог</Link>
        {product.category?.name && <span>{product.category.name}</span>}
      </nav>
      <div className="shop-detail">
        <div className="shop-gallery">
          {product.images.length ? (
            <>
              <img
                className="shop-main-photo"
                src={`/api/product-image/${product.images[0]?.id}`}
                alt={product.name}
              />
              {product.images.length > 1 && (
                <div className="shop-thumbs">
                  {product.images.slice(1).map((image, index) => (
                    <img
                      key={image.id}
                      src={`/api/product-image/${image.id}`}
                      alt={`${product.name}, фото ${index + 2}`}
                      loading="lazy"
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
          {product.category?.name && (
            <span className="shop-category">{product.category.name}</span>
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
  );
}
