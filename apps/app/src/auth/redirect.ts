import { paths } from "@starivaprint/config";

const REDIRECT_ORIGIN = "https://redirect.invalid";
export const DASHBOARD_PATH_HEADER = "x-stariva-dashboard-path";

/** Only same-origin absolute paths may be used as post-auth destinations. */
export function safeNextPath(value: string | string[] | undefined) {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path?.startsWith("/") || path.startsWith("//")) {
    return paths.dashboard.root;
  }

  const url = URL.parse(path, REDIRECT_ORIGIN);
  if (!url || url.origin !== REDIRECT_ORIGIN) return paths.dashboard.root;

  const { pathname, search, hash } = url;
  if (
    pathname.startsWith("//") ||
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/auth")
  ) {
    return paths.dashboard.root;
  }
  return pathname + search + hash;
}

export function loginPath(
  next: string | undefined,
): `${typeof paths.auth.login}?${string}` {
  return `${paths.auth.login}?${new URLSearchParams({ next: safeNextPath(next) })}`;
}
