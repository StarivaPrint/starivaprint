"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import { saveCredentialsAction, startSyncAction } from "./products-actions";

type Run = {
  id: string;
  status: string;
  stats: {
    total?: number;
    created?: number;
    updated?: number;
    archived?: number;
    images?: number;
    imageErrors?: number;
  } | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
};

function statsLine(run: Run) {
  const s = run.stats;
  if (!s) return null;
  return [
    `товаров в выгрузке: ${s.total ?? 0}`,
    `новых: ${s.created ?? 0}`,
    `обновлено: ${s.updated ?? 0}`,
    s.archived ? `в архив: ${s.archived}` : null,
    `фото загружено: ${s.images ?? 0}`,
    s.imageErrors ? `ошибок фото: ${s.imageErrors}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function when(iso: string) {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OzonPanel({
  clientId,
  hasApiKey,
  storageReady,
  runs,
}: {
  clientId: string;
  hasApiKey: boolean;
  storageReady: boolean;
  runs: Run[];
}) {
  const router = useRouter();
  const [credError, credAction, credPending] = useActionState(
    saveCredentialsAction,
    "",
  );
  const [syncMessage, setSyncMessage] = useState("");
  const [syncing, startTransition] = useTransition();
  const running = runs.some((run) => run.status === "running");

  // While a sync is running, refresh the log every few seconds.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [running, router]);

  function startSync() {
    setSyncMessage("");
    startTransition(async () => {
      const message = await startSyncAction();
      setSyncMessage(message);
      router.refresh();
    });
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 pb-16 md:px-8">
      <h1 className="font-semibold tracking-tight text-4xl">
        Синхронизация с Ozon
      </h1>
      <p className="max-w-3xl text-sm text-muted-foreground">
        Ключи создаются в кабинете продавца Ozon: Настройки → API ключи → тип
        «Чтение» (доступа к товарам достаточно). Синхронизация зеркалирует
        каталог: переносит названия, описания, цены, остатки и скачивает
        фотографии в наше хранилище. Новые товары появляются черновиками —
        опубликуйте их в разделе{" "}
        <a className="text-primary underline" href="/?section=products">
          «Товары»
        </a>
        .
      </p>

      <section className="max-w-2xl space-y-4 rounded-2xl border bg-card p-5">
        <h2 className="font-semibold text-lg">Ключи API</h2>
        <form action={credAction} className="space-y-4">
          <fieldset
            disabled={credPending}
            className="grid gap-4 text-sm sm:grid-cols-2 [&_input]:mt-1 [&_input]:h-11 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:bg-white [&_input]:p-2"
          >
            <label className="min-w-0">
              Client-Id
              <input
                required
                name="clientId"
                inputMode="numeric"
                defaultValue={clientId}
                placeholder="Например, 123456"
                autoComplete="off"
              />
            </label>
            <label className="min-w-0">
              Api-Key {hasApiKey && "(сохранён — пустое поле его не меняет)"}
              <input
                name="apiKey"
                type="password"
                autoComplete="new-password"
                placeholder={hasApiKey ? "••••••••" : "Вставьте ключ"}
              />
            </label>
          </fieldset>
          {credError ? (
            <p role="alert" className="text-sm text-red-700">
              {credError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={credPending}
            className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            {credPending ? "Сохраняем…" : "Сохранить ключи"}
          </button>
        </form>
      </section>

      <section className="max-w-2xl space-y-4 rounded-2xl border bg-card p-5">
        <h2 className="font-semibold text-lg">Запуск</h2>
        {!storageReady && (
          <p role="alert" className="text-sm text-red-700">
            Object storage не настроен: фотографиям товаров некуда сохраняться.
            Заполните ключи хранилища в окружении сервера.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={syncing || running || !hasApiKey || !storageReady}
            onClick={startSync}
            className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {running
              ? "Синхронизация идёт…"
              : syncing
                ? "Запускаем…"
                : "Синхронизировать каталог"}
          </button>
          {running && (
            <span className="text-sm text-muted-foreground">
              Страница обновляется сама каждые 5 секунд.
            </span>
          )}
        </div>
        {syncMessage && (
          <p role="alert" className="text-sm text-red-700">
            {syncMessage}
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold text-lg">Журнал синхронизаций</h2>
        {!runs.length && (
          <p className="text-sm text-muted-foreground">
            Синхронизаций ещё не было.
          </p>
        )}
        {runs.map((run) => (
          <article
            key={run.id}
            className="rounded-xl border bg-card p-4 text-sm"
          >
            <div className="flex flex-wrap items-center gap-3">
              {run.status === "running" ? (
                <span className="rounded-full bg-blue-100 px-3 py-1 text-xs text-blue-950">
                  выполняется
                </span>
              ) : run.status === "success" ? (
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs text-emerald-950">
                  завершена
                </span>
              ) : (
                <span className="rounded-full bg-red-100 px-3 py-1 text-xs text-red-950">
                  ошибка
                </span>
              )}
              <span className="text-muted-foreground">
                {when(run.createdAt)}
                {run.finishedAt &&
                  ` — ${Math.max(1, Math.round((new Date(run.finishedAt).getTime() - new Date(run.createdAt).getTime()) / 1000))} сек`}
              </span>
            </div>
            {run.error && (
              <p role="alert" className="mt-2 text-red-700">
                {run.error}
              </p>
            )}
            {statsLine(run) && (
              <p className="mt-2 text-muted-foreground">{statsLine(run)}</p>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}
