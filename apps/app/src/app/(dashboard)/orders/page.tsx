import { paths } from "@starivaprint/config";
import { Button, Card, CardContent } from "@starivaprint/ui";
import { PackageSearch, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { requireDashboardSession } from "~/auth/server";
import { SiteHeader } from "~/components/layout";
import { AttachOrderForm } from "~/components/shop/attach-order-form";
import { OrderCard } from "~/components/shop/order-card";
import { stripTrailingSlash } from "~/components/shop/order-utils";
import { env } from "~/env";
import { api } from "~/orpc/server";

type SearchParams = Promise<{
  attach?: string | string[];
  page?: string | string[];
}>;

export default function OrdersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <>
      <SiteHeader title="Мои заказы" />
      <Suspense fallback={<OrdersSkeleton />}>
        <OrdersContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function OrdersContent({ searchParams }: { searchParams: SearchParams }) {
  const [params] = await Promise.all([searchParams, requireDashboardSession()]);
  const pageNumber = typeof params.page === "string" ? Number(params.page) : 1;
  const page =
    Number.isSafeInteger(pageNumber) &&
    pageNumber >= 1 &&
    pageNumber <= 1_000_000_000
      ? pageNumber
      : 1;
  const data = await api.shop.overview({ page });
  const initialReference = Array.isArray(params.attach)
    ? params.attach[0]
    : params.attach;
  const storeUrl = stripTrailingSlash(env.NEXT_PUBLIC_STORE_URL);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Покупки мастерской
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Мои заказы
          </h1>
        </div>
        <Button
          variant="outline"
          nativeButton={false}
          render={
            <a href={`${storeUrl}/catalog`} target="_blank" rel="noreferrer" />
          }
        >
          <ShoppingBag aria-hidden="true" />
          Каталог изделий
        </Button>
      </div>

      <AttachOrderForm initialReference={initialReference} />

      {page > data.totalPages ? (
        <Button
          nativeButton={false}
          render={<Link href={paths.dashboard.orders} />}
        >
          К началу истории
        </Button>
      ) : data.orders.length === 0 ? (
        initialReference ? (
          <Card className="border-dashed py-8 text-center">
            <CardContent className="mx-auto grid max-w-md justify-items-center gap-3">
              <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
                <PackageSearch size={24} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-semibold">Проверяем ссылку</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Если заказ не появился через несколько секунд, проверьте, что
                  ссылка на отслеживание полная, или вставьте её в форму
                  вручную.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-dashed py-10 text-center">
            <CardContent className="mx-auto grid max-w-md justify-items-center gap-4">
              <span className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
                <PackageSearch size={26} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-semibold">
                  Здесь появятся ваши изделия
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  После оформления заказа откройте ссылку «Сохранить в личном
                  кабинете» или вставьте ссылку на отслеживание в форму выше.
                  Тогда статус печати, оплата и состав заказа всегда будут под
                  рукой.
                </p>
              </div>
              <Button
                nativeButton={false}
                render={<a href={storeUrl} target="_blank" rel="noreferrer" />}
              >
                Собрать изделие
              </Button>
            </CardContent>
          </Card>
        )
      ) : (
        <section className="grid gap-4" aria-label="История заказов">
          {data.orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </section>
      )}

      {data.totalPages > 1 && page <= data.totalPages && (
        <nav
          aria-label="Страницы истории заказов"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          {page > 1 && (
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <Link
                  href={{
                    pathname: paths.dashboard.orders,
                    query: { page: page - 1 },
                  }}
                />
              }
            >
              Новее
            </Button>
          )}
          <span className="text-sm text-muted-foreground">
            Страница {page} из {data.totalPages}
          </span>
          {page < data.totalPages && (
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <Link
                  href={{
                    pathname: paths.dashboard.orders,
                    query: { page: page + 1 },
                  }}
                />
              }
            >
              Старее
            </Button>
          )}
        </nav>
      )}
    </main>
  );
}

function OrdersSkeleton() {
  return (
    <main className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-8 lg:px-8">
      <div className="h-10 w-56 animate-pulse rounded-xl bg-muted" />
      <div className="h-28 animate-pulse rounded-2xl bg-muted" />
      <div className="h-44 animate-pulse rounded-xl bg-muted" />
      <div className="h-44 animate-pulse rounded-xl bg-muted" />
    </main>
  );
}
