"use server";

import { db } from "@/lib/db";
import { overRateLimit } from "@/lib/auth";
import { getCompany } from "@/lib/settings";
import { buildQuoteMessage, formatFolio, quoteTotal, whatsappUrl } from "./message";
import { pickAvailableLines, quoteInputSchema, type QuoteInput } from "./schema";

export type SubmitQuoteResult = { ok: true; folio: string; url: string } | { ok: false; error: string };

const MAX_PER_HOUR = 5;

/** Guarda la cotización con folio y devuelve el enlace de WhatsApp con el mensaje listo */
export async function submitQuoteAction(input: QuoteInput & { website?: string }): Promise<SubmitQuoteResult> {
  // Campo trampa para bots: los humanos no lo ven
  if (input.website) return { ok: false, error: "No se pudo enviar." };

  if (await overRateLimit("quote", 15, 60)) return { ok: false, error: "Recibimos muchas cotizaciones desde tu conexión. Inténtalo en una hora." };
  const parsed = quoteInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const q = parsed.data;

  const company = await getCompany();
  if (!company.whatsapp) return { ok: false, error: "Por ahora no podemos recibir cotizaciones por WhatsApp." };

  const recent = await db.quoteRequest.count({
    where: { phone: q.phone, createdAt: { gte: new Date(Date.now() - 3600_000) } },
  });
  if (recent >= MAX_PER_HOUR) {
    return { ok: false, error: "Ya recibimos tus cotizaciones. Te responderemos pronto por WhatsApp." };
  }

  const variants = await db.variant.findMany({
    where: { sku: { in: q.items.map((i) => i.sku) }, product: { status: "ACTIVE" } },
    select: {
      sku: true,
      title: true,
      price: true,
      product: { select: { title: true, _count: { select: { variants: true } } } },
    },
  });
  const found = new Map(
    variants.map((v) => [
      v.sku,
      {
        title: v.title && v.product._count.variants > 1 ? `${v.product.title} – ${v.title}` : v.product.title,
        price: Number(v.price),
      },
    ]),
  );
  const lines = pickAvailableLines(q.items, found);
  if (lines.length === 0) return { ok: false, error: "Las piezas de tu lista ya no están disponibles." };

  const quote = await db.quoteRequest.create({
    data: {
      name: q.name,
      phone: q.phone,
      appliance: q.appliance ?? null,
      postalCode: q.postalCode ?? null,
      notes: q.notes ?? null,
      total: quoteTotal(lines),
      items: { create: lines.map((l) => ({ sku: l.sku, title: l.title, price: l.price, qty: l.qty })) },
    },
    select: { number: true },
  });

  const folio = formatFolio(quote.number);
  const text = buildQuoteMessage({ folio, name: q.name, phone: q.phone, appliance: q.appliance, postalCode: q.postalCode, notes: q.notes, items: lines, omitted: q.items.length - lines.length });
  return { ok: true, folio, url: whatsappUrl(company.whatsapp, text) };
}
