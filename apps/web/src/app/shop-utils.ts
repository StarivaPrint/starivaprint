export type ShopProduct = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  oldPriceCents: number | null;
  stock: number;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
  categoryPosition: number | null;
  imageId: string | null;
};

export type CatalogCategory = {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  position: number;
  count: number;
};

const uncategorizedSlug = "bez-kategorii";

export function shopCategorySlug(
  product: Pick<ShopProduct, "categoryId" | "categorySlug">,
) {
  if (product.categoryId && product.categorySlug) return product.categorySlug;
  return product.categoryId ?? uncategorizedSlug;
}

/** Group the flat product list into stable storefront categories. */
export function collectCategories(products: ShopProduct[]) {
  const categories = new Map<string, CatalogCategory>();
  for (const row of products) {
    const id = row.categoryId ?? uncategorizedSlug;
    const existing = categories.get(id);
    if (existing) {
      existing.count++;
      continue;
    }
    const name = row.categoryName ?? "Разное";
    categories.set(id, {
      id,
      slug: shopCategorySlug(row),
      name,
      shortName: shortCategory(name) || "Разное",
      position: row.categoryPosition ?? 0,
      count: 1,
    });
  }
  return [...categories.values()].sort((a, b) => {
    if (a.id === uncategorizedSlug) return 1;
    if (b.id === uncategorizedSlug) return -1;
    return a.position - b.position || a.name.localeCompare(b.name, "ru");
  });
}

export function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^а-яa-z0-9]+/g, " ")
    .trim();
}

export function displayName(name: string) {
  const shortened = name
    .replace(/^ёлочн(ая|ые) игрушк(а|и)\s+/i, "")
    .replace(/,\s*3d[- ]печать\.?$/i, "")
    .trim();
  return shortened || name;
}

export function shortCategory(category: string | null) {
  if (!category) return "";
  return category.split("/").at(-1)?.trim() || category;
}

export type ColorFamily = "red" | "blue" | "other";

export function colorFamily(name: string): ColorFamily {
  const normalized = normalizeText(name);
  if (normalized.includes("красно бел")) return "red";
  if (normalized.includes("сине бел")) return "blue";
  return "other";
}

export function colorLabel(family: ColorFamily) {
  return family === "red"
    ? "Красно-белые"
    : family === "blue"
      ? "Сине-белые"
      : "Другие цвета";
}

export function pluralizeRu(
  count: number,
  one: string,
  few: string,
  many: string,
) {
  const mod100 = Math.abs(count) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

export function discountPercent(
  product: Pick<ShopProduct, "priceCents" | "oldPriceCents">,
) {
  if (!product.oldPriceCents || product.oldPriceCents <= product.priceCents)
    return 0;
  return Math.round(
    ((product.oldPriceCents - product.priceCents) / product.oldPriceCents) *
      100,
  );
}

export function productChips(name: string) {
  const chips: string[] = [];
  const family = colorFamily(name);
  if (family === "red") chips.push("красно-белая серия");
  if (family === "blue") chips.push("сине-белая серия");
  if (/3d[- ]печать/i.test(name)) chips.push("3D-печать");
  const setMatch = name.match(/набор\s+\d+\s*шт\.?/i);
  if (setMatch) chips.push(setMatch[0]);
  return chips;
}

export function stockLabel(stock: number) {
  if (stock <= 0) return "Печатаем под заказ";
  if (stock === 1) return "Осталась 1 шт.";
  if (stock < 5) return `Осталось ${stock} шт.`;
  return "В наличии";
}
