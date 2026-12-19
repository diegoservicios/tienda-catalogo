import { timingSafeEqual } from "node:crypto";
import { regenerateCatalogPdf } from "@/modules/catalog/book-pdf";

export const maxDuration = 300;

/** Rearma el PDF del catálogo una vez al día (Vercel Cron) */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || auth.length !== expected.length || !timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return new Response("No autorizado", { status: 401 });
  }
  return Response.json(await regenerateCatalogPdf());
}
