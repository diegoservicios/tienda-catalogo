import { timingSafeEqual } from "node:crypto";
import { sendPendingEmails } from "@/modules/email/notify";
import { expireOffersSafe } from "@/modules/sales/offers";

/** Correos automáticos: recordatorios de pago, avisos de existencia y reintentos de avisos de pedidos (Vercel Cron) */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || auth.length !== expected.length || !timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return new Response("No autorizado", { status: 401 });
  }
  const ofertas = await expireOffersSafe();
  return Response.json({ ...(await sendPendingEmails()), ofertasTerminadas: ofertas });
}
