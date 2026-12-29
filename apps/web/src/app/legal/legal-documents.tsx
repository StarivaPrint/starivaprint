import { consentDocument } from "./documents/consent";
import { cookiesDocument } from "./documents/cookies";
import { offerDocument } from "./documents/offer";
import { privacyDocument } from "./documents/privacy";
import { requisitesDocument } from "./documents/requisites";
import type { LegalDocument } from "./documents/shared";

export const legalDocuments = {
  requisites: requisitesDocument,
  offer: offerDocument,
  privacy: privacyDocument,
  consent: consentDocument,
  cookies: cookiesDocument,
} as const satisfies Record<string, LegalDocument>;

export function findLegalDocument(slug: string) {
  return Object.values(legalDocuments).find(
    (document) => document.slug === slug,
  );
}
