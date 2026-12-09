import { z } from "zod";
import type { QuoteLineInput } from "./message";

export const MAX_QUOTE_LINES = 30;
export const MAX_QUOTE_QTY = 99;

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => v || undefined);

export const quoteInputSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre").max(80),
  phone: z
    .string()
    .trim()
    .refine((v) => {
      const digits = v.replace(/\D/g, "").length;
      return digits >= 8 && digits <= 15;
    }, "Escribe un WhatsApp o teléfono válido")
    .transform((v) => v.replace(/\D/g, "")),
  appliance: optionalText(120),
  postalCode: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{5}$/.test(v), "El código postal debe tener 5 dígitos")
    .transform((v) => v || undefined),
  notes: optionalText(1000),
  items: z
    .array(z.object({ sku: z.string().trim().min(1).max(80), qty: z.number().int().min(1).max(MAX_QUOTE_QTY) }))
    .min(1, "Tu lista de cotización está vacía")
    .max(MAX_QUOTE_LINES, `Máximo ${MAX_QUOTE_LINES} piezas por cotización`),
});

export type QuoteInput = z.input<typeof quoteInputSchema>;

/** Arma las líneas con el precio y título actuales de la base; omite SKU que ya no existen */
export function pickAvailableLines(
  items: { sku: string; qty: number }[],
  found: Map<string, { title: string; price: number }>,
): QuoteLineInput[] {
  return items.flatMap((i) => {
    const p = found.get(i.sku);
    return p ? [{ sku: i.sku, title: p.title, price: p.price, qty: i.qty }] : [];
  });
}

export const QUOTE_STATUSES = ["NEW", "ANSWERED", "WON", "LOST"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  NEW: "Nueva",
  ANSWERED: "Respondida",
  WON: "Ganada",
  LOST: "Perdida",
};

export function parseQuoteStatus(v: unknown): QuoteStatus | null {
  return QUOTE_STATUSES.includes(v as QuoteStatus) ? (v as QuoteStatus) : null;
}
