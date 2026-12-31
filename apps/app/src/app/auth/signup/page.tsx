import type { Metadata } from "next";
import { Suspense } from "react";
import { safeNextPath } from "~/auth/redirect";
import { UnifiedAuthForm } from "~/components/auth";

export const metadata: Metadata = {
  title: "Регистрация",
  description: "Создайте новый аккаунт",
};

type SearchParams = Promise<{ next?: string | string[] | undefined }>;

export default function SignUpPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={null}>
      <SignUpForm searchParams={searchParams} />
    </Suspense>
  );
}

async function SignUpForm({ searchParams }: { searchParams: SearchParams }) {
  const { next } = await searchParams;
  return <UnifiedAuthForm mode="signup" nextPath={safeNextPath(next)} />;
}
