import "server-only";
import { publishedProducts } from "@starivaprint/products/store";
import { cacheLife } from "next/cache";

export async function getPublishedProducts() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 240 });
  return publishedProducts();
}

export type StorefrontProduct = Awaited<
  ReturnType<typeof publishedProducts>
>[number];

export type CatalogCategory = {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  parentName: string | null;
  position: number;
  count: number;
  products: StorefrontProduct[];
};

/** Ozon categories arrive as paths; storefront labels use the leaf. */
export function splitCategoryName(name: string) {
  const parts = name
    .split(" / ")
    .map((part) => part.trim())
    .filter(Boolean);
  return {
    shortName: parts.at(-1) ?? name,
    parentName: parts.length > 1 ? parts.slice(0, -1).join(" / ") : null,
  };
}

const uncategorizedSlug = "bez-kategorii";

/** Group the flat product list into stable storefront categories. */
export function collectCategories(
  products: StorefrontProduct[],
): CatalogCategory[] {
  const categories = new Map<string, CatalogCategory>();
  for (const row of products) {
    const id = row.categoryId ?? uncategorizedSlug;
    const existing = categories.get(id);
    if (existing) {
      existing.products.push(row);
      existing.count++;
      continue;
    }
    const name = row.categoryName ?? "Разное";
    categories.set(id, {
      id,
      slug:
        row.categoryId && row.categorySlug
          ? row.categorySlug
          : (row.categoryId ?? uncategorizedSlug),
      name,
      ...splitCategoryName(name),
      position: row.categoryPosition ?? 0,
      count: 1,
      products: [row],
    });
  }
  return [...categories.values()].sort((a, b) => {
    if (a.id === uncategorizedSlug) return 1;
    if (b.id === uncategorizedSlug) return -1;
    return a.position - b.position || a.name.localeCompare(b.name, "ru");
  });
}

const pluralRules = new Intl.PluralRules("ru-RU");

export function plural(
  amount: number,
  forms: { one: string; few: string; many: string },
) {
  const rule = pluralRules.select(amount);
  return rule === "one" ? forms.one : rule === "few" ? forms.few : forms.many;
}
