import type { ReactNode } from "react";

export const legalUpdated = "29 декабря 2026 г.";
export const operatorName = "Карпычева Ольга Александровна";
export const operatorNameDative = "Карпычевой Ольге Александровне";
export const operatorInn = "502480197143";
export { contactEmail } from "~/app/contact";

type LegalSection = {
  readonly heading: string;
  readonly body: ReactNode;
};

export type LegalDocument = {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly updated: string;
  readonly sections: readonly LegalSection[];
};
