import { ArrowUpRight, Truck, WandSparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CatalogCategory } from "./shop-utils";

export function ShopHeader({
  categories,
  activeCategory,
  catalogPage = false,
}: {
  categories: CatalogCategory[];
  activeCategory?: string;
  catalogPage?: boolean;
}) {
  const allActive = catalogPage && !activeCategory;

  return (
    <header className="shop-header">
      <div className="shop-header-inner">
        <Link
          href="/"
          className="shop-brand"
          aria-label="StarivaPrint — на главную"
        >
          <span className="shop-brand-mark">
            <Image src="/mark.svg" alt="" width={27} height={27} />
          </span>
          <span className="shop-brand-word">
            Stariva<span>Print</span>
          </span>
        </Link>
        <nav className="shop-nav" aria-label="Основная навигация">
          <Link href="/">Конфигуратор</Link>
          <Link
            href="/catalog"
            className="active-section"
            aria-current={catalogPage ? "page" : undefined}
          >
            Готовые изделия
          </Link>
        </nav>
        <div className="shop-header-actions">
          <span className="shop-delivery">
            <Truck size={16} aria-hidden="true" />
            ПВЗ Ozon
          </span>
          <Link href="/" className="shop-cta">
            <WandSparkles size={16} aria-hidden="true" />
            Собрать своё
          </Link>
        </div>
      </div>
      {categories.length > 0 && (
        <div className="shop-categorybar">
          <nav
            className="shop-categorybar-inner"
            aria-label="Категории товаров"
          >
            <Link
              href="/catalog"
              prefetch={true}
              className={
                allActive
                  ? "shop-category-link active-section"
                  : "shop-category-link"
              }
              aria-current={allActive ? "page" : undefined}
            >
              Все товары
            </Link>
            {categories.map((category) => (
              <Link
                key={category.id}
                href={{
                  pathname: "/catalog",
                  query: { category: category.slug },
                }}
                prefetch={true}
                className={
                  activeCategory === category.slug
                    ? "shop-category-link active-section"
                    : "shop-category-link"
                }
                aria-current={
                  catalogPage && activeCategory === category.slug
                    ? "page"
                    : undefined
                }
              >
                <span>{category.shortName}</span>
                <small>{category.count}</small>
              </Link>
            ))}
            <span className="shop-category-hint">
              выбирайте категорию
              <ArrowUpRight size={14} aria-hidden="true" />
            </span>
          </nav>
        </div>
      )}
    </header>
  );
}
