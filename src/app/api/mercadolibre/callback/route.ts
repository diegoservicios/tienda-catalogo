import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { finishAuth } from "@/modules/mercadolibre/oauth";

/** Dirección de regreso registrada en la app de ML (cuando la tienda ya está publicada con https) */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (q: string) => NextResponse.redirect(new URL(`/admin/mercadolibre?${q}`, url.origin));
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.redirect(new URL("/ingresar?next=/admin/mercadolibre", url.origin));
  if (url.searchParams.get("error")) return back("error=" + encodeURIComponent("Autorización cancelada en Mercado Libre."));
  try {
    await finishAuth(url.searchParams.get("code"), url.searchParams.get("state"), user.id);
    return back("ok=conectado");
  } catch (e) {
    return back("error=" + encodeURIComponent((e as Error).message));
  }
}
