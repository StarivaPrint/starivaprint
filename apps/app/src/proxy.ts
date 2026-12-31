import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

import { DASHBOARD_PATH_HEADER, loginPath } from "./auth/redirect";

export async function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);

  // THIS IS NOT SECURE!
  // This is the recommended approach to optimistically redirect users
  // We recommend handling auth checks in each page/route
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (!sessionCookie) {
    return NextResponse.redirect(new URL(loginPath(next), request.url));
  }

  // Overwrite any incoming value with the path for this request.
  const headers = new Headers(request.headers);
  headers.set(DASHBOARD_PATH_HEADER, next);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|auth|favicon.ico).*)"],
};
