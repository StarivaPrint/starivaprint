import { paths } from "@starivaprint/config";

/** Only same-origin absolute paths may be used as post-auth destinations. */
export function safeNextPath(value: string | string[] | undefined) {
  const path = Array.isArray(value) ? value[0] : value;
  if (
    !path?.startsWith("/") ||
    path.startsWith("//") ||
    path === "/api" ||
    path.startsWith("/api/") ||
    path.startsWith("/auth")
  ) {
    return paths.dashboard.root;
  }
  return path;
}
