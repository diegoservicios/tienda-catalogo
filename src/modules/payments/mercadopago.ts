import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Mercado Pago · Checkout Pro (REST, sin SDK).
 * Los datos de tarjeta los captura Mercado Pago en su página: nunca pasan por esta tienda.
 * Las credenciales solo existen en el servidor (variables de entorno).
 */

const API = "https://api.mercadopago.com";

/** El token tal como está en Vercel, sin espacios, saltos de línea ni "Bearer" pegados por accidente */
function mpToken() {
  return (process.env.MERCADOPAGO_ACCESS_TOKEN ?? "").trim().replace(/^Bearer\s+/i, "");
}

export function mpConfigured() {
  return !!mpToken();
}

/** URL pública de la tienda (back_urls / notification_url) */
function appUrl() {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

async function mp<T>(path: string, init: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const token = mpToken();
  if (!token) throw new Error("Mercado Pago no está configurado (MERCADOPAGO_ACCESS_TOKEN).");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.idempotencyKey ? { "X-Idempotency-Key": init.idempotencyKey } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (json as { message?: string; error?: string }).message ?? (json as { error?: string }).error ?? res.status;
    // Detalle para diagnóstico en los registros de Vercel (la respuesta de Mercado Pago nunca incluye el token)
    console.error("[mercadopago]", init.method ?? "GET", path.split("?")[0], res.status, JSON.stringify(json).slice(0, 1000));
    throw new Error(`Mercado Pago (${res.status}): ${msg}`);
  }
  return json as T;
}

interface PreferenceInput {
  orderId: string;
  orderNumber: string;
  email: string;
  name?: string;
  items: { sku: string; title: string; quantity: number; unitPrice: number }[];
  shipping: number;
  /** Descuento por cupón: Mercado Pago no acepta renglones negativos, así que los productos van en un solo renglón ya descontado */
  discount?: number;
  expiresAt: Date;
}

export async function createPreference(p: PreferenceInput) {
  const base = appUrl();
  const isHttps = base.startsWith("https://");
  const back = `${base}/pedido/${p.orderId}`;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const items = p.discount && p.discount > 0
    ? [{
        id: "PEDIDO",
        title: `Pedido ${p.orderNumber}: ${p.items.reduce((n, i) => n + i.quantity, 0)} pieza(s), descuento aplicado`.slice(0, 250),
        quantity: 1,
        unit_price: r2(p.items.reduce((n, i) => n + i.unitPrice * i.quantity, 0) - p.discount),
        currency_id: "MXN",
      }]
    : p.items.map((i) => ({
        id: i.sku,
        title: i.title.slice(0, 250),
        quantity: i.quantity,
        unit_price: r2(i.unitPrice),
        currency_id: "MXN",
      }));
  if (p.shipping > 0) items.push({ id: "ENVIO", title: "Envío", quantity: 1, unit_price: p.shipping, currency_id: "MXN" });

  const body = {
    items,
    // Sin "payer": Mercado Pago pide los datos del comprador en su página. Enviar el correo de una
    // cuenta real con credenciales de vendedor de prueba (o viceversa) bloquea el cobro (403 PolicyAgent).
    external_reference: p.orderId,
    back_urls: { success: back, pending: back, failure: back },
    // auto_return y notification_url requieren una dirección pública https (en producción)
    ...(isHttps ? { auto_return: "approved", notification_url: `${base}/api/webhooks/mercadopago?source_news=webhooks` } : {}),
    expires: true,
    expiration_date_to: p.expiresAt.toISOString(),
    // Tiempo para pagar en OXXO / efectivo
    date_of_expiration: new Date(Date.now() + 48 * 3600_000).toISOString(),
    metadata: { order_number: p.orderNumber },
  };
  return mp<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify(body),
    idempotencyKey: `pref-${p.orderId}-${p.expiresAt.getTime()}`,
  });
}

export const checkoutUrl = (preferenceId: string) => `https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=${encodeURIComponent(preferenceId)}`;

export interface MpPayment {
  id: number;
  status: string; // approved | pending | in_process | authorized | rejected | cancelled | refunded | charged_back
  status_detail: string;
  external_reference: string | null;
  transaction_amount: number;
  currency_id: string;
  payment_method_id?: string;
  payment_type_id?: string;
  /** Comisiones que cobró Mercado Pago (mercadopago_fee, etc.) */
  fee_details?: { type?: string; amount: number }[];
  date_of_expiration?: string | null;
  date_approved?: string | null;
}

export const getPayment = (id: string | number) => mp<MpPayment>(`/v1/payments/${encodeURIComponent(String(id))}`);

export async function searchPayments(orderId: string) {
  const q = new URLSearchParams({ external_reference: orderId, sort: "date_created", criteria: "desc" });
  const r = await mp<{ results: MpPayment[] }>(`/v1/payments/search?${q}`);
  return r.results ?? [];
}

/**
 * Valida la firma x-signature de un webhook.
 * Manifiesto oficial: `id:[data.id];request-id:[x-request-id];ts:[ts];` (HMAC-SHA256, hex).
 * data.id alfanumérico se usa en minúsculas; se omiten las partes que no lleguen.
 */
export function verifyWebhookSignature(opts: { xSignature: string | null; xRequestId: string | null; dataId: string | null; secret: string; toleranceSec?: number }) {
  if (!opts.xSignature) return false;
  const parts = Object.fromEntries(opts.xSignature.split(",").map((kv) => kv.trim().split("=", 2) as [string, string]));
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;
  let manifest = "";
  if (opts.dataId) manifest += `id:${/^[a-z0-9]+$/i.test(opts.dataId) ? opts.dataId.toLowerCase() : opts.dataId};`;
  if (opts.xRequestId) manifest += `request-id:${opts.xRequestId};`;
  manifest += `ts:${ts};`;
  const expected = createHmac("sha256", opts.secret).update(manifest).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(v1);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  if (opts.toleranceSec) {
    const tsMs = Number(ts) > 1e12 ? Number(ts) : Number(ts) * 1000;
    if (Math.abs(Date.now() - tsMs) > opts.toleranceSec * 1000) return false;
  }
  return true;
}
