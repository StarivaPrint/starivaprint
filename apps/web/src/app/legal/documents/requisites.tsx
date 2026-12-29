import {
  contactEmail,
  legalUpdated,
  operatorInn,
  operatorName,
} from "./shared";

export const requisitesDocument = {
  slug: "requisites",
  title: "Реквизиты продавца",
  description:
    "Сведения о самозанятом продавце мастерской StarivaPrint и способах связи.",
  updated: legalUpdated,
  sections: [
    {
      heading: "Продавец",
      body: (
        <dl className="legal-facts">
          <div>
            <dt>ФИО</dt>
            <dd>{operatorName}</dd>
          </div>
          <div>
            <dt>Статус</dt>
            <dd>
              Самозанятый, плательщик налога на профессиональный доход (НПД)
            </dd>
          </div>
          <div>
            <dt>ИНН</dt>
            <dd>{operatorInn}</dd>
          </div>
          <div>
            <dt>Сайт</dt>
            <dd>
              <a href="https://starivaprint.ru">starivaprint.ru</a>
            </dd>
          </div>
        </dl>
      ),
    },
    {
      heading: "Контакты",
      body: (
        <>
          <p>
            Электронная почта:{" "}
            <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
          </p>
          <p>
            Telegram:{" "}
            <a
              href="https://t.me/starivaprint"
              rel="noreferrer"
              target="_blank"
            >
              @starivaprint
            </a>
          </p>
        </>
      ),
    },
    {
      heading: "Платежи и чеки",
      body: (
        <>
          <p>
            Оплата заказов проводится через сервис ЮKassa по ссылке, которую
            продавец направляет после согласования заказа. Банковские реквизиты
            для прямого перевода не публикуются на сайте.
          </p>
          <p>
            После оплаты покупателю выдаётся чек, сформированный в приложении
            «Мой налог» в соответствии с правилами налога на профессиональный
            доход. НДС не начисляется.
          </p>
          <p>
            Продавец не зарегистрирован как индивидуальный предприниматель,
            поэтому ОГРНИП и регистрационный номер юридического лица
            отсутствуют.
          </p>
        </>
      ),
    },
  ],
} as const;
