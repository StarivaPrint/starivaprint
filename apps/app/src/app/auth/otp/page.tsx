import type { Metadata } from "next";
import { Suspense } from "react";
import { safeNextPath } from "~/auth/redirect";
import { OTPForm } from "~/components/auth";

export const metadata: Metadata = {
  title: "Подтверждение кода",
  description: "Введите код подтверждения",
};

type SearchParams = Promise<{ next?: string | string[] | undefined }>;

export default function OTPPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <div className="w-full max-w-xs self-center">
      <Suspense fallback={null}>
        <OTPContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OTPContent({ searchParams }: { searchParams: SearchParams }) {
  const { next } = await searchParams;
  return <OTPForm nextPath={safeNextPath(next)} />;
}
