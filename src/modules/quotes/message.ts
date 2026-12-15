import { formatMXN } from "@/lib/format";

export type QuoteLineInput = { sku: string; title: string; price: number; qty: number };

type QuoteMessageInput = {
  folio: string;
  name: string;
  phone: string;
  appliance?: string | null;
  postalCode?: string | null;
  notes?: string | null;
  items: QuoteLineInput[];
  /** Piezas de la lista que ya no estaban disponibles al enviar */
  omitted?: number;
};

export const formatFolio = (n: number) => `COT-${String(n).padStart(4, "0")}`;

export const quoteTotal = (items: QuoteLineInput[]) =>
  Math.round(items.reduce((sum, l) => sum + l.price * l.qty, 0) * 100) / 100;

/** Texto que el cliente manda por WhatsApp al negocio */
export function buildQuoteMessage(q: QuoteMessageInput): string {
  const lines = q.items.map(
    (l) => `• ${l.qty} × ${l.title} — ${l.sku} — ${formatMXN(l.price)}${l.qty > 1 ? " c/u" : ""}`,
  );
  const who = [
    `Nombre: ${q.name}`,
    `Tel: ${q.phone}`,
    q.appliance && `Aparato: ${q.appliance}`,
    q.postalCode && `C.P. ${q.postalCode}`,
  ].filter(Boolean);

  return [
    `Hola, quiero cotizar (folio ${q.folio}):`,
    ...lines,
    `Total aprox.: ${formatMXN(quoteTotal(q.items))} (IVA incluido, sin envío)`,
    ...(q.omitted
      ? [q.omitted === 1 ? "(1 pieza de mi lista ya no aparece disponible)" : `(${q.omitted} piezas de mi lista ya no aparecen disponibles)`]
      : []),
    who.join(" · "),
    ...(q.notes ? [`Comentarios: ${q.notes}`] : []),
  ].join("\n");
}

/** Enlace de chat directo de WhatsApp con el texto ya escrito */
export const whatsappUrl = (number: string, text: string) =>
  `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

/** Pregunta del cliente sobre un producto, ya escrita para WhatsApp */
export function productQuestion(p: { title: string; sku: string }, url: string): string {
  return [
    `Hola, me interesa esta pieza: ${p.title} (SKU ${p.sku}).`,
    "¿Le queda a mi aparato? Marca: ___  Modelo: ___",
    url,
  ].join("\n");
}

/** Número del cliente para wa.me: a uno mexicano de 10 dígitos le antepone la lada 52 */
export function customerWhatsapp(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `52${digits}` : digits;
}
