import {
  ArrowRight,
  Boxes,
  CircleCheck,
  Gift,
  Layers,
  PackageCheck,
  PenLine,
  Store,
  Truck,
} from "lucide-react";
import type { Metadata } from "next";
import { env } from "~/env";
import { contactEmail } from "../contact";
import { OrderRequestForm } from "../order-request-form";
import { ShopHeader } from "../shop-header";

export const metadata: Metadata = {
  title: "B2B — 3D-печать тиражей для бизнеса | StarivaPrint",
  description:
    "Печатаем партии бирок, табличек, мерча и корпоративных подарков с логотипом. Расчёт стоимости, согласование макета и доставка в пункты выдачи Ozon.",
  openGraph: {
    title: "B2B — 3D-печать тиражей для бизнеса",
    description:
      "Бирки, таблички, мерч и корпоративные подарки с логотипом вашей компании.",
    locale: "ru_RU",
    siteName: "StarivaPrint",
    type: "website",
  },
};

const cases = [
  {
    icon: PenLine,
    title: "Бирки и ярлыки",
    text: "Именные и логотипные бирки для брендов одежды, аксессуаров и handmade-коллекций.",
  },
  {
    icon: Store,
    title: "Таблички и навигация",
    text: "Таблички для магазинов, кафе, шоурумов, грядок, стеллажей и рабочих зон.",
  },
  {
    icon: Gift,
    title: "Подарки и мерч",
    text: "Небольшие серии корпоративных подарков, украшений и сувениров с фирменной символикой.",
  },
  {
    icon: Boxes,
    title: "Изделия по модели",
    text: "Печать по вашему эскизу, 3D-модели или техническому заданию — подберём цвет и материал.",
  },
];

const steps = [
  [
    "Заявка",
    "Расскажите о задаче, приложите логотип, макет или фото и укажите желаемый тираж.",
  ],
  [
    "Расчёт",
    "Предложим цену за штуку, срок производства и стоимость доставки в ваш город.",
  ],
  [
    "Согласование",
    "Уточним цвета, размеры, материал и упаковку, затем подтвердим макет перед печатью.",
  ],
  [
    "Производство",
    "Напечатаем партию, проверим каждое изделие и отправим заказ в выбранный ПВЗ Ozon.",
  ],
];

export default function B2BPage() {
  const cabinetUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/b2b`;
  return (
    <>
      <ShopHeader categories={[]} b2bPage />
      <main className="b2b-page">
        <section className="shop-hero b2b-hero">
          <div>
            <span className="shop-eyebrow">B2B · StarivaPrint</span>
            <h1>Тиражи 3D-печати с логотипом вашего бренда</h1>
            <p className="shop-lead">
              Бирки для коллекции, таблички для пространства или подарки для
              клиентов — возьмём на себя расчёт, производство, контроль качества
              и отправку через Ozon.
            </p>
            <div className="b2b-hero-actions">
              <a className="primary" href="#request">
                Запросить расчёт
                <ArrowRight size={17} aria-hidden="true" />
              </a>
              <a className="secondary" href={cabinetUrl}>
                Войти в B2B-кабинет
              </a>
            </div>
          </div>
          <div className="shop-stats b2b-stats">
            <div>
              <strong>01</strong>
              <span>расчёт под вашу задачу</span>
            </div>
            <div>
              <strong>Ozon</strong>
              <span>доставка в пункты выдачи</span>
            </div>
            <div>
              <strong>ЮKassa</strong>
              <span>оплата после согласования</span>
            </div>
          </div>
        </section>

        <section className="b2b-section" aria-labelledby="b2b-cases">
          <div className="b2b-section-head">
            <span>Что можно заказать</span>
            <h2 id="b2b-cases">Печатаем партии для разных задач</h2>
          </div>
          <div className="b2b-cases">
            {cases.map((item) => {
              const Icon = item.icon;
              return (
                <article className="b2b-case" key={item.title}>
                  <Icon aria-hidden="true" />
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="b2b-process" aria-labelledby="b2b-process-title">
          <div className="b2b-section-head">
            <span>Как проходит заказ</span>
            <h2 id="b2b-process-title">
              Прозрачный процесс без лишних согласований
            </h2>
          </div>
          <ol className="b2b-steps">
            {steps.map(([title, text], index) => (
              <li key={title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="b2b-quality" aria-labelledby="b2b-quality-title">
          <div>
            <span className="shop-eyebrow">Производство</span>
            <h2 id="b2b-quality-title">Контролируем изделие на каждом этапе</h2>
            <p>
              Подбираем материал под сценарий использования: для интерьера,
              улицы, упаковки или подарка. Перед отправкой проверяем геометрию,
              читаемость надписей и внешний вид каждой партии.
            </p>
          </div>
          <div className="b2b-quality-list">
            <span>
              <Layers aria-hidden="true" />
              Аккуратная послойная печать
            </span>
            <span>
              <CircleCheck aria-hidden="true" />
              Проверка партии перед отправкой
            </span>
            <span>
              <PackageCheck aria-hidden="true" />
              Бережная упаковка
            </span>
            <span>
              <Truck aria-hidden="true" />
              Отправка в выбранный ПВЗ Ozon
            </span>
          </div>
        </section>

        <section
          className="b2b-request"
          id="request"
          aria-labelledby="request-title"
        >
          <div className="b2b-request-copy">
            <span className="batch-mark">Заявка на расчёт</span>
            <h2 id="request-title">Расскажите, что нужно напечатать</h2>
            <p>
              Чем подробнее задача, тем точнее расчёт: укажите тираж, размеры,
              цвета, срок и приложите макет, если он уже есть. Заявка не
              обязывает вас оплачивать партию.
            </p>
            <ul>
              <li>Ответим с ценой за штуку и стоимостью доставки.</li>
              <li>Поможем подготовить макет, если есть только идея.</li>
              <li>Для постоянных клиентов доступен B2B-кабинет.</li>
            </ul>
            <p className="b2b-contact">
              Можно также написать нам на{" "}
              <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
            </p>
          </div>
          <div className="b2b-form-card">
            <OrderRequestForm business />
          </div>
        </section>

        <section className="b2b-faq" aria-labelledby="b2b-faq-title">
          <div className="b2b-section-head">
            <span>Вопросы</span>
            <h2 id="b2b-faq-title">Что важно знать перед заказом</h2>
          </div>
          <div className="b2b-faq-list">
            <details>
              <summary>Можно заказать изделия без готовой 3D-модели?</summary>
              <p>
                Да. Пришлите логотип, фото, эскиз или описание — предложим
                вариант реализации и согласуем макет перед производством.
              </p>
            </details>
            <details>
              <summary>Как оплачивается корпоративный заказ?</summary>
              <p>
                После согласования состава, срока и доставки мы пришлём ссылку
                на оплату через ЮKassa. На сайте не нужно вводить данные карты.
              </p>
            </details>
            <details>
              <summary>Куда возможна доставка?</summary>
              <p>
                Отправляем заказы в пункты выдачи Ozon. В заявке достаточно
                указать город, точный адрес ПВЗ уточним при согласовании.
              </p>
            </details>
          </div>
        </section>
      </main>
    </>
  );
}
