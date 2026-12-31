"use client";
import { categories } from "@starivaprint/catalog";
import {
  ArrowRight,
  ChevronLeft,
  CircleCheck,
  Copy,
  Heart,
  Layers,
  Leaf,
  Menu,
  PackageSearch,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  Undo2,
  UserRound,
  WandSparkles,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { FloatingHeader } from "~/components/floating-header";
import { env } from "~/env";
import { useCatalog } from "./catalog-context";
import { contactEmail } from "./contact";
import { Quantity } from "./designer";
import { legalLinks } from "./legal-links";
import { OrderRequestForm, type Receipt } from "./order-request-form";
import { matchesProduct, Product } from "./product-card";
import { ProductPhoto } from "./product-photo";
import {
  canOrder,
  cartSummary,
  catalogDesign,
  details,
  type Item,
  item,
  minimum,
  money,
  subtotal,
  title,
} from "./products";
import { StorefrontHero } from "./storefront-hero";

const Configurator = dynamic(
  () => import("~/features/configurator/configurator"),
  { ssr: false },
);

const links = [
  "Конфигуратор",
  "Каталог",
  "Для сада",
  "Новый год",
  "3D-бирки",
  "Доставка",
  "Для бизнеса",
];
const gallery = [
  "Бирка на вязаной сумке",
  "Снежинка на ёлке",
  "Таблички на грядке",
  "Пряные травы на окне",
];
const benefits = [
  [
    "Экологичный и прочный пластик",
    "Для домашнего уюта и переменчивой погоды в саду.",
  ],
  ["Ваш дизайн без переплат", "Соберите изделие без долгих согласований."],
  ["Идеальная детализация", "Аккуратная печать и приятная на ощупь фактура."],
  [
    "Доставка через Ozon",
    "Бережно упакуем и отправим в согласованный пункт выдачи Ozon.",
  ],
];

type Notice = {
  id: number;
  tone: "cart" | "heart";
  title: string;
  text: string;
  checkout?: boolean;
};

function Logo() {
  return (
    <a className="logo" href="#top">
      <img src="/mark.svg" alt="" />
      Stariva<span>Print</span>
    </a>
  );
}
function TrackLink({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const url = `/track/${id}`;
  const accountUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/orders?attach=${id}`;
  return (
    <div className="track-link">
      <p>Следите за этапами печати по ссылке — она работает без регистрации:</p>
      <div className="track-link-row">
        <a className="primary" href={url}>
          <PackageSearch size={17} />
          Отслеживать заказ
        </a>
        <button
          type="button"
          className="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.origin + url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              setCopied(false);
            }
          }}
        >
          <Copy size={15} />
          {copied ? "Скопировано" : "Копировать ссылку"}
        </button>
        <a className="secondary" href={accountUrl}>
          <UserRound size={15} />
          Сохранить в кабинете
        </a>
      </div>
    </div>
  );
}

function CheckoutForm({
  items,
  children,
  done,
}: {
  items: Item[];
  children?: ReactNode;
  done: (receipt: Receipt, submitted?: Item[]) => void;
}) {
  const catalog = useCatalog();
  const [busy, set] = useState(false),
    [error, fail] = useState(""),
    [completion, setCompletion] = useState(0);
  const attempt = useRef<{ id: string; body: FormData; items: Item[] }>(null);
  function measureCompletion(form: HTMLFormElement) {
    const required = [
      ["name", 1],
      ["contact", 4],
      ["pickupPoint", 4],
    ] as const;
    const filled = required.filter(([key, min]) => {
      const input = form.elements.namedItem(key) as HTMLInputElement | null;
      return (input?.value.trim().length ?? 0) >= min;
    }).length;
    setCompletion(filled / required.length);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !items.length) return;
    const form = e.currentTarget;
    for (const key of ["name", "contact"]) {
      const input = form.elements.namedItem(key) as HTMLInputElement;
      if (input.value.trim().length < (key === "name" ? 1 : 4)) {
        input.setCustomValidity(
          key === "name"
            ? "Укажите имя"
            : "Укажите телефон или аккаунт для связи",
        );
        input.reportValidity();
        return;
      }
    }
    if (attempt.current?.items !== items) attempt.current = null;
    if (!attempt.current) {
      const body = new FormData(form);
      body.set("delivery", "Ozon");
      body.set("items", JSON.stringify(items));
      body.set("catalogVersion", String(catalog.version));
      attempt.current = { id: crypto.randomUUID(), body, items };
    }
    const submitted = attempt.current;
    set(true);
    fail("");
    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Idempotency-Key": submitted.id },
        body: submitted.body,
      });
      if (!r.ok) {
        if (r.status === 409) {
          attempt.current = null;
          fail(
            "Каталог изменился. Обновите страницу и проверьте товары и цены перед оформлением.",
          );
          return;
        }
        if (
          r.status === 400 ||
          (await r.json().catch(() => null))?.error === "save_failed"
        ) {
          attempt.current = null;
          fail(
            r.status === 400
              ? "Проверьте введённые данные и параметры заказа."
              : "Не удалось сохранить заказ. Попробуйте позже.",
          );
          return;
        }
        throw Error();
      }
      const receipt: Receipt = await r.json();
      attempt.current = null;
      form.reset();
      setCompletion(0);
      done(receipt, submitted.items);
    } catch {
      fail("Не удалось получить ответ. Повторите отправку той же заявки.");
    } finally {
      set(false);
    }
  }
  function edit(e: FormEvent<HTMLFormElement>) {
    if (e.target instanceof HTMLInputElement) e.target.setCustomValidity("");
    measureCompletion(e.currentTarget);
    attempt.current = null;
    fail("");
  }
  const count = items.reduce((sum, i) => sum + i.qty, 0);
  const { savings, total } = cartSummary(items, catalog);
  const completionPercent = Math.round(completion * 100);
  const missingFields = Math.max(0, 3 - Math.round(completion * 3));
  const completionHint =
    completionPercent === 100
      ? "Всё готово"
      : missingFields === 1
        ? "осталось 1 поле"
        : `осталось ${missingFields} поля`;
  return (
    <form className="checkout" onSubmit={submit} onInput={edit}>
      <div className="checkout-scroll">
        <fieldset disabled={busy} className="basket-lines">
          {children}
        </fieldset>
        <fieldset disabled={busy} className="checkout-fields">
          <div className="checkout-progress" aria-live="polite">
            <div>
              <span>Заполнено {completionPercent}%</span>
              <span>{completionHint}</span>
            </div>
            <i aria-hidden="true">
              <b style={{ width: `${completionPercent}%` }} />
            </i>
          </div>
          <h3>Оформление заказа</h3>
          <p className="checkout-kicker">
            Без регистрации · оплата только после согласования
          </p>
          <label>
            Ваше имя
            <input
              autoComplete="name"
              enterKeyHint="next"
              name="name"
              required
              maxLength={100}
              placeholder="Как к вам обращаться?"
            />
          </label>
          <label>
            Телефон, Telegram или WhatsApp
            <input
              name="contact"
              autoComplete="tel"
              autoCapitalize="none"
              enterKeyHint="next"
              spellCheck={false}
              required
              minLength={4}
              maxLength={120}
              placeholder="+7 или @username"
            />
          </label>
          <label>
            Город и адрес ПВЗ Ozon
            <input
              name="pickupPoint"
              autoComplete="street-address"
              enterKeyHint="next"
              required
              minLength={4}
              maxLength={240}
              placeholder="Город, улица, дом"
            />
          </label>
          <label>
            Комментарий <small>по желанию</small>
            <textarea
              name="note"
              rows={2}
              maxLength={2000}
              placeholder="Пожелания к заказу"
            />
          </label>
          <small>
            Оформляя заказ, вы принимаете{" "}
            <Link href="/legal/offer">условия оферты</Link> и даёте{" "}
            <Link href="/legal/consent">
              согласие на обработку персональных данных
            </Link>
            .
          </small>
        </fieldset>
      </div>
      <div className="checkout-total">
        <div aria-live="polite" aria-atomic="true">
          {savings > 0 && (
            <div className="between checkout-savings">
              <span>Скидки</span>
              <span>−{money(savings)}</span>
            </div>
          )}
          <div className="between">
            <span>Товары · {count} шт.</span>
            <strong>{money(total)}</strong>
          </div>
        </div>
        <small>
          Доставка Ozon рассчитывается отдельно. После согласования пришлём
          ссылку на оплату через ЮKassa.
        </small>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>
          {busy
            ? "Отправляем…"
            : error
              ? "Повторить отправку"
              : "Оформить заказ"}{" "}
          <ArrowRight />
        </button>
      </div>
    </form>
  );
}
export default function Storefront() {
  const catalog = useCatalog();
  const cats = [
    "Все",
    ...new Set([
      ...categories,
      ...catalog.entries.flatMap((entry) => (entry ? [entry.category] : [])),
    ]),
  ];
  const [cartChanged, setCartChanged] = useState(false);
  const [customization, customize] =
    useState<ReturnType<typeof catalogDesign>>();
  const [cart, save] = useState<Item[]>([]),
    [fav, like] = useState<number[]>([]),
    [cat, filter] = useState(0),
    [modal, open] = useState(""),
    [view, setView] = useState({ id: 0, back: "" }),
    [query, search] = useState(""),
    [selected, color] = useState(
      catalog.entries.map((entry) => entry?.colors[0] ?? 0),
    ),
    [ready, start] = useState(false),
    [storageError, setStorageError] = useState(false),
    [order, setReceipt] = useState<Receipt>(),
    [retrying, setRetrying] = useState(false),
    [photo, zoom] = useState(0),
    [notice, setNotice] = useState<Notice>(),
    [showCartPill, setShowCartPill] = useState(false),
    [cartPillDismissed, dismissCartPill] = useState(0),
    [activeSection, setActiveSection] = useState("");
  const noticeSerial = useRef(0);
  const [removed, remember] = useState<{ line: Item; index: number }>();
  function undoRemoval() {
    if (!removed) return;
    const next = cart.slice();
    next.splice(removed.index, 0, removed.line);
    save(next);
    remember(undefined);
  }
  function notify(next: Omit<Notice, "id">) {
    noticeSerial.current += 1;
    setNotice({ ...next, id: noticeSerial.current });
  }
  const undo = removed && (
    <div className="undo between" role="status">
      Товар удалён
      <button type="button" onClick={undoRemoval}>
        <Undo2 />
        Вернуть
      </button>
    </div>
  );
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.stariva || "{}");
      const saved: unknown[] = Array.isArray(data.cart) ? data.cart : [];
      const lines = saved.flatMap((value) => {
        const parsed = item.safeParse(value);
        return parsed.success && canOrder(catalog, parsed.data)
          ? [parsed.data]
          : [];
      });
      save(lines);
      setCartChanged(
        lines.length !== saved.length ||
          (lines.some((line) => !line.custom && !line.design) &&
            (data.catalogVersion ?? 0) !== catalog.version),
      );
      like(
        (data.fav || []).filter(
          (id: number) => Number.isInteger(id) && catalog.entries[id],
        ),
      );
    } catch {}
    start(true);
  }, [catalog]);
  useEffect(() => {
    if (ready)
      try {
        localStorage.stariva = JSON.stringify({
          cart,
          fav,
          catalogVersion: catalog.version,
        });
        setStorageError(false);
      } catch {
        setStorageError(true);
      }
  }, [ready, cart, fav, catalog.version]);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
      dialog.current
        ?.querySelector<HTMLInputElement>(".catalog-search")
        ?.focus();
    } else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(undefined), 4200);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.code === "KeyK") {
        event.preventDefault();
        open("Поиск");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setShowCartPill(window.scrollY > 120);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>("main > section, footer.wrap"),
    );
    if (!nodes.length) return;
    for (const node of nodes) node.classList.add("reveal");
    if (!("IntersectionObserver" in window)) {
      for (const node of nodes) node.classList.add("is-visible");
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -5%", threshold: 0.03 },
    );
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const sections = ["design", "catalog", "b2b", "idea"]
      .map((id) => document.getElementById(id))
      .filter((node): node is HTMLElement => Boolean(node));
    if (!sections.length || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (current) setActiveSection(current.target.id);
      },
      { rootMargin: "-28% 0px -58% 0px", threshold: [0, 0.1, 0.3] },
    );
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, []);
  function add(i: Item) {
    remember(undefined);
    const n = cart.findIndex(
      (x) =>
        x.id === i.id &&
        JSON.stringify(x.custom && { ...x.custom, png: undefined }) ===
          JSON.stringify(i.custom && { ...i.custom, png: undefined }) &&
        x.color === i.color &&
        x.size === i.size &&
        JSON.stringify(x.design) === JSON.stringify(i.design) &&
        x.qty + i.qty <= 999,
    );
    save(
      n < 0
        ? [...cart, i]
        : cart.map((x, j) => (j === n ? { ...x, qty: x.qty + i.qty } : x)),
    );
    notify({
      tone: "cart",
      title: "Добавлено в корзину",
      text: `${title(i, catalog)} уже ждёт оформления.`,
      checkout: true,
    });
  }
  function browseCategory(category: number) {
    filter(category);
    document.getElementById("catalog")?.scrollIntoView();
  }
  function navigate(n: number) {
    open("");
    if (n === 5) {
      open("Доставка");
      return;
    }
    if (n) return browseCategory([0, 0, 3, 2, 1][n]!);
    document.getElementById("design")?.scrollIntoView();
  }
  const nav: ReactNode[] = links.map((l, n) => {
    const section =
      n === 0 ? "design" : n === 1 ? "catalog" : n === 6 ? "b2b" : "";
    const className =
      section && activeSection === section ? "active-section" : undefined;
    return n === 6 ? (
      <Link key={l} href="/b2b" className={className}>
        {l}
      </Link>
    ) : (
      <button
        type="button"
        key={l}
        className={className}
        onClick={() => navigate(n)}
      >
        {l}
      </button>
    );
  });
  nav.splice(
    2,
    0,
    <Link key="shop-catalog" href="/catalog">
      Готовые изделия
    </Link>,
  );
  function viewProduct(id: number) {
    setView({ id, back: modal });
    open("Об изделии");
  }
  function product(id: number, expanded: boolean) {
    const entry = catalog.entries[id];
    if (!entry) return null;
    return (
      <Product
        entry={entry}
        key={`${id}-${expanded}`}
        id={id}
        expanded={expanded}
        selected={selected[id]!}
        favorite={fav.includes(id)}
        onFavorite={() => {
          const active = !fav.includes(id);
          like(active ? [...fav, id] : fav.filter((x) => x !== id));
          if (active)
            notify({
              tone: "heart",
              title: "Сохранено в избранном",
              text: "Вернуться к подборке можно в любой момент сверху.",
            });
        }}
        onColor={(v) =>
          color((current) => current.map((c, j) => (id === j ? v : c)))
        }
        onAdd={(line) => {
          add(line);
          if (expanded) open("");
        }}
        onView={() => viewProduct(id)}
        onCustomize={() => {
          const design = catalogDesign(id, selected[id]!);
          if (!design) return;
          navigate(0);
          customize(design);
        }}
      />
    );
  }
  function cards(ids: number[], catalog = false) {
    if (!ids.length)
      return (
        <div className="no-results">
          <p>
            {catalog
              ? "В этой категории пока нет товаров"
              : modal === "Поиск"
                ? "По вашему запросу ничего не найдено"
                : "В избранном пока пусто"}
          </p>
          {modal === "Поиск" ? (
            <button
              type="button"
              className="secondary"
              onClick={() => search("")}
            >
              Сбросить поиск
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              onClick={() => navigate(1)}
            >
              Перейти в каталог
            </button>
          )}
        </div>
      );
    return (
      <div className="cards products">
        {ids.map((id) => product(id, catalog && ids.length === 1))}
      </div>
    );
  }
  function done(receipt: Receipt, submitted?: Item[]) {
    if (submitted) {
      const sent = new Set(submitted);
      save((current) => current.filter((line) => !sent.has(line)));
    }
    remember(undefined);
    setReceipt(receipt);
    open("Заявка принята");
  }
  async function retryNotification() {
    if (!order || retrying) return;
    setRetrying(true);
    try {
      const response = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Idempotency-Key": order.id },
      });
      if (!response.ok) throw Error();
      const next: Receipt = await response.json();
      setReceipt((current) => (current?.id === order.id ? next : current));
    } catch {
      setReceipt((current) =>
        current?.id === order.id
          ? { ...current, notification: "failed" }
          : current,
      );
    } finally {
      setRetrying(false);
    }
  }
  const ids = catalog.entries.flatMap((entry, id) => (entry ? [id] : []));
  const counts = new Map<string, number>();
  for (const id of ids) {
    const category = catalog.entries[id]?.category;
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartTotal = cartSummary(cart, catalog).total;
  return (
    <>
      <FloatingHeader id="top">
        <div className="wrap">
          <div className="site-pill">
            <button
              type="button"
              className="mobile"
              aria-label="Меню"
              onClick={() => open("Меню")}
            >
              <Menu />
            </button>
            <Logo />
            <nav className="site-nav" aria-label="Основное меню">
              {nav}
            </nav>
            <div className="tools">
              {[Search, Heart, ShoppingBag].map((Icon, n) => {
                const label = ["Поиск", "Избранное", "Корзина"][n]!;
                return (
                  <button
                    type="button"
                    key={label}
                    aria-label={label}
                    title={label === "Поиск" ? "Поиск · Ctrl+K" : label}
                    onClick={() => open(label)}
                  >
                    <Icon />
                    {n === 2 && cartCount > 0 ? (
                      <b key={cartCount}>{cartCount}</b>
                    ) : n === 1 && fav.length > 0 ? (
                      <b key={fav.length}>{fav.length}</b>
                    ) : null}
                  </button>
                );
              })}
              <a
                href={env.NEXT_PUBLIC_APP_URL}
                className="tool-link"
                aria-label="Личный кабинет"
                title="Личный кабинет"
              >
                <UserRound />
              </a>
            </div>
          </div>
        </div>
      </FloatingHeader>
      <main>
        <StorefrontHero
          viewProduct={viewProduct}
          onDesign={() => navigate(0)}
          onCatalog={() => navigate(1)}
        />
        <section id="design">
          <div className="wrap">
            <h2>3D-конфигуратор</h2>
            <div className="design-editor">
              <Configurator
                customization={customization}
                onAdd={({ q, ...custom }) => {
                  add(item.parse({ id: custom.cat, color: 0, qty: q, custom }));
                }}
              />
            </div>
          </div>
        </section>
        <section className="wrap" id="catalog">
          <div className="catalog-head">
            <h2>Готовые изделия</h2>
            <div className="row filters">
              {cats.map((c, n) => (
                <button
                  type="button"
                  key={c}
                  aria-pressed={cat === n}
                  onClick={() => filter(n)}
                >
                  <span>{c}</span>
                  <small>{n === 0 ? ids.length : (counts.get(c) ?? 0)}</small>
                </button>
              ))}
            </div>
          </div>
          {cards(
            ids.filter(
              (n) => !cat || catalog.entries[n]?.category === cats[cat],
            ),
            true,
          )}
        </section>
        <section className="white">
          <div className="wrap">
            <h2>Почему StarivaPrint</h2>
            <div className="cards">
              {[Leaf, WandSparkles, Layers, Truck].map((Icon, n) => (
                <div className="benefit" key={n}>
                  <Icon />
                  <h3>{benefits[n]?.[0]}</h3>
                  <p>{benefits[n]?.[1]}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="wrap">
          <h2>Галерея вдохновения</h2>
          <div className="gallery">
            {[0, 2, 1, 3].map((id) => (
              <button
                type="button"
                key={id}
                onClick={() => {
                  zoom(id);
                  open(gallery[id]!);
                }}
              >
                <img
                  loading="lazy"
                  src={`/gallery${id}.webp`}
                  alt={gallery[id]}
                />
                <span>{gallery[id]}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="wrap" id="b2b">
          <div>
            <span className="batch-mark">B2B · StarivaPrint</span>
            <h2>Тиражи для бизнеса</h2>
            <p>
              Бирки для коллекции, таблички для магазина или подарки с логотипом
              вашей компании.
            </p>
            <ol>
              <li>Пришлите задачу, тираж и макет, если он есть.</li>
              <li>
                Получите предложение с ценой за штуку, сроком и стоимостью
                доставки Ozon.
              </li>
              <li>Согласуйте макет и оплатите заказ по ссылке ЮKassa.</li>
            </ol>
            <p>Заявка на расчёт не обязывает вас оплачивать тираж.</p>
            <div className="business-links">
              <Link className="business-cabinet" href="/b2b">
                Открыть B2B-раздел
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a
                className="business-cabinet"
                href={`${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/b2b`}
              >
                Войти в кабинет
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
          <OrderRequestForm business done={done} />
        </section>
        <section className="wrap" id="idea">
          <div>
            <h2>Индивидуальный заказ</h2>
            <p>
              Хотите напечатать что-то особенное? Пришлите нам идею или фото.
              Обсудим детали и рассчитаем стоимость.
            </p>
          </div>
          <OrderRequestForm done={done} />
        </section>
      </main>
      <footer className="wrap">
        <div>
          <Logo />
          <p>
            Умная эстетика для дома, сада,
            <br />
            творчества и праздников
          </p>
        </div>
        <div>{nav}</div>
        <div>
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
          <a href="https://t.me/starivaprint">Telegram</a>
          <a href="https://vk.com/starivaprint">ВКонтакте</a>
          <a href="#idea">Индивидуальный заказ</a>
        </div>
        <div>
          {legalLinks.map((link) => (
            <Link href={link.href} key={link.href}>
              {link.label}
            </Link>
          ))}
        </div>
      </footer>
      {notice && !modal && (
        <div className={`notice notice-${notice.tone}`} role="status">
          <span className="notice-icon" aria-hidden="true">
            {notice.tone === "cart" ? <ShoppingBag /> : <Heart />}
          </span>
          <span className="notice-text">
            <strong>{notice.title}</strong>
            <small>{notice.text}</small>
          </span>
          {notice.checkout && (
            <button
              type="button"
              className="notice-action"
              onClick={() => {
                setNotice(undefined);
                open("Корзина");
              }}
            >
              Оформить
            </button>
          )}
          <button
            type="button"
            className="notice-close"
            aria-label="Скрыть уведомление"
            onClick={() => setNotice(undefined)}
          >
            <X />
          </button>
        </div>
      )}
      {cartCount > 0 &&
        !modal &&
        showCartPill &&
        !notice &&
        cartPillDismissed !== cartCount && (
          <div className="floating-cart-wrap">
            <button
              type="button"
              key={cartCount}
              className="floating-cart"
              aria-label={`Открыть корзину: ${cartCount} шт. на ${money(cartTotal)}`}
              onClick={() => open("Корзина")}
            >
              <span className="floating-cart-icon" aria-hidden="true">
                <ShoppingBag />
                <b>{cartCount}</b>
              </span>
              <span className="floating-cart-total">
                <small>Корзина</small>
                <strong>{money(cartTotal)}</strong>
              </span>
              <ArrowRight aria-hidden="true" />
            </button>
            <button
              type="button"
              className="cart-pill-hide"
              aria-label="Скрыть корзину до следующего изменения"
              title="Скрыть"
              onClick={() => dismissCartPill(cartCount)}
            >
              <X />
            </button>
          </div>
        )}
      <dialog
        className={
          modal === "Корзина" && cart.length
            ? "basket"
            : modal === "Об изделии"
              ? "product-dialog"
              : modal === "Поиск" || modal === "Избранное"
                ? "listing-dialog"
                : ""
        }
        aria-labelledby="modal-heading"
        ref={dialog}
        onCancel={() => open("")}
        onKeyDown={(event) => {
          if (event.key === "Escape") open("");
        }}
        onClick={(e) => {
          if (e.target === dialog.current) open("");
        }}
      >
        <div className="inside">
          <div className="between">
            <h2 id="modal-heading">
              {modal === "Об изделии" && view.back ? (
                <button
                  type="button"
                  className="back-results"
                  onClick={() => open(view.back)}
                >
                  <ChevronLeft />
                  {view.back}
                </button>
              ) : (
                modal
              )}
            </h2>
            <button type="button" aria-label="Закрыть" onClick={() => open("")}>
              <X />
            </button>
          </div>
          {modal === "Об изделии" && product(view.id, true)}
          {modal === "Меню" && (
            <div className="menu">
              {nav}
              <a className="menu-account" href={env.NEXT_PUBLIC_APP_URL}>
                <UserRound size={17} />
                Личный кабинет
              </a>
            </div>
          )}
          {modal === "Поиск" && (
            <>
              <input
                type="search"
                className="catalog-search"
                aria-label="Искать"
                placeholder="Название, категория или цвет"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {cards(
                ids.filter((id) => matchesProduct(catalog.entries[id]!, query)),
              )}
            </>
          )}
          {modal === "Избранное" && cards(fav)}
          {modal === "Корзина" && cartChanged && (
            <p role="status">
              Каталог обновлён. Недоступные варианты убраны, проверьте состав и
              цены.
            </p>
          )}
          {(cart.length > 0 || removed) && (
            <div
              hidden={modal !== "Корзина" || !cart.length}
              className="basket-body"
            >
              <CheckoutForm items={cart} done={done}>
                {storageError && (
                  <p role="alert">
                    Недостаточно места для сохранения. Оформите заказ до
                    перезагрузки.
                  </p>
                )}
                {cart.length > 0 && undo}
                {cart.map((i, n) => (
                  <div className="line" key={n}>
                    {i.design ? (
                      <div className="thumb">
                        <Layers />
                      </div>
                    ) : i.custom ? (
                      <img
                        className="thumb custom-thumb"
                        src={i.custom.png}
                        alt=""
                      />
                    ) : (
                      <ProductPhoto
                        thumbnail
                        id={i.id}
                        entry={catalog.entries[i.id]!}
                        color={i.color}
                      />
                    )}
                    <div className="line-info">
                      <strong>{title(i, catalog)}</strong>
                      {i.custom ? (
                        <details>
                          <summary>Параметры изделия</summary>
                          <p>{details(i)}</p>
                        </details>
                      ) : (
                        <p>{details(i)}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="remove-line"
                      aria-label={`Удалить ${title(i, catalog)}`}
                      onClick={() => {
                        remember({ line: i, index: n });
                        save(cart.filter((_, j) => j !== n));
                      }}
                    >
                      <Trash2 />
                    </button>
                    <div className="between">
                      <Quantity
                        min={minimum(i)}
                        qty={i.qty}
                        set={(qty) => {
                          if (qty !== i.qty)
                            save(
                              cart.map((x, j) => (j === n ? { ...x, qty } : x)),
                            );
                        }}
                      />
                      <strong>{money(subtotal(cart, n, catalog))}</strong>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  className="continue"
                  onClick={() => open("")}
                >
                  {" "}
                  <ChevronLeft /> Продолжить покупки
                </button>
              </CheckoutForm>
            </div>
          )}
          {modal === "Корзина" && !cart.length && (
            <div className="empty-cart">
              {undo}
              <ShoppingBag />
              <h3>Корзина пока пуста</h3>
              <button
                type="button"
                className="primary"
                onClick={() => navigate(1)}
              >
                Перейти в каталог <ArrowRight />
              </button>
            </div>
          )}
          {modal === "Заявка принята" && order && (
            <div className="confirmation">
              <span className="confetti" aria-hidden="true">
                {[
                  "coral",
                  "sage",
                  "rose",
                  "sky",
                  "brass",
                  "orange",
                  "green",
                  "lilac",
                  "blue",
                  "gold",
                  "pink",
                  "apricot",
                  "mint",
                  "violet",
                ].map((piece) => (
                  <i key={piece} />
                ))}
              </span>
              <CircleCheck />
              {order.demo ? (
                <span className="receipt">
                  Заказ сохранён. Демо-режим Telegram, сообщение не отправлено.
                  {"\n\n"}
                  {order.demo}
                </span>
              ) : (
                <p>Номер заявки № {order.id.slice(0, 8)}.</p>
              )}
              {order.notification === "failed" ||
              order.notification === "pending" ? (
                <>
                  <p role="status">
                    Заказ сохранён. Доставка уведомления в Telegram не
                    подтверждена.
                  </p>
                  <button
                    type="button"
                    className="primary"
                    disabled={retrying}
                    onClick={retryNotification}
                  >
                    {retrying ? "Отправляем…" : "Повторить уведомление"}
                  </button>
                </>
              ) : (
                !order.demo && <p>Свяжемся с вами для уточнения деталей.</p>
              )}
              <div className="order-next">
                <strong>Что дальше</strong>
                <ol>
                  <li>Проверяем детали и связываемся с вами.</li>
                  <li>Согласовываем срок и доставку Ozon.</li>
                  <li>После оплаты начинаем печать.</li>
                </ol>
              </div>
              <TrackLink id={order.id} />
              <button
                className="secondary"
                type="button"
                onClick={() => open("")}
              >
                Вернуться в магазин
              </button>
            </div>
          )}
          {modal === "Доставка" && (
            <p>
              Доставка только в пункты выдачи Ozon. Укажите город и адрес ПВЗ.
              Согласуем срок и полную стоимость с доставкой, затем пришлём
              ссылку на оплату через ЮKassa. На сайте не нужно вводить данные
              карты.
            </p>
          )}
          {modal === gallery[photo] && (
            <img src={"/gallery" + photo + ".webp"} alt={modal} />
          )}
        </div>
      </dialog>
    </>
  );
}
