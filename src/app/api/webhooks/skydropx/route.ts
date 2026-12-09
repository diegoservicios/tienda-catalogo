import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { verifyWebhook } from "@/modules/shipping/skydropx";
import { handleWebhook } from "@/modules/shipping/service";

/**
 * Notificaciones de Skydropx (Conexiones → Webhooks, autenticación HMAC).
 * Se verifica la firma HMAC-SHA512 del cuerpo crudo; luego solo se usa para saber qué envío consultar a la API.
 */
export async function POST(req: Request) {
  const secret = process.env.SKYDROPX_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook no configurado", { status: 503 });
  const raw = await req.text();
  if (raw.length > 200_000) return new Response("Demasiado grande", { status: 413 });
  if (!verifyWebhook(raw, req.headers.get("authorization"), secret)) return new Response("Firma inválida", { status: 401 });

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }
  const eventId = createHash("sha256").update(raw).digest("hex");
  const topic = ((payload as { data?: { type?: string; attributes?: { status?: string } } }).data?.type ?? "") + ":" + ((payload as { data?: { attributes?: { status?: string } } }).data?.attributes?.status ?? "");
  const exists = await db.webhookEvent.findUnique({ where: { provider_eventId: { provider: "skydropx", eventId } } });
  if (exists?.processedAt) return Response.json({ ok: true, duplicate: true });
  const ev = exists ?? (await db.webhookEvent.create({ data: { provider: "skydropx", eventId, topic: topic.slice(0, 80), payload: payload as object } }));

  try {
    await handleWebhook(payload);
    await db.webhookEvent.update({ where: { id: ev.id }, data: { processedAt: new Date(), error: null } });
    return Response.json({ ok: true });
  } catch (e) {
    await db.webhookEvent.update({ where: { id: ev.id }, data: { error: (e as Error).message.slice(0, 500) } });
    return new Response("Error al procesar", { status: 500 }); // Skydropx reintenta
  }
}
