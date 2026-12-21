import { NextResponse, type NextRequest } from "next/server";

/**
 * Primera barrera del panel: sin cookie de sesión no se carga nada de /admin.
 * El permiso real (STAFF/ADMIN) lo comprueba cada página y cada acción con requireStaff().
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.get("se_session")?.value) {
    const url = new URL("/ingresar", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
