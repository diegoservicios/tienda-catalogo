import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyWebhookSignature } from "@/modules/payments/mercadopago";
import { syncPaymentById } from "@/modules/orders/payments";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Avisos de Mercado Pago. Solo se aceptan con firma válida (MERCADOPAGO_WEBHOOK_SECRET).
 * El aviso solo dice "algo cambió": el estado real se consulta a la API de Mercado Pago.
 */
export async function POST(req: Request) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "webhook no configurado" }, { status: 503 });

  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; action?: string; data?: { id?: string | number } };
  const dataId = url.searchParams.get("data.id") ?? (body.data?.id != null ? String(body.data.id) : null);
  const type = url.searchParams.get("type") ?? body.type ?? null;
  const requestId = req.headers.get("x-request-id");

  const valid = verifyWebhookSignature({ xSignature: req.headers.get("x-signature"), xRequestId: requestId, dataId, secret, toleranceSec: 60 * 60 * 24 });
  if (!valid) return NextResponse.json({ error: "firma inválida" }, { status: 401 });
  if (type !== "payment" || !dataId) return NextResponse.json({ ok: true, ignored: true });

  const eventId = `${type}:${dataId}:${requestId ?? body.action ?? ""}`;
  try {
    await db.webhookEvent.create({ data: { provider: "mercadopago", eventId, topic: type, payload: body as Prisma.InputJsonValue } });
  } catch {
    return NextResponse.json({ ok: true, duplicate: true }); // ya procesado
  }

  try {
    await syncPaymentById(dataId);
    await db.webhookEvent.update({ where: { provider_eventId: { provider: "mercadopago", eventId } }, data: { processedAt: new Date() } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    await db.webhookEvent.update({ where: { provider_eventId: { provider: "mercadopago", eventId } }, data: { error: (e as Error).message.slice(0, 500) } });
    // 500 → Mercado Pago reintenta más tarde; se borra el registro para que el reintento se procese
    await db.webhookEvent.delete({ where: { provider_eventId: { provider: "mercadopago", eventId } } }).catch(() => {});
    return NextResponse.json({ error: "reintentar" }, { status: 500 });
  }
}
