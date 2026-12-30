import { z } from "zod";

/**
 * Shared types and validation for the Ozon-migrated product catalog.
 * Prices are integer kopecks everywhere inside the system.
 */

const translit: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

/** Cyrillic-aware URL slug: «Именная снежинка №5» → «imennaya-snezhinka-5». */
export function slugify(value: string) {
  const lowered = value.trim().toLowerCase();
  let out = "";
  for (const char of lowered) out += translit[char] ?? char;
  return out
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

/** What the admin editor sends for one product. Prices in kopecks. */
export const productInput = z.object({
  offerId: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(300),
  description: z.string().trim().max(20000).default(""),
  priceCents: z.number().int().min(1).max(1_000_000_000),
  oldPriceCents: z.number().int().min(0).max(1_000_000_000).nullable(),
  stock: z.number().int().min(0).max(1_000_000),
  categoryId: z.uuid().nullable(),
  published: z.boolean(),
});
export type ProductInput = z.infer<typeof productInput>;

export type ProductListItem = {
  id: string;
  offerId: string;
  slug: string;
  name: string;
  priceCents: number;
  oldPriceCents: number | null;
  stock: number;
  published: boolean;
  archived: boolean;
  categoryName: string | null;
  imageId: string | null;
  ozonProductId: number | null;
  ozonSyncedAt: Date | null;
};

export function rubles(cents: number) {
  return `${(cents / 100).toLocaleString("ru-RU", {
    maximumFractionDigits: 2,
  })} ₽`;
}

/** Ozon prices arrive as decimal strings in rubles — «1234.00» → 123400. */
export function rubleStringToCents(value: string | null | undefined) {
  if (!value) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * 100);
}
