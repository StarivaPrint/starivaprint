import type { Metadata } from "next";
import { Suspense } from "react";
import { safeNextPath } from "~/auth/redirect";
import { UnifiedAuthForm } from "~/components/auth";

export const metadata: Metadata = {
  title: "Вход",
  description: "Войдите в свой аккаунт",
};

type SearchParams = Promise<{ next?: string | string[] | undefined }>;

export default function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={null}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({ searchParams }: { searchParams: SearchParams }) {
  const { next } = await searchParams;
  return <UnifiedAuthForm mode="signin" nextPath={safeNextPath(next)} />;
}
