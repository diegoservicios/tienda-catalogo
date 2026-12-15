import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Cliente de la API oficial de Skydropx PRO (pro.skydropx.com/es-MX/api-docs).
 * - Token: POST /api/v1/oauth/token (client_credentials), dura 2 h. Límite: 2 solicitudes por segundo.
 * - Cotizar: POST /api/v1/quotations → GET /api/v1/quotations/:id hasta is_completed=true. Las tarifas valen 24 h.
 * - Guía: POST /api/v1/shipments con rate_id (se cobra de tus créditos Skydropx).
 * - Rastreo: GET /api/v1/shipments/tracking?tracking_number=&carrier_name=
 * Las credenciales solo viven en el servidor.
 */

const base = () => (process.env.SKYDROPX_API_URL || "https://api-pro.skydropx.com").replace(/\/+$/, "");

export function skyConfigured() {
  return !!(process.env.SKYDROPX_CLIENT_ID && process.env.SKYDROPX_CLIENT_SECRET);
}

export class SkydropxError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

let cached: { value: string; exp: number } | null = null;
let inflight: Promise<string> | null = null;

async function token(): Promise<string> {
  if (cached && cached.exp > Date.now()) return cached.value;
  if (inflight) return inflight;
  inflight = (async () => {
    const res = await fetch(`${base()}/api/v1/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ client_id: process.env.SKYDROPX_CLIENT_ID, client_secret: process.env.SKYDROPX_CLIENT_SECRET, grant_type: "client_credentials" }),
      cache: "no-store",
    });
    const j = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
    if (!res.ok || !j.access_token) throw new SkydropxError(`Skydropx rechazó las credenciales: ${j.error_description ?? res.status}`, res.status);
    cached = { value: j.access_token, exp: Date.now() + Math.max(60, (j.expires_in ?? 7200) - 300) * 1000 };
    return cached.value;
  })().finally(() => (inflight = null));
  return inflight;
}

function errorText(j: unknown, status: number) {
  const o = (j ?? {}) as Record<string, unknown>;
  if (typeof o.error_description === "string") return o.error_description;
  if (typeof o.message === "string") return o.message;
  if (o.errors) return JSON.stringify(o.errors).slice(0, 300);
  if (typeof o.error === "string") return o.error;
  if (status === 429) return "Demasiadas solicitudes a Skydropx; intenta en un momento.";
  return `HTTP ${status}`;
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown, retried = false): Promise<T> {
  if (!skyConfigured()) throw new SkydropxError("Skydropx no está configurado.");
  const res = await fetch(`${base()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (res.status === 401 && !retried) {
    cached = null;
    return call(method, path, body, true);
  }
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new SkydropxError(`Skydropx: ${errorText(j, res.status)}`, res.status);
  return j as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const num = (v: unknown) => (v == null || v === "" ? null : Number(v));

// ───────────── Cotizar ─────────────

export interface SkyArea { postalCode: string; state: string; city: string; neighborhood: string }
export interface Parcel { length: number; width: number; height: number; weight: number }
export interface Rate { id: string; carrierCode: string; carrier: string; service: string; serviceCode: string; total: number; days: number | null }

const area = (a: SkyArea) => ({ country_code: "MX", postal_code: a.postalCode, area_level1: a.state, area_level2: a.city, area_level3: a.neighborhood });

interface RawQuotation {
  id: string;
  is_completed: boolean;
  rates?: { id: string; success?: boolean; provider_name?: string; provider_display_name?: string; provider_service_name?: string; provider_service_code?: string; total?: string | number | null; currency_code?: string | null; days?: number | null; status?: string }[];
}

function readRates(q: RawQuotation): Rate[] {
  return (q.rates ?? [])
    .filter((r) => r.success && num(r.total) && (r.currency_code ?? "MXN") === "MXN")
    .map((r) => ({
      id: r.id,
      carrierCode: r.provider_name ?? "",
      carrier: r.provider_display_name ?? r.provider_name ?? "Paquetería",
      service: r.provider_service_name ?? "",
      serviceCode: r.provider_service_code ?? "",
      total: num(r.total)!,
      days: r.days ?? null,
    }));
}

/** Crea la cotización y espera a que Skydropx termine de juntar tarifas (máx. ~12 s). */
export async function quoteRates(from: SkyArea, to: SkyArea, parcels: Parcel[], carriers: string[] = []) {
  let q = await call<RawQuotation>("POST", "/api/v1/quotations", {
    quotation: { address_from: area(from), address_to: area(to), parcels, ...(carriers.length ? { requested_carriers: carriers } : {}) },
  });
  const deadline = Date.now() + 12_000;
  while (!q.is_completed && Date.now() < deadline) {
    await sleep(1200); // respeta el límite de 2 solicitudes por segundo
    q = await call<RawQuotation>("GET", `/api/v1/quotations/${encodeURIComponent(q.id)}`);
  }
  return { quotationId: q.id, completed: q.is_completed, rates: readRates(q) };
}

// ───────────── Guías ─────────────

export interface SkyContact { name: string; company: string; phone: string; email: string; street: string; reference: string }

export interface ShipmentInfo {
  id: string;
  workflowStatus: string; // pending | in_progress | success | failed…
  total: number | null;
  carrier: string | null;
  trackingNumber: string | null;
  labelUrl: string | null;
  trackingUrl: string | null;
  trackingStatus: string | null;
  error: string | null;
}

interface RawShipment {
  data: { id: string; attributes: { workflow_status?: string; total?: string | null; carrier_name?: string | null; master_tracking_number?: string | null; error_detail?: { error_message?: string | null; error_message_detail?: string | null } | null } };
  included?: { type: string; attributes: { tracking_number?: string | number | null; label_url?: string | null; tracking_url_provider?: string | null; tracking_status?: string | null } }[];
}

function readShipment(j: RawShipment): ShipmentInfo {
  const a = j.data.attributes;
  const pkg = (j.included ?? []).find((i) => i.type === "package" || i.type === "packages")?.attributes;
  const err = a.error_detail ? [a.error_detail.error_message, a.error_detail.error_message_detail].filter(Boolean).join(" · ") : "";
  return {
    id: j.data.id,
    workflowStatus: a.workflow_status ?? "pending",
    total: num(a.total),
    carrier: a.carrier_name ?? null,
    trackingNumber: (pkg?.tracking_number ?? a.master_tracking_number ?? null)?.toString() || null,
    labelUrl: pkg?.label_url || null,
    trackingUrl: pkg?.tracking_url_provider || null,
    trackingStatus: pkg?.tracking_status ?? null,
    error: err || null,
  };
}

const cut = (s: string, n: number) => s.replace(/\s+/g, " ").trim().slice(0, n);

export async function createShipment(input: {
  rateId: string;
  from: SkyContact;
  to: SkyContact;
  declaredValue?: number;
  packages?: number; // uno por paquete cotizado
  consignmentNote?: string | null;
  packageType?: string | null;
  printingFormat?: "standard" | "thermal";
}) {
  const contact = (c: SkyContact, refMax: number) => ({
    name: cut(c.name, 30), company: cut(c.company || c.name, 60), phone: c.phone.replace(/\D/g, "").slice(-10), email: c.email,
    street1: cut(c.street, 45), reference: cut(c.reference || "Sin referencias", refMax),
  });
  const j = await call<RawShipment>("POST", "/api/v1/shipments/", {
    shipment: {
      rate_id: input.rateId,
      unique_shipment: true, // reintentos con el mismo rate_id no crean otra guía
      printing_format: input.printingFormat ?? "standard",
      address_from: contact(input.from, 30),
      address_to: contact(input.to, 40),
      packages: Array.from({ length: Math.max(1, input.packages ?? 1) }, (_, i) => ({
        package_number: String(i + 1),
        ...(input.consignmentNote ? { consignment_note: input.consignmentNote } : {}),
        ...(input.packageType ? { package_type: input.packageType } : {}),
      })),
    },
  });
  return readShipment(j);
}

export async function getShipment(id: string) {
  return readShipment(await call<RawShipment>("GET", `/api/v1/shipments/${encodeURIComponent(id)}`));
}

export async function cancelShipment(id: string, reason: string) {
  return call<{ success?: boolean; status?: string }>("POST", `/api/v1/shipments/${encodeURIComponent(id)}/cancellations`, { reason, shipment_id: id });
}

export interface TrackEvent { status: string; description: string; location: string | null; date: Date }

export async function tracking(trackingNumber: string, carrier: string): Promise<TrackEvent[]> {
  const qs = new URLSearchParams({ tracking_number: trackingNumber, carrier_name: carrier });
  try {
    const j = await call<{ data?: { attributes?: { status?: string; description?: string; event_description?: string; location?: string; date?: string } }[] }>("GET", `/api/v1/shipments/tracking?${qs}`);
    return (j.data ?? [])
      .map((e) => e.attributes ?? {})
      .filter((a) => a.status && a.date)
      .map((a) => ({ status: a.status!, description: a.event_description || a.description || a.status!, location: a.location || null, date: new Date(a.date!) }))
      .filter((e) => !Number.isNaN(e.date.getTime()));
  } catch (e) {
    if (e instanceof SkydropxError && e.status === 404) return []; // aún sin eventos
    throw e;
  }
}

/** Webhooks de Skydropx con firma HMAC-SHA512 (hex en minúsculas) del cuerpo crudo: "Authorization: HMAC <firma>" */
export function verifyWebhook(rawBody: string, header: string | null, secret: string) {
  if (!header) return false;
  const sig = header.replace(/^HMAC\s+/i, "").trim().toLowerCase();
  const expected = createHmac("sha512", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
