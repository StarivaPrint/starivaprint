import { ArrowUpRight, Truck, WandSparkles } from "lucide-react";
import Link from "next/link";

type HeaderCategory = {
  id: string;
  slug: string;
  name: string;
  shortName?: string;
  count: number;
};

export function ShopHeader({
  categories,
  activeCategory,
}: {
  categories: HeaderCategory[];
  activeCategory?: string;
}) {
  return (
    <header className="shop-header">
      <div className="shop-header-inner">
        <Link
          href="/"
          className="shop-brand"
          aria-label="StarivaPrint — на главную"
        >
          <span className="shop-brand-mark">
            <img src="/mark.svg" alt="" />
          </span>
          <span className="shop-brand-word">
            Stariva<span>Print</span>
          </span>
        </Link>
        <nav className="shop-nav" aria-label="Основная навигация">
          <Link href="/">Конфигуратор</Link>
          <Link href="/catalog" aria-current="page">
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
              className="shop-category-link"
              aria-current={!activeCategory ? "page" : undefined}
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
                className="shop-category-link"
                aria-current={
                  activeCategory === category.slug ? "page" : undefined
                }
              >
                <span>{category.shortName ?? category.name}</span>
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
