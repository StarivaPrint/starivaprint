import { z } from "zod";

/**
 * Ozon Seller API client — read-only surface needed for catalog migration:
 * product list, details, prices, stocks, descriptions and the category tree.
 *
 * Auth: `Client-Id` + `Api-Key` headers, generated in the seller cabinet
 * (Настройки → API ключи, role «Чтение» is enough).
 *
 * Every response is parsed defensively: Ozon adds fields often, and a
 * missing optional piece must not fail the whole sync.
 */

const BASE_URL = "https://api-seller.ozon.ru";

export class OzonApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "OzonApiError";
  }
}

const infoItem = z.looseObject({
  id: z.number(),
  offer_id: z.string().default(""),
  name: z.string().default(""),
  description_category_id: z.number().nullish(),
  type_id: z.number().nullish(),
  images: z.array(z.string()).catch([]),
  primary_image: z
    .union([z.string(), z.array(z.string())])
    .nullish()
    .catch(null),
  price: z.string().nullish(),
  old_price: z.string().nullish(),
  marketing_seller_price: z.string().nullish(),
  is_archived: z.boolean().catch(false),
  stocks: z
    .looseObject({
      has_stock: z.boolean().optional(),
      stocks: z
        .array(z.looseObject({ present: z.number().catch(0) }))
        .catch([]),
    })
    .nullish(),
});
export type OzonInfoItem = z.infer<typeof infoItem>;

const priceItem = z.looseObject({
  product_id: z.number().optional(),
  offer_id: z.string().optional(),
  price: z
    .looseObject({
      price: z.string().nullish(),
      old_price: z.string().nullish(),
      marketing_seller_price: z.string().nullish(),
    })
    .nullish(),
});

const stockItem = z.looseObject({
  product_id: z.number().optional(),
  offer_id: z.string().optional(),
  stocks: z.array(z.looseObject({ present: z.number().catch(0) })).catch([]),
});

export type OzonTreeNode = {
  description_category_id?: number | null;
  category_name?: string | null;
  title?: string | null;
  children?: OzonTreeNode[];
};

const treeNode: z.ZodType<OzonTreeNode> = z.lazy(() =>
  z.looseObject({
    description_category_id: z.number().nullish(),
    category_name: z.string().nullish(),
    title: z.string().nullish(),
    children: z.array(treeNode).catch([]),
  }),
);

export class OzonSeller {
  constructor(
    private readonly clientId: string,
    private readonly apiKey: string,
  ) {}

  private async post(path: string, body: unknown): Promise<unknown> {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Client-Id": this.clientId,
        "Api-Key": this.apiKey,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new OzonApiError(
        `Ozon ${path}: HTTP ${response.status} ${text.slice(0, 200)}`,
        response.status,
      );
    }
    return response.json();
  }

  /** Every product id in the seller account, paginating `last_id`. */
  async listProductIds(): Promise<number[]> {
    const ids: number[] = [];
    let lastId = "";
    for (;;) {
      const page = z
        .looseObject({
          result: z.looseObject({
            items: z.array(z.looseObject({ product_id: z.number() })),
            last_id: z.string().catch(""),
            total: z.number().catch(0),
          }),
        })
        .parse(
          await this.post("/v3/product/list", {
            filter: {},
            limit: 1000,
            last_id: lastId,
          }),
        ).result;
      ids.push(...page.items.map((item) => item.product_id));
      if (!page.items.length || page.items.length < 1000 || !page.last_id)
        return ids;
      lastId = page.last_id;
    }
  }

  /** Details for up to 1000 ids per call — images, names, categories. */
  async productInfoList(ids: number[]): Promise<OzonInfoItem[]> {
    const parsed = z
      .looseObject({ items: z.array(infoItem) })
      .parse(await this.post("/v3/product/info/list", { product_id: ids }));
    return parsed.items;
  }

  /**
   * Actual selling prices (v5). Falls back to partial results —
   * callers then use the ceiling price from `productInfoList`.
   */
  async productPrices(
    ids: number[],
  ): Promise<Map<number, z.infer<typeof priceItem>>> {
    const result = new Map<number, z.infer<typeof priceItem>>();
    for (let offset = 0; offset < ids.length; offset += 100) {
      const batch = ids.slice(offset, offset + 100).map(String);
      try {
        const parsed = z
          .looseObject({ items: z.array(priceItem).catch([]) })
          .parse(
            await this.post("/v5/product/info/prices", {
              filter: { product_id: batch, visibility: "ALL" },
              limit: 100,
            }),
          );
        for (const item of parsed.items)
          if (item.product_id) result.set(item.product_id, item);
      } catch {
        return result;
      }
    }
    return result;
  }

  /** Warehouse stocks; partial results — info/list stocks are the backup. */
  async productStocks(ids: number[]): Promise<Map<number, number>> {
    const result = new Map<number, number>();
    for (let offset = 0; offset < ids.length; offset += 100) {
      const batch = ids.slice(offset, offset + 100).map(String);
      try {
        const parsed = z
          .looseObject({ items: z.array(stockItem).catch([]) })
          .parse(
            await this.post("/v4/product/info/stocks", {
              filter: { product_id: batch, visibility: "ALL" },
              limit: 100,
            }),
          );
        for (const item of parsed.items)
          if (item.product_id)
            result.set(
              item.product_id,
              item.stocks.reduce((sum, stock) => sum + stock.present, 0),
            );
      } catch {
        return result;
      }
    }
    return result;
  }

  /** HTML description; null when the product has none or the call fails. */
  async productDescription(productId: number): Promise<string | null> {
    try {
      const parsed = z
        .looseObject({
          result: z.looseObject({ description: z.string().catch("") }),
        })
        .parse(
          await this.post("/v1/product/info/description", {
            product_id: productId,
          }),
        );
      return parsed.result.description || null;
    } catch {
      return null;
    }
  }

  /** description_category_id → human name, best effort across the tree. */
  async categoryNames(): Promise<Map<number, string>> {
    const names = new Map<number, string>();
    try {
      const parsed = z
        .looseObject({ result: z.array(treeNode) })
        .parse(
          await this.post("/v1/description-category/tree", { language: "RU" }),
        );
      const walk = (nodes: OzonTreeNode[], prefix: string[]) => {
        for (const node of nodes) {
          const name = node.category_name ?? node.title ?? "";
          if (node.description_category_id && name)
            names.set(
              node.description_category_id,
              [...prefix, name].join(" / "),
            );
          walk(node.children ?? [], name ? [...prefix, name] : prefix);
        }
      };
      walk(parsed.result, []);
    } catch {
      // Category names are cosmetic — sync continues with bare ids.
    }
    return names;
  }
}

/** Tiny promise pool for the per-product description/image fan-out. */
export async function pooled<T, R>(
  items: T[],
  size: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      const item = items[index];
      if (item !== undefined) results[index] = await worker(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, run));
  return results;
}
