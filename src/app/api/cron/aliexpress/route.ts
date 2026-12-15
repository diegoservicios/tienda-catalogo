import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { notifyBackInStockSafe } from "@/modules/email/notify";
import { aeConnected, refreshSupplierOrder } from "@/modules/aliexpress/fulfill";
import { syncAliExpress } from "@/modules/aliexpress/importer";

/** Revisión periódica: existencia/costo de productos y rastreo de pedidos en AliExpress (Vercel Cron, Etapa 10) */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || auth.length !== expected.length || !timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return new Response("No autorizado", { status: 401 });
  }
  if (!(await aeConnected())) return Response.json({ skipped: "AliExpress no conectado" });
  const sync = await syncAliExpress(25);
  const open = await db.supplierOrder.findMany({
    where: { externalOrderId: { not: null }, fulfillment: { origin: "ALIEXPRESS", status: { in: ["AWAITING_SUPPLIER", "NEEDS_MANUAL_ACTION"] } } },
    take: 20,
  });
  let tracked = 0;
  for (const so of open) {
    const r = await refreshSupplierOrder(so.fulfillmentOrderId).catch(() => null);
    if (r?.shipped) tracked++;
  }
  await notifyBackInStockSafe();
  return Response.json({ productos: sync.checked, cambios: sync.changes.length, pedidosRevisados: open.length, conGuia: tracked });
}
