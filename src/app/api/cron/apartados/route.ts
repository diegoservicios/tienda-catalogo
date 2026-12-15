import { timingSafeEqual } from "node:crypto";
import { releaseExpiredReservations } from "@/modules/orders/payments";

/** Libera mercancía apartada de pedidos no pagados. En Vercel se programa con Cron (Etapa 10). */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || auth.length !== expected.length || !timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return new Response("No autorizado", { status: 401 });
  }
  const n = await releaseExpiredReservations();
  return Response.json({ revisados: n });
}
