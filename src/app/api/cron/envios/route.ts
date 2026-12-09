import { timingSafeEqual } from "node:crypto";
import { refreshOpenShipments } from "@/modules/shipping/service";

/** Revisión periódica del rastreo de guías Skydropx (respaldo del webhook) y limpieza de cotizaciones viejas */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || auth.length !== expected.length || !timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return new Response("No autorizado", { status: 401 });
  }
  return Response.json(await refreshOpenShipments(20));
}
