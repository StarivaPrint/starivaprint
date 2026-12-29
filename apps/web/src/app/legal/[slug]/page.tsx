import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findLegalDocument, legalDocuments } from "../legal-documents";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return Object.values(legalDocuments).map((document) => ({
    slug: document.slug,
  }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const document = findLegalDocument(slug);
  if (!document) return {};
  return {
    title: document.title,
    description: document.description,
  };
}

export default async function LegalDocumentPage({ params }: PageProps) {
  const { slug } = await params;
  const document = findLegalDocument(slug);
  if (!document) notFound();

  return (
    <main className="legal-page wrap">
      <article className="legal-document">
        <Link className="legal-back" href="/legal">
          ← Все документы
        </Link>
        <p className="legal-kicker">Юридическая информация</p>
        <h1>{document.title}</h1>
        <p className="legal-description">{document.description}</p>
        <p className="legal-updated">Редакция от {document.updated}</p>
        {document.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body}
          </section>
        ))}
      </article>
    </main>
  );
}
