import { APP_CONFIG, paths } from "@starivaprint/config";
import { ThemeToggle } from "@starivaprint/ui";
import Link from "next/link";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";

import { getSession } from "~/auth/server";
import { PrintMark } from "~/components/print-mark";
import { PrintGallery } from "./print-gallery";

/**
 * Auth pages are static (prerendered); the "already signed in" check reads
 * the session at request time, so it streams in behind its own boundary
 * instead of holding the forms back.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <main className="auth-shell">
        <div className="print-panel">
          <Link
            href={paths.dashboard.root}
            className="flex w-fit items-center gap-2 text-2xl font-semibold tracking-[-.05em]"
          >
            <PrintMark />
            {APP_CONFIG.name}
          </Link>
          <PrintGallery />
        </div>
        <div className="auth-theme absolute top-8 right-8">
          <ThemeToggle />
        </div>
        <div className="auth-content">
          <div className="w-full max-w-[390px]">{children}</div>
        </div>
      </main>
    </>
  );
}

async function RedirectIfSignedIn() {
  const session = await getSession();
  if (session?.user) redirect(paths.dashboard.root);
  return null;
}
