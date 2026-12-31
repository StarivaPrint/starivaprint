import { paths } from "@starivaprint/config";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@starivaprint/ui";
import {
  ArrowRight,
  Building2,
  CircleCheck,
  Clock3,
  PackageCheck,
  PackageSearch,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "~/auth/server";
import { SiteHeader } from "~/components/layout";
import { AttachOrderForm } from "~/components/shop/attach-order-form";
import { OrderCard } from "~/components/shop/order-card";
import {
  formatDate,
  moneyCents,
  orderTitle,
  pluralRu,
  stageProgress,
  stripTrailingSlash,
} from "~/components/shop/order-utils";
import { env } from "~/env";
import { api } from "~/orpc/server";

const activeStages = new Set(["Новая", "В работе", "Готова"]);

export default function Page() {
  return (
    <>
      <SiteHeader title="Личный кабинет" />
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  const session = await getSession();
  if (!session?.user) redirect(paths.auth.login);
  const [shop, b2b] = await Promise.all([
    api.shop.overview(),
    api.b2b.overview(),
  ]);

  const firstName = session.user.name.split(" ")[0] ?? session.user.name;
  const activeOrders = shop.orders.filter((order) =>
    activeStages.has(order.stage),
  );
  const featured = activeOrders[0] ?? shop.orders[0];
  const storeUrl = stripTrailingSlash(env.NEXT_PUBLIC_STORE_URL);
  const recentOrders = shop.orders.slice(0, 3);
  const activeB2B = b2b.requests.filter((request) =>
    ["new", "quoted", "approved", "production"].includes(request.status),
  ).length;
  const b2bStats = b2b.company
    ? `${b2b.company.name}: ${activeB2B.toLocaleString("ru-RU")} ${pluralRu(
        activeB2B,
        "активная заявка",
        "активные заявки",
        "активных заявок",
      )}, всего ${b2b.requests.length.toLocaleString("ru-RU")} ${pluralRu(
        b2b.requests.length,
        "заявка",
        "заявки",
        "заявок",
      )}.`
    : "";
  const collectionTarget =
    shop.stats.total < 1 ? 1 : shop.stats.total < 3 ? 3 : 5;
  const collectionPercent = Math.min(
    100,
    Math.round((shop.stats.total / collectionTarget) * 100),
  );

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-8 px-4 py-8 lg:px-9">
      <section className="relative overflow-hidden rounded-[2rem] bg-primary text-primary-foreground shadow-sm">
        <div
          aria-hidden="true"
          className="absolute -top-24 right-10 size-72 rounded-full bg-chart-2/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-28 left-1/3 size-64 rounded-full bg-chart-1/20 blur-3xl"
        />
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)] lg:p-10">
          <div className="flex flex-col justify-between gap-8">
            <div>
              <Badge className="border-primary-foreground/20 bg-primary-foreground/10 text-primary-foreground">
                <Sparkles aria-hidden="true" />
                Кабинет покупателя
              </Badge>
              <h1 className="mt-5 max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                {firstName}, ваши изделия — под контролем
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-primary-foreground/75">
                Следите за печатью, оплатой и доставкой Ozon, храните состав
                заказов и возвращайтесь к понравившимся изделиям в один клик.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="secondary"
                nativeButton={false}
                render={<Link href={paths.dashboard.orders} />}
                className="border-none"
              >
                Мои заказы
                <ArrowRight aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                nativeButton={false}
                render={<a href={storeUrl} target="_blank" rel="noreferrer" />}
                className="border-primary-foreground/25 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <ShoppingBag aria-hidden="true" />
                Новое изделие
              </Button>
            </div>
          </div>

          <div className="rounded-3xl border border-primary-foreground/15 bg-primary-foreground/10 p-5 shadow-inner backdrop-blur">
            {featured ? (
              <div className="grid gap-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-primary-foreground/65">
                      {activeStages.has(featured.stage)
                        ? "Сейчас в работе"
                        : "Последний заказ"}
                    </p>
                    <h2 className="mt-2 text-xl font-semibold">
                      {orderTitle(featured)}
                    </h2>
                  </div>
                  <Badge className="bg-primary-foreground text-primary">
                    {featured.stage}
                  </Badge>
                </div>
                <div>
                  <div className="h-2 overflow-hidden rounded-full bg-primary-foreground/15">
                    <div
                      className="h-full rounded-full bg-primary-foreground transition-all"
                      style={{ width: `${stageProgress(featured.stage)}%` }}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-primary-foreground/70">
                    <span>№ {featured.id.slice(0, 8)}</span>
                    {featured.due && (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 size={14} aria-hidden="true" />
                        до {formatDate(featured.due, "UTC")}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  nativeButton={false}
                  render={<Link href={`/orders/${featured.id}`} />}
                  className="w-fit border-none"
                >
                  Открыть заказ
                </Button>
              </div>
            ) : (
              <div className="grid h-full content-center gap-4">
                <span className="grid size-12 place-items-center rounded-full bg-primary-foreground/15">
                  <PackageSearch aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-xl font-semibold">Первый заказ рядом</h2>
                  <p className="mt-2 text-sm leading-6 text-primary-foreground/70">
                    Привяжите уже оформленный заказ по ссылке на отслеживание —
                    он появится здесь с живым статусом.
                  </p>
                </div>
                <AttachOrderForm compact />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <StatCard
          icon={<Clock3 aria-hidden="true" />}
          label="Активные заказы"
          value={String(shop.stats.active)}
          detail="приняты, печатаются или готовы"
          tone="bg-chart-2/15 text-chart-2"
        />
        <StatCard
          icon={<PackageCheck aria-hidden="true" />}
          label="Завершено заказов"
          value={String(shop.stats.completed)}
          detail="изделия уже у своих владельцев"
          tone="bg-chart-1/15 text-chart-1"
        />
        <StatCard
          icon={<CircleCheck aria-hidden="true" />}
          label="Сумма покупок"
          value={moneyCents(shop.stats.spentCents)}
          detail={`${shop.stats.total.toLocaleString("ru-RU")} ${pluralRu(
            shop.stats.total,
            "заказ",
            "заказа",
            "заказов",
          )} в кабинете`}
          tone="bg-chart-4/15 text-chart-4"
        />
      </section>

      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,5fr)_minmax(340px,4fr)]">
        <section className="grid min-w-0 gap-4" id="recent">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Последние заказы</h2>
              <p className="text-sm text-muted-foreground">
                Живой статус производства и оплаты.
              </p>
            </div>
            {shop.orders.length > 0 && (
              <Button
                variant="ghost"
                nativeButton={false}
                render={<Link href={paths.dashboard.orders} />}
              >
                Вся история
                <ArrowRight aria-hidden="true" />
              </Button>
            )}
          </div>
          {recentOrders.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="grid gap-5 py-8">
                <div>
                  <h3 className="text-lg font-semibold">
                    Привяжите заказ к кабинету
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                    После покупки в магазине нажмите «Сохранить в личном
                    кабинете» или вставьте ссылку на отслеживание сюда. Мы не
                    показываем чужие заказы: UUID в ссылке подтверждает, что
                    заказ ваш.
                  </p>
                </div>
                <AttachOrderForm compact />
              </CardContent>
            </Card>
          ) : (
            recentOrders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))
          )}
        </section>

        <aside className="grid gap-4">
          <Card className="overflow-hidden">
            <div className="h-1 bg-linear-to-r from-chart-2 via-chart-4 to-chart-1" />
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-muted">
                  <Building2 size={19} aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>B2B-тиражи</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Отдельное пространство для компании
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4">
              {b2b.company ? (
                <>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {b2bStats}
                  </p>
                  <Button
                    variant="outline"
                    nativeButton={false}
                    render={<Link href={paths.dashboard.b2b} />}
                  >
                    Открыть B2B-кабинет
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Нужны бирки, таблички или подарки с логотипом? Создайте
                    профиль компании и отправляйте заявки на расчёт тиража.
                  </p>
                  <Button
                    variant="outline"
                    nativeButton={false}
                    render={<Link href={paths.dashboard.b2b} />}
                  >
                    Настроить компанию
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Коллекция Stariva</CardTitle>
              <p className="text-sm text-muted-foreground">
                Маленький путь ваших изделий
              </p>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="flex items-end justify-between gap-3">
                <strong className="text-2xl">
                  {shop.stats.total.toLocaleString("ru-RU")}
                </strong>
                <span className="text-sm text-muted-foreground">
                  цель — {collectionTarget}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-linear-to-r from-chart-2 to-chart-1"
                  style={{ width: `${collectionPercent}%` }}
                />
              </div>
              <p className="text-sm leading-6 text-muted-foreground">
                Каждый заказ добавляет главу в вашу коллекцию — от первой бирки
                до целого набора для дома, сада или праздника.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Нужна помощь?</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm leading-6 text-muted-foreground">
              <p>
                Вопрос о заказе, оплате или пункте выдачи — напишите нам, мы
                быстро проверим производство.
              </p>
              <a
                className="font-medium text-primary underline-offset-4 hover:underline"
                href="mailto:info@starivaprint.ru"
              >
                info@starivaprint.ru
              </a>
            </CardContent>
          </Card>
        </aside>
      </div>
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  tone: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-start gap-4 pt-0">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-xl ${tone}`}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 truncate text-2xl font-semibold tracking-tight">
            {value}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <main className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-8 lg:px-9">
      <div className="h-80 animate-pulse rounded-[2rem] bg-muted" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-28 animate-pulse rounded-xl bg-muted" />
        <div className="h-28 animate-pulse rounded-xl bg-muted" />
        <div className="h-28 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="h-96 animate-pulse rounded-xl bg-muted" />
    </main>
  );
}
