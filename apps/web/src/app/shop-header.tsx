import { ArrowUpRight, Truck, UserRound, WandSparkles } from "lucide-react";
import Link from "next/link";
import { FloatingHeader } from "~/components/floating-header";
import { env } from "~/env";
import type { CatalogCategory } from "./shop-utils";

export function ShopHeader({
  categories,
  activeCategory,
  catalogPage = false,
  b2bPage = false,
}: {
  categories: CatalogCategory[];
  activeCategory?: string;
  catalogPage?: boolean;
  b2bPage?: boolean;
}) {
  const allActive = catalogPage && !activeCategory;

  return (
    <FloatingHeader className="shop-site-header">
      <div className="wrap">
        <div className="site-pill shop-pill">
          <div className="shop-head-row">
            <Link
              href="/"
              className="logo"
              aria-label="StarivaPrint — на главную"
            >
              <img src="/mark.svg" alt="" />
              Stariva<span>Print</span>
            </Link>
            <nav className="site-nav" aria-label="Основная навигация">
              <Link href="/">Конфигуратор</Link>
              <Link
                href="/catalog"
                className={
                  catalogPage || activeCategory ? "active-section" : undefined
                }
                aria-current={catalogPage ? "page" : undefined}
              >
                Готовые изделия
              </Link>
              <Link
                href="/b2b"
                className={b2bPage ? "active-section" : undefined}
                aria-current={b2bPage ? "page" : undefined}
              >
                B2B
              </Link>
            </nav>
            <div className="shop-actions">
              <a
                href={env.NEXT_PUBLIC_APP_URL}
                aria-label="Личный кабинет"
                className="account-entry account-entry-wide"
              >
                <UserRound size={16} aria-hidden="true" />
                <span>Кабинет</span>
              </a>
              <span className="shop-delivery">
                <Truck size={16} aria-hidden="true" />
                ПВЗ Ozon
              </span>
              <Link href="/" className="site-cta">
                <WandSparkles size={16} aria-hidden="true" />
                Собрать своё
              </Link>
            </div>
          </div>
          {categories.length > 0 && (
            <nav className="shop-cats" aria-label="Категории товаров">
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
          )}
        </div>
      </div>
    </FloatingHeader>
  );
}
