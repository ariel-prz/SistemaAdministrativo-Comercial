/**
 * Chequeo optimista de pantallas: sin sesión válida -> /login; rol sin permiso -> su inicio.
 * La autorización real vive en cada ruta de API (requireRole).
 */
import { NextResponse, type NextRequest } from "next/server";
import { canAccess, HOME_BY_ROLE, isProtectedPath } from "@/lib/access";
import { SESSION_COOKIE, verifySession } from "@/server/session";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login") {
    return session ? NextResponse.redirect(new URL(HOME_BY_ROLE[session.role], request.url)) : NextResponse.next();
  }

  if (isProtectedPath(pathname)) {
    if (!session) {
      const url = new URL("/login", request.url);
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
    if (!canAccess(session.role, pathname)) {
      return NextResponse.redirect(new URL(HOME_BY_ROLE[session.role], request.url));
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/pos/:path*", "/admin/:path*"],
};
