"use client";

import { Search, X } from "lucide-react";
import { useState } from "react";
import { ShopCard } from "./shop-card";
import {
  type ColorFamily,
  colorFamily,
  colorLabel,
  discountPercent,
  normalizeText,
  pluralizeRu,
  type ShopProduct,
  shortCategory,
} from "./shop-utils";

type Availability = "all" | "stock" | "order";
type Sort = "featured" | "price-asc" | "price-desc" | "discount" | "name";

function sortProducts(products: ShopProduct[], sort: Sort) {
  const rows = [...products];
  if (sort === "price-asc")
    return rows.sort((a, b) => a.priceCents - b.priceCents);
  if (sort === "price-desc")
    return rows.sort((a, b) => b.priceCents - a.priceCents);
  if (sort === "discount")
    return rows.sort((a, b) => discountPercent(b) - discountPercent(a));
  if (sort === "name")
    return rows.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  return rows.sort(
    (a, b) =>
      Number(b.stock > 0) - Number(a.stock > 0) ||
      b.stock - a.stock ||
      a.priceCents - b.priceCents,
  );
}

export function CatalogBrowser({ products }: { products: ShopProduct[] }) {
  const [query, setQuery] = useState("");
  const [availability, setAvailability] = useState<Availability>("all");
  const [color, setColor] = useState<ColorFamily | "all">("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<Sort>("featured");

  const categories = [...new Set(products.map((row) => row.categoryName ?? ""))]
    .filter((name, index, all) => all.indexOf(name) === index)
    .sort((a, b) => a.localeCompare(b, "ru"));
  const words = normalizeText(query).split(" ").filter(Boolean);
  const filtered = products.filter((row) => {
    if (availability === "stock" && row.stock <= 0) return false;
    if (availability === "order" && row.stock > 0) return false;
    if (color !== "all" && colorFamily(row.name) !== color) return false;
    if (category !== "all" && (row.categoryName ?? "") !== category)
      return false;
    if (!words.length) return true;
    const text = normalizeText(
      `${row.name} ${row.categoryName ?? ""} ${row.priceCents / 100}`,
    );
    return words.every((word) => text.includes(word));
  });
  const sorted = sortProducts(filtered, sort);
  const hasFilters =
    query.trim() !== "" ||
    availability !== "all" ||
    color !== "all" ||
    category !== "all" ||
    sort !== "featured";

  function reset() {
    setQuery("");
    setAvailability("all");
    setColor("all");
    setCategory("all");
    setSort("featured");
  }

  return (
    <section className="shop-browser" aria-label="Выбор готовых изделий">
      <div className="shop-panel">
        <label className="shop-search">
          <Search aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Найти игрушку: дед мороз, домик, набор…"
            aria-label="Поиск по каталогу"
          />
          {query && (
            <button
              type="button"
              aria-label="Очистить поиск"
              onClick={() => setQuery("")}
            >
              <X aria-hidden />
            </button>
          )}
        </label>
        <label className="shop-sort">
          Сортировка
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
          >
            <option value="featured">Сначала в наличии</option>
            <option value="price-asc">Цена: по возрастанию</option>
            <option value="price-desc">Цена: по убыванию</option>
            <option value="discount">Больше скидка</option>
            <option value="name">По названию</option>
          </select>
        </label>
      </div>

      <div className="shop-filters">
        <div className="shop-chip-row">
          {(
            [
              ["all", "Все"],
              ["stock", "В наличии"],
              ["order", "Под заказ"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={availability === value ? "active" : ""}
              aria-pressed={availability === value}
              onClick={() => setAvailability(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="shop-chip-row">
          <button
            type="button"
            className={color === "all" ? "active" : ""}
            aria-pressed={color === "all"}
            onClick={() => setColor("all")}
          >
            Любой цвет
          </button>
          {(["red", "blue", "other"] as const).map((family) => (
            <button
              key={family}
              type="button"
              className={color === family ? "active" : ""}
              aria-pressed={color === family}
              onClick={() => setColor(family)}
            >
              {colorLabel(family)}
            </button>
          ))}
        </div>
        {categories.length > 1 && (
          <label className="shop-category-filter">
            Категория
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="all">Все категории</option>
              {categories.map((name) => (
                <option key={name || "misc"} value={name}>
                  {shortCategory(name) || "Разное"}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="shop-resultline" aria-live="polite">
        <span>
          {sorted.length === products.length
            ? `${products.length} ${pluralizeRu(products.length, "товар", "товара", "товаров")}`
            : `Найдено: ${sorted.length} из ${products.length}`}
        </span>
        {hasFilters && (
          <button type="button" onClick={reset}>
            Сбросить фильтры
          </button>
        )}
      </div>

      {sorted.length ? (
        <div className="shop-grid">
          {sorted.map((row, index) => (
            <ShopCard key={row.id} product={row} priority={index < 4} />
          ))}
        </div>
      ) : (
        <div className="shop-no-results">
          <h2>Ничего не нашлось</h2>
          <p>Попробуйте короче: например, «олень», «домик» или «красный».</p>
          <button type="button" className="shop-reset" onClick={reset}>
            Показать весь каталог
          </button>
        </div>
      )}
    </section>
  );
}
