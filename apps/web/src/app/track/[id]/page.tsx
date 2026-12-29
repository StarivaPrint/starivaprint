import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Tracking } from "./tracking";
import "./track.css";

export const metadata: Metadata = {
  title: "Отслеживание заказа | StarivaPrint",
  robots: { index: false },
};

async function TrackContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuidv4().safeParse(id).success) notFound();
  return <Tracking id={id} />;
}

export default function TrackPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="track-page">
      <Suspense
        fallback={
          <div className="track-wrap">
            <p className="track-note">Загружаем заказ…</p>
          </div>
        }
      >
        <TrackContent params={params} />
      </Suspense>
    </main>
  );
}
