import { rubles } from "@starivaprint/products";
import { publishedProducts } from "@starivaprint/products/store";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Каталог — StarivaPrint",
  description:
    "Готовые изделия мастерской StarivaPrint: бирки, украшения и товары для дома и сада с доставкой через Ozon.",
};

async function getProducts() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 240 });
  return publishedProducts();
}

type Row = Awaited<ReturnType<typeof publishedProducts>>[number];

function Card({ row }: { row: Row }) {
  return (
    <Link href={`/catalog/${row.slug}`} className="shop-card">
      {row.imageId ? (
        <img
          src={`/api/product-image/${row.imageId}`}
          alt={row.name}
          loading="lazy"
        />
      ) : (
        <span className="shop-nophoto">фото скоро</span>
      )}
      <strong>{row.name}</strong>
      <span className="shop-price">
        {rubles(row.priceCents)}
        {row.oldPriceCents ? <s>{rubles(row.oldPriceCents)}</s> : null}
      </span>
      {row.stock === 0 && <span className="shop-outstock">под заказ</span>}
    </Link>
  );
}

export const instant = false;

export default async function CatalogPage() {
  await connection();
  const products = await getProducts().catch(() => []);

  const groups = new Map<string, Row[]>();
  for (const row of products) {
    const key = row.categoryName ?? "";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const sections = [...groups.entries()].sort(([a], [b]) =>
    a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "ru"),
  );

  return (
    <main className="shop-catalog">
      <header className="shop-head">
        <a className="logo" href="/">
          <img src="/mark.svg" alt="" />
          Stariva<span>Print</span>
        </a>
        <a className="shop-back" href="/">
          Конфигуратор и индивидуальный заказ
        </a>
      </header>
      <h1>Каталог готовых изделий</h1>
      <p className="shop-lead">
        Печатаем и отправляем в пункт выдачи Ozon. Выберите товар, чтобы увидеть
        фотографии и оформить заказ.
      </p>
      {!products.length ? (
        <p className="shop-empty">
          Каталог наполняется — загляните чуть позже или соберите своё изделие в{" "}
          <Link href="/">конфигураторе</Link>.
        </p>
      ) : (
        sections.map(([category, rows]) => (
          <section key={category || "misc"} className="shop-section">
            <h2>{category || "Разное"}</h2>
            <div className="shop-grid">
              {rows.map((row) => (
                <Card key={row.id} row={row} />
              ))}
            </div>
          </section>
        ))
      )}
    </main>
  );
}
