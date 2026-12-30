import { logger } from "@starivaprint/config";
import {
  listCategories,
  listProducts,
  readProduct,
} from "@starivaprint/products/store";
import { ProductsEditor } from "./products-editor";

export async function Products({ productKey }: { productKey?: string }) {
  const [products, categories] = await Promise.all([
    listProducts().catch((error) => {
      logger.error("products.list_failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }),
    listCategories().catch(() => []),
  ]);
  if (!products)
    return (
      <main className="mx-auto max-w-6xl px-4 pb-16 md:px-8">
        <p role="alert" className="rounded-xl bg-muted p-4">
          Не удалось прочитать товары. Проверьте подключение к базе данных и
          примените миграции.
        </p>
      </main>
    );
  const expanded = productKey
    ? await readProduct(productKey).catch(() => null)
    : null;
  return (
    <ProductsEditor
      products={products.map((row) => ({
        ...row,
        ozonSyncedAt: row.ozonSyncedAt?.toISOString() ?? null,
      }))}
      categories={categories.map((category) => ({
        id: category.id,
        name: category.name,
      }))}
      expanded={
        expanded
          ? {
              id: expanded.id,
              offerId: expanded.offerId,
              name: expanded.name,
              description: expanded.description,
              priceCents: expanded.priceCents,
              oldPriceCents: expanded.oldPriceCents,
              stock: expanded.stock,
              categoryId: expanded.categoryId,
              published: expanded.published,
              archived: expanded.archived,
              ozonProductId: expanded.ozonProductId,
              slug: expanded.slug,
              images: expanded.images.map((image) => ({
                id: image.id,
                position: image.position,
              })),
            }
          : null
      }
    />
  );
}
