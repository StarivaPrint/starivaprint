"use server";

import { logger } from "@starivaprint/config";
import { isUniqueViolation } from "@starivaprint/db";
import { productInput } from "@starivaprint/products";
import {
  addProductImage,
  deleteProduct,
  hasRunningSync,
  publishProductsWithImages,
  readCredentials,
  removeProductImage,
  saveCredentials,
  saveProduct,
} from "@starivaprint/products/store";
import { executeOzonSync, prepareOzonSync } from "@starivaprint/products/sync";
import { isStorageConfigured } from "@starivaprint/storage";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import sharp from "sharp";
import { getOwner } from "~/auth";

function rublesToCents(raw: FormDataEntryValue | null) {
  const amount = String(raw ?? "")
    .replace(",", ".")
    .trim();
  if (!amount) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) return Number.NaN;
  return Math.round(Number(amount) * 100);
}

export async function saveProductAction(
  _previous: string,
  form: FormData,
): Promise<string> {
  if (!(await getOwner())) return "Нет доступа к мастерской.";
  const id = String(form.get("id") ?? "") || null;
  const priceCents = rublesToCents(form.get("price"));
  const oldPriceRaw = String(form.get("oldPrice") ?? "").trim();
  const oldPriceCents = oldPriceRaw
    ? rublesToCents(form.get("oldPrice"))
    : null;
  if (
    priceCents === null ||
    Number.isNaN(priceCents) ||
    Number.isNaN(oldPriceCents)
  )
    return "Проверьте цены: рубли с копейками, например 1490 или 1490.50.";
  const parsed = productInput.safeParse({
    offerId: form.get("offerId"),
    name: form.get("name"),
    description: form.get("description") ?? "",
    priceCents,
    oldPriceCents: oldPriceCents ?? null,
    stock: Number(form.get("stock") ?? 0),
    categoryId: String(form.get("categoryId") ?? "") || null,
    published: form.get("published") === "on",
  });
  if (!parsed.success)
    return "Проверьте артикул, название, остаток и категорию.";
  if (
    parsed.data.oldPriceCents !== null &&
    parsed.data.oldPriceCents <= parsed.data.priceCents
  )
    return "Зачёркнутая цена должна быть больше цены продажи.";
  try {
    const row = await saveProduct(parsed.data, id, undefined, {
      publishedBase: form.get("publishedBase") === "true",
    });
    if (!row) return "Товар не найден. Обновите страницу.";
  } catch (error) {
    if (isUniqueViolation(error, "products_offer_id_unique"))
      return "Товар с таким артикулом уже есть.";
    logger.error("products.save_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return "Не удалось сохранить товар. Проверьте подключение к базе данных.";
  }
  revalidatePath("/");
  return "";
}

export async function publishReadyProductsAction(): Promise<string> {
  if (!(await getOwner())) return "Нет доступа к мастерской.";
  try {
    const count = await publishProductsWithImages();
    revalidatePath("/");
    return count
      ? `Опубликовано товаров: ${count}.`
      : "Нет неопубликованных товаров с фотографиями.";
  } catch {
    logger.error("products.bulk_publish_failed");
    return "Не удалось опубликовать товары.";
  }
}

export async function deleteProductAction(
  _previous: string,
  form: FormData,
): Promise<string> {
  if (!(await getOwner())) return "Нет доступа к мастерской.";
  const id = String(form.get("id") ?? "");
  if (!id) return "Не указан товар.";
  try {
    await deleteProduct(id);
  } catch {
    logger.error("products.delete_failed");
    return "Не удалось удалить товар.";
  }
  revalidatePath("/");
  return "";
}

export async function uploadImageAction(
  _previous: string,
  form: FormData,
): Promise<string> {
  if (!(await getOwner())) return "Нет доступа к мастерской.";
  if (!isStorageConfigured())
    return "Object storage не настроен — фотографии сохранять некуда.";
  const productId = String(form.get("productId") ?? "");
  const file = form.get("photo");
  if (!productId || !(file instanceof File) || !file.size)
    return "Выберите файл фотографии.";
  if (file.size > 8 * 1024 * 1024)
    return "Фотография должна быть не больше 8 МБ.";
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 25000000,
    });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format))
      return "Выберите JPEG, PNG или WebP.";
    const bytes = await image
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer();
    await addProductImage(productId, new Uint8Array(bytes), "image/webp");
  } catch {
    logger.error("products.image_upload_failed");
    return "Не удалось загрузить фотографию.";
  }
  revalidatePath("/");
  return "";
}

export async function deleteImageAction(
  _previous: string,
  form: FormData,
): Promise<string> {
  if (!(await getOwner())) return "Нет доступа к мастерской.";
  const imageId = String(form.get("imageId") ?? "");
  if (!imageId) return "Не указана фотография.";
  try {
    if (!(await removeProductImage(imageId))) return "Фотография не найдена.";
  } catch {
    logger.error("products.image_delete_failed");
    return "Не удалось удалить фотографию.";
  }
  revalidatePath("/");
  return "";
}

export async function saveCredentialsAction(
  _previous: string,
  form: FormData,
): Promise<string> {
  if (!(await getOwner())) return "Нет доступа к мастерской.";
  const clientId = String(form.get("clientId") ?? "").trim();
  const apiKey = String(form.get("apiKey") ?? "").trim();
  if (!/^\d{3,20}$/.test(clientId))
    return "Client-Id — числовой идентификатор из кабинета продавца.";
  const existing = await readCredentials();
  const key = apiKey || existing?.apiKey || "";
  if (key.length < 10)
    return "Введите Api-Key или оставьте поле пустым, чтобы сохранить текущий.";
  try {
    await saveCredentials(clientId, key);
  } catch {
    logger.error("products.credentials_save_failed");
    return "Не удалось сохранить ключи. Проверьте подключение к базе данных.";
  }
  revalidatePath("/");
  return "";
}

export async function startSyncAction(): Promise<string> {
  if (!(await getOwner())) return "Нет доступа к мастерской.";
  if (await hasRunningSync())
    return "Синхронизация уже выполняется — дождитесь завершения.";
  if (!(await readCredentials()))
    return "Сначала сохраните Client-Id и Api-Key.";
  if (!isStorageConfigured())
    return "Object storage не настроен — фотографии товаров сохранять некуда.";
  let runId: string;
  try {
    runId = await prepareOzonSync();
  } catch {
    logger.error("products.sync_prepare_failed");
    return "Не удалось запустить синхронизацию.";
  }
  after(async () => {
    await executeOzonSync(runId).catch((error) => {
      logger.error("products.sync_crashed", {
        error: error instanceof Error ? error.message : String(error),
      });
    });
  });
  revalidatePath("/");
  return "";
}
