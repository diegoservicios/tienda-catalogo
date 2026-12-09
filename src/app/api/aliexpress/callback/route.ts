import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { finishAeAuth } from "@/modules/aliexpress/oauth";

/** Regreso de la autorización de AliExpress (cuando ALIEXPRESS_REDIRECT_URI apunta a esta tienda) */
export async function GET(req: Request) {
  const me = await getCurrentUser();
  const url = new URL(req.url);
  const back = new URL("/admin/aliexpress", url);
  if (!me || me.role !== "ADMIN") return NextResponse.redirect(new URL("/ingresar?next=/admin/aliexpress", url));
  try {
    await finishAeAuth(url.searchParams.get("code"), url.searchParams.get("state"), me.id);
    back.searchParams.set("ok", "1");
  } catch (e) {
    back.searchParams.set("error", (e as Error).message.slice(0, 200));
  }
  return NextResponse.redirect(back);
}
