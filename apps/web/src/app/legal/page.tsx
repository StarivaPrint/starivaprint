import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { legalLinks } from "../legal-links";
import { legalDocuments } from "./legal-documents";

export const metadata: Metadata = {
  title: "Юридические документы",
  description:
    "Реквизиты, публичная оферта, политика конфиденциальности и правила использования cookie StarivaPrint.",
};

export default function LegalPage() {
  return (
    <main className="legal-page wrap">
      <div className="legal-heading">
        <Link className="legal-back" href="/">
          ← На главную
        </Link>
        <p className="legal-kicker">StarivaPrint</p>
        <h1>Юридические документы</h1>
        <p>
          Условия заказа, обработки персональных данных и использования cookie в
          мастерской StarivaPrint.
        </p>
      </div>
      <div className="legal-grid">
        {legalLinks.map((link) => {
          const document = Object.values(legalDocuments).find(
            (item) => `/legal/${item.slug}` === link.href,
          );
          return (
            <Link className="legal-card" href={link.href} key={link.href}>
              <span>{link.label}</span>
              {document && <small>{document.description}</small>}
              <ArrowRight aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </main>
  );
}
