import { ORPCError } from "@orpc/server";
import { paths } from "@starivaprint/config";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Separator,
} from "@starivaprint/ui";
import {
  ArrowLeft,
  ArrowUpRight,
  CircleCheck,
  Clock3,
  CreditCard,
  ImageOff,
  MapPin,
  PackageOpen,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { getSession } from "~/auth/server";
import { SiteHeader } from "~/components/layout";
import { OrderProgress } from "~/components/shop/order-progress";
import {
  type AccountOrder,
  formatDate,
  money,
  paymentLabel,
  stripTrailingSlash,
} from "~/components/shop/order-utils";
import { env } from "~/env";
import { api } from "~/orpc/server";

export const metadata: Metadata = {
  title: "Заказ",
  robots: { index: false },
};

type Params = Promise<{ id: string }>;

export default function OrderPage({ params }: { params: Params }) {
  return (
    <>
      <SiteHeader title="Заказ" />
      <Suspense fallback={<OrderSkeleton />}>
        <OrderContent params={params} />
      </Suspense>
    </>
  );
}

async function OrderContent({ params }: { params: Params }) {
  const [{ id }, session] = await Promise.all([params, getSession()]);
  if (!session?.user) redirect(paths.auth.login);
  if (!z.uuid().safeParse(id).success) notFound();

  let order: Awaited<ReturnType<typeof api.shop.byId>>;
  try {
    order = await api.shop.byId({ id });
  } catch (error) {
    if (error instanceof ORPCError && error.code === "NOT_FOUND") notFound();
    throw error;
  }

  const storeUrl = stripTrailingSlash(env.NEXT_PUBLIC_STORE_URL);
  const trackUrl = `${storeUrl}/track/${order.id}`;
  const payment = paymentLabel(order.payment);
  const cancelled = order.stage === "Отменена";

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 lg:px-8">
      <Button
        variant="ghost"
        nativeButton={false}
        render={<Link href={paths.dashboard.orders} />}
        className="w-fit"
      >
        <ArrowLeft aria-hidden="true" />
        Все заказы
      </Button>

      <section className="relative overflow-hidden rounded-[2rem] bg-primary text-primary-foreground">
        <div
          aria-hidden="true"
          className="absolute -right-20 -top-24 size-64 rounded-full bg-chart-2/25 blur-3xl"
        />
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-primary-foreground/70">
              <span>Заказ № {order.id.slice(0, 8)}</span>
              <span aria-hidden="true">·</span>
              <span>от {formatDate(order.created)}</span>
            </div>
            <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              {cancelled
                ? "Заказ отменён"
                : order.stage === "Выдана"
                  ? "Заказ у вас — спасибо!"
                  : order.stage === "Готова"
                    ? "Заказ готов и ждёт выдачи"
                    : "Мастерская работает над заказом"}
            </h1>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Badge className="bg-primary-foreground text-primary">
                {order.stage}
              </Badge>
              {payment && (
                <Badge
                  variant="outline"
                  className="border-primary-foreground/25 text-primary-foreground"
                >
                  {order.paymentTest ? "Тестовый платёж" : payment}
                </Badge>
              )}
              {order.due && !cancelled && order.stage !== "Выдана" && (
                <Badge
                  variant="outline"
                  className="border-primary-foreground/25 text-primary-foreground"
                >
                  <Clock3 aria-hidden="true" />
                  до {formatDate(order.due, "UTC")}
                </Badge>
              )}
            </div>
          </div>
          <div className="grid gap-3 sm:min-w-56">
            {order.total !== undefined && (
              <div>
                <p className="text-sm text-primary-foreground/65">Итого</p>
                <p className="mt-1 text-3xl font-semibold">
                  {money(order.total)}
                </p>
              </div>
            )}
            {order.paymentUrl && (
              <Button
                variant="secondary"
                nativeButton={false}
                render={
                  <a href={order.paymentUrl} target="_blank" rel="noreferrer" />
                }
                className="border-none"
              >
                <CreditCard aria-hidden="true" />
                Оплатить заказ
              </Button>
            )}
          </div>
        </div>
      </section>

      <Card>
        <CardContent className="pt-0">
          <OrderProgress stage={order.stage} />
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="grid gap-4">
          <div>
            <h2 className="text-xl font-semibold">Состав заказа</h2>
            <p className="text-sm text-muted-foreground">
              Макеты, материалы и количество изделий.
            </p>
          </div>
          {order.items.length === 0 ? (
            <Card>
              <CardContent className="py-7 text-sm leading-6 text-muted-foreground">
                Это индивидуальная заявка без каталожных позиций. Детали
                уточняются мастером в переписке.
              </CardContent>
            </Card>
          ) : (
            order.items.map((item, index) => {
              const image = itemImage(storeUrl, order.id, index, item);
              return (
                <Card
                  key={`${item.title}-${index}`}
                  className="overflow-hidden"
                >
                  <CardContent className="grid gap-4 pt-0 sm:grid-cols-[112px_1fr_auto]">
                    {image ? (
                      <img
                        src={image.src}
                        alt={`${image.kind === "preview" ? "Макет" : "Фото"} — ${item.title}`}
                        width={112}
                        height={112}
                        className="size-28 rounded-2xl border object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="grid size-28 place-items-center rounded-2xl border bg-muted text-muted-foreground">
                        <ImageOff size={24} aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-semibold">{item.title}</h3>
                      {item.details && (
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">
                          {item.details}
                        </p>
                      )}
                      {item.productSlug && (
                        <a
                          href={`${storeUrl}/catalog/${item.productSlug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                        >
                          Открыть товар в магазине
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <div className="text-sm sm:text-right">
                      <p className="text-muted-foreground">
                        {item.qty.toLocaleString("ru-RU")} шт.
                      </p>
                      <p className="mt-1 font-semibold">
                        {money(item.subtotal)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </section>

        <aside className="grid gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Доставка и контакты</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm">
              {order.delivery && (
                <div className="flex gap-3">
                  <PackageOpen
                    className="mt-0.5 text-muted-foreground"
                    size={17}
                  />
                  <div>
                    <p className="font-medium">Способ доставки</p>
                    <p className="mt-1 text-muted-foreground">
                      {order.delivery}
                    </p>
                  </div>
                </div>
              )}
              {order.pickupPoint && (
                <div className="flex gap-3">
                  <MapPin className="mt-0.5 text-muted-foreground" size={17} />
                  <div>
                    <p className="font-medium">Пункт выдачи</p>
                    <p className="mt-1 leading-6 text-muted-foreground">
                      {order.pickupPoint}
                    </p>
                  </div>
                </div>
              )}
              <div className="flex gap-3">
                <UserRound className="mt-0.5 text-muted-foreground" size={17} />
                <div>
                  <p className="font-medium">Получатель</p>
                  <p className="mt-1 text-muted-foreground">
                    {order.name} · {order.contact}
                  </p>
                </div>
              </div>
              {order.note && (
                <>
                  <Separator />
                  <div>
                    <p className="font-medium">Комментарий к заказу</p>
                    <p className="mt-1 whitespace-pre-line leading-6 text-muted-foreground">
                      {order.note}
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {order.business && (
            <Card>
              <CardHeader>
                <CardTitle>Запрос расчёта</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm text-muted-foreground">
                <p>{order.business.company}</p>
                <p>{order.business.quantity.toLocaleString("ru-RU")} шт.</p>
                {order.business.requestedDate && (
                  <p>
                    Желаемая дата:{" "}
                    {formatDate(order.business.requestedDate, "UTC")}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Полезные действия</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <Button
                variant="outline"
                nativeButton={false}
                render={<a href={trackUrl} target="_blank" rel="noreferrer" />}
              >
                Публичная страница отслеживания
                <ArrowUpRight aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                nativeButton={false}
                render={<a href={storeUrl} target="_blank" rel="noreferrer" />}
              >
                Собрать ещё одно изделие
              </Button>
              <p className="mt-2 flex gap-2 text-sm leading-6 text-muted-foreground">
                <CircleCheck
                  className="mt-0.5 shrink-0 text-chart-2"
                  size={16}
                />
                Статус обновляется автоматически, страницу можно не держать
                открытой.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </main>
  );
}

function itemImage(
  storeUrl: string,
  orderId: string,
  index: number,
  item: AccountOrder["items"][number],
) {
  if (item.preview) {
    return {
      src: `${storeUrl}/api/orders/${orderId}/preview/${index}`,
      kind: "preview" as const,
    };
  }
  if (item.productImageId) {
    return {
      src: `${storeUrl}/api/product-image/${item.productImageId}`,
      kind: "product" as const,
    };
  }
}

function OrderSkeleton() {
  return (
    <main className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-8 lg:px-8">
      <div className="h-9 w-32 animate-pulse rounded-lg bg-muted" />
      <div className="h-56 animate-pulse rounded-[2rem] bg-muted" />
      <div className="h-28 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="h-96 animate-pulse rounded-xl bg-muted" />
        <div className="h-96 animate-pulse rounded-xl bg-muted" />
      </div>
    </main>
  );
}
