"use client";

import type { ProductListItem } from "@starivaprint/products";
import { rubles } from "@starivaprint/products";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import {
  deleteImageAction,
  deleteProductAction,
  publishReadyProductsAction,
  saveProductAction,
  uploadImageAction,
} from "./products-actions";

type Row = Omit<ProductListItem, "ozonSyncedAt"> & {
  ozonSyncedAt: string | null;
};
type Category = { id: string; name: string };
type Expanded = {
  id: string;
  offerId: string;
  name: string;
  description: string;
  priceCents: number;
  oldPriceCents: number | null;
  stock: number;
  categoryId: string | null;
  published: boolean;
  archived: boolean;
  ozonProductId: number | null;
  slug: string;
  images: { id: string; position: number }[];
};

const inputClass =
  "[&_input]:mt-1 [&_input]:h-11 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:bg-white [&_input]:p-2 [&_select]:mt-1 [&_select]:h-11 [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:bg-white [&_select]:p-2 [&_textarea]:mt-1 [&_textarea]:w-full [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:bg-white [&_textarea]:p-2";

function priceInput(cents: number | null) {
  if (cents === null) return "";
  return (cents / 100).toFixed(2).replace(/\.00$/, "");
}

function ProductForm({
  categories,
  entry,
}: {
  categories: Category[];
  entry?: Expanded;
}) {
  const [saved, setSaved] = useState(false);
  const [published, setPublished] = useState(entry?.published ?? false);
  useEffect(() => {
    setPublished(entry?.published ?? false);
  }, [entry?.published]);
  const [error, action, pending] = useActionState(
    async (previous: string, form: FormData) => {
      const result = await saveProductAction(previous, form);
      setSaved(!result);
      if (!result && !form.get("id")) setPublished(false);
      return result;
    },
    "",
  );
  return (
    <form action={action} className="space-y-4" onInput={() => setSaved(false)}>
      <input type="hidden" name="id" value={entry?.id ?? ""} />
      <fieldset
        disabled={pending}
        className={`grid gap-4 text-sm sm:grid-cols-2 ${inputClass}`}
      >
        <label className="min-w-0">
          Артикул
          <input
            required
            maxLength={100}
            name="offerId"
            defaultValue={entry?.offerId ?? ""}
            placeholder="Например, BRK-001"
          />
        </label>
        <label className="min-w-0">
          Категория
          <select name="categoryId" defaultValue={entry?.categoryId ?? ""}>
            <option value="">Без категории</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 sm:col-span-2">
          Название
          <input
            required
            maxLength={300}
            name="name"
            defaultValue={entry?.name ?? ""}
          />
        </label>
        <label className="min-w-0 sm:col-span-2">
          Описание
          <textarea
            name="description"
            rows={5}
            maxLength={20000}
            defaultValue={entry?.description ?? ""}
          />
        </label>
        <label className="min-w-0">
          Цена, ₽
          <input
            required
            name="price"
            inputMode="decimal"
            defaultValue={entry ? priceInput(entry.priceCents) : ""}
            placeholder="1490"
          />
        </label>
        <label className="min-w-0">
          Зачёркнутая цена, ₽
          <input
            name="oldPrice"
            inputMode="decimal"
            defaultValue={entry ? priceInput(entry.oldPriceCents) : ""}
            placeholder="Необязательно"
          />
        </label>
        <label className="min-w-0">
          Остаток, шт.
          <input
            required
            name="stock"
            type="number"
            min={0}
            max={1000000}
            defaultValue={entry?.stock ?? 0}
          />
        </label>
        <label className="flex items-end gap-2 pb-2">
          <input
            type="checkbox"
            name="published"
            checked={published}
            onChange={(event) => setPublished(event.target.checked)}
            className="size-5"
          />
          Показывать на витрине
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {saved && !error && (
        <p role="status" className="text-sm text-emerald-700">
          Сохранено.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          {pending ? "Сохраняем…" : "Сохранить"}
        </button>
        {entry?.published && (
          <span className="text-sm text-muted-foreground">
            Страница на витрине: /catalog/{entry.slug}
          </span>
        )}
      </div>
    </form>
  );
}

function Images({ entry }: { entry: Expanded }) {
  const [uploadError, uploadAction, uploading] = useActionState(
    uploadImageAction,
    "",
  );
  const [deleteError, deleteAction, deleting] = useActionState(
    deleteImageAction,
    "",
  );
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">Фотографии · первая становится обложкой</h3>
      <div className="flex flex-wrap gap-3">
        {entry.images.map((image, index) => (
          <figure key={image.id} className="w-28 space-y-1 text-center">
            <img
              src={`/api/product-image/${image.id}`}
              alt=""
              className="aspect-square w-28 rounded-lg border object-cover"
            />
            <figcaption className="text-xs text-muted-foreground">
              {index === 0 ? "Обложка" : `#${index + 1}`}
            </figcaption>
            <form action={deleteAction}>
              <input type="hidden" name="imageId" value={image.id} />
              <button
                type="submit"
                disabled={deleting}
                className="text-xs text-red-700 underline"
              >
                Удалить
              </button>
            </form>
          </figure>
        ))}
        {!entry.images.length && (
          <p className="text-sm text-muted-foreground">
            Пока нет фотографий — они подтянутся при синхронизации с Ozon или
            загрузите вручную.
          </p>
        )}
      </div>
      <form action={uploadAction} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="productId" value={entry.id} />
        <input
          type="file"
          name="photo"
          accept="image/jpeg,image/png,image/webp"
          required
          className="text-sm"
        />
        <button
          type="submit"
          disabled={uploading}
          className="rounded-full border px-4 py-2 text-sm font-semibold"
        >
          {uploading ? "Загружаем…" : "Загрузить"}
        </button>
      </form>
      {(uploadError || deleteError) && (
        <p role="alert" className="text-sm text-red-700">
          {uploadError || deleteError}
        </p>
      )}
    </div>
  );
}

function RemoveButton({ id }: { id: string }) {
  const [error, action, pending] = useActionState(deleteProductAction, "");
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!confirm("Удалить товар вместе с фотографиями?"))
          event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="text-sm text-red-700 underline"
      >
        {pending ? "Удаляем…" : "Удалить товар"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}

export function ProductsEditor({
  products,
  categories,
  expanded,
}: {
  products: Row[];
  categories: Category[];
  expanded: Expanded | null;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [publishMessage, setPublishMessage] = useState("");
  const [publishing, setPublishing] = useState(false);
  const query = search.trim().toLowerCase();
  const visible = query
    ? products.filter((row) =>
        `${row.name} ${row.offerId} ${row.categoryName ?? ""}`
          .toLowerCase()
          .includes(query),
      )
    : products;
  const published = products.filter((row) => row.published).length;
  const archived = products.filter((row) => row.archived).length;
  const readyDrafts = products.filter(
    (row) => !row.published && !row.archived && row.imageId,
  ).length;

  function publishReady() {
    if (publishing) return;
    setPublishMessage("");
    setPublishing(true);
    void (async () => {
      try {
        setPublishMessage(await publishReadyProductsAction());
        router.refresh();
      } catch {
        setPublishMessage("Не удалось опубликовать товары.");
      } finally {
        setPublishing(false);
      }
    })();
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 pb-16 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="font-semibold tracking-tight text-4xl">Товары</h1>
        <p className="text-sm text-muted-foreground">
          Всего: {products.length} · На витрине: {published}
          {archived ? ` · В архиве: ${archived}` : ""}
        </p>
      </div>
      <p className="max-w-3xl text-sm text-muted-foreground">
        Каталог магазина: переносится из Ozon в разделе{" "}
        <a className="text-primary underline" href="/?section=ozon">
          «Ozon»
        </a>
        , здесь его можно править вручную. Синхронизация обновляет название,
        описание, цены, остатки и фотографии, но не трогает признак публикации,
        выбранную категорию и вручную загруженные фото.
      </p>

      <details className="rounded-2xl border bg-muted" open={!products.length}>
        <summary className="p-5 font-semibold text-primary">
          Новый товар вручную
        </summary>
        <div className="px-5 pb-5">
          <ProductForm categories={categories} />
        </div>
      </details>

      {expanded && (
        <section className="space-y-6 rounded-2xl border-2 border-primary/40 bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">
              {expanded.name}
              {expanded.archived && (
                <span className="ml-2 rounded-full bg-amber-100 px-3 py-1 text-xs text-amber-950">
                  Нет в выгрузке Ozon
                </span>
              )}
            </h2>
            <a
              className="text-sm text-primary underline"
              href="/?section=products"
            >
              Свернуть
            </a>
          </div>
          <ProductForm
            key={expanded.id}
            categories={categories}
            entry={expanded}
          />
          <Images key={`img-${expanded.id}`} entry={expanded} />
          <RemoveButton id={expanded.id} />
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Поиск по названию, артикулу, категории"
          className="h-11 min-w-64 flex-1 rounded-lg border bg-white p-2 text-sm"
        />
        <button
          type="button"
          disabled={publishing || !readyDrafts}
          onClick={publishReady}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {publishing
            ? "Публикуем…"
            : `Опубликовать товары с фото (${readyDrafts})`}
        </button>
      </div>
      {publishMessage && (
        <p role="status" className="text-sm text-emerald-700">
          {publishMessage}
        </p>
      )}

      <div className="space-y-2">
        {visible.map((row) => (
          <a
            key={row.id}
            href={`/?section=products&product=${row.id}`}
            className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3 hover:border-primary"
          >
            {row.imageId ? (
              <img
                src={`/api/product-image/${row.imageId}`}
                alt=""
                className="size-14 rounded-lg border object-cover"
              />
            ) : (
              <span className="grid size-14 place-items-center rounded-lg border bg-muted text-xs text-muted-foreground">
                нет фото
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{row.name}</span>
              <span className="block text-sm text-muted-foreground">
                {row.offerId}
                {row.categoryName ? ` · ${row.categoryName}` : ""}
                {row.ozonProductId ? " · Ozon" : " · вручную"}
              </span>
            </span>
            <span className="text-sm tabular-nums">
              {rubles(row.priceCents)}
            </span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {row.stock} шт.
            </span>
            {row.archived ? (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs text-amber-950">
                архив
              </span>
            ) : row.published ? (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs text-emerald-950">
                на витрине
              </span>
            ) : (
              <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                черновик
              </span>
            )}
          </a>
        ))}
        {!visible.length && (
          <p className="rounded-xl bg-muted p-4 text-sm">
            {products.length
              ? "Ничего не нашлось — измените запрос."
              : "Товаров пока нет. Запустите синхронизацию в разделе «Ozon» или создайте товар вручную."}
          </p>
        )}
      </div>
    </main>
  );
}
