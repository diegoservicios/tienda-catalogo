/**
 * Reglas de venta sin dependencias del servidor (para poder probarlas):
 * meses sin intereses, barra de envío gratis, ofertas con fecha y carritos abandonados.
 */

/** "Hasta 6 MSI de $50.00": sólo si hay meses configurados y el precio llega al mínimo */
export function msiOffer(price: number, s: { msiMonths: number | null; msiMinAmount: number }): { months: number; monthly: number } | null {
  if (!s.msiMonths || s.msiMonths < 2 || price < s.msiMinAmount || price <= 0) return null;
  return { months: s.msiMonths, monthly: Math.ceil((price / s.msiMonths) * 100) / 100 };
}

/** Cuánto falta para el envío gratis (sólo cuenta lo que sale de tu almacén) */
export function freeShippingProgress(ownSubtotal: number, freeOver: number | null): { reached: boolean; missing: number; percent: number } | null {
  if (freeOver == null || freeOver <= 0 || ownSubtotal <= 0) return null;
  const missing = Math.max(0, Math.round((freeOver - ownSubtotal) * 100) / 100);
  return { reached: missing === 0, missing, percent: Math.min(100, Math.round((ownSubtotal / freeOver) * 100)) };
}

/** Datos para empezar una oferta: precio nuevo menor al normal y fecha de fin en el futuro */
export function validateOffer(o: { regularPrice: number; offerPrice: number; endsAt: Date; now?: Date }): string | null {
  const now = o.now ?? new Date();
  if (!(o.offerPrice > 0)) return "Escribe el precio de oferta.";
  if (o.offerPrice >= o.regularPrice) return "El precio de oferta debe ser menor que el precio normal.";
  if (Number.isNaN(o.endsAt.getTime()) || o.endsAt <= now) return "La oferta debe terminar en el futuro.";
  if (o.endsAt.getTime() - now.getTime() > 90 * 86_400_000) return "Una oferta puede durar máximo 90 días.";
  return null;
}

/** Tiempo restante de una oferta: "2 d 5 h", "3 h 20 min", "15 min" */
export function timeLeft(endsAt: Date, now = new Date()): string | null {
  const ms = endsAt.getTime() - now.getTime();
  if (ms <= 0) return null;
  const min = Math.floor(ms / 60_000);
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  return `${Math.max(1, m)} min`;
}

/**
 * ¿A este carrito le toca recordatorio? Lleva `hours` sin moverse, no más de 3 días,
 * y la persona no ha hecho un pedido después de su último cambio.
 */
export function abandonedCartDue(c: { updatedAt: Date; items: number; lastOrderAt: Date | null }, hours: number, now = new Date()): boolean {
  if (c.items <= 0) return false;
  const age = now.getTime() - c.updatedAt.getTime();
  if (age < hours * 3_600_000 || age > 3 * 86_400_000) return false;
  return !c.lastOrderAt || c.lastOrderAt < c.updatedAt;
}

/** "Comprados juntos": productos que más veces aparecen en los mismos pedidos, sin el producto base */
export function boughtTogether(baseProductId: string, orders: string[][], limit = 3): string[] {
  const counts = new Map<string, number>();
  for (const products of orders) {
    const set = new Set(products);
    if (!set.has(baseProductId)) continue;
    for (const p of set) if (p !== baseProductId) counts.set(p, (counts.get(p) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([id]) => id);
}

/** Validaciones mínimas de datos fiscales (SAT) */
export const RFC_RE = /^([A-ZÑ&]{3,4})(\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])([A-Z\d]{2})([A\d])$/;

export const TAX_REGIMES: Record<string, string> = {
  "601": "General de Ley Personas Morales",
  "603": "Personas Morales con Fines no Lucrativos",
  "605": "Sueldos y Salarios",
  "606": "Arrendamiento",
  "612": "Personas Físicas con Actividades Empresariales y Profesionales",
  "616": "Sin obligaciones fiscales",
  "621": "Incorporación Fiscal",
  "625": "Actividades Empresariales con ingresos a través de Plataformas Tecnológicas",
  "626": "Régimen Simplificado de Confianza",
};

export const CFDI_USES: Record<string, string> = {
  G01: "Adquisición de mercancías",
  G03: "Gastos en general",
  I08: "Otra maquinaria y equipo",
  S01: "Sin efectos fiscales",
};

export function validateInvoice(d: { rfc: string; legalName: string; taxRegime: string; postalCode: string; cfdiUse: string }): string | null {
  const rfc = d.rfc.trim().toUpperCase();
  if (!RFC_RE.test(rfc)) return "Revisa el RFC (12 caracteres para empresa, 13 para persona física).";
  if (d.legalName.trim().length < 3) return "Escribe tu nombre o razón social como aparece en tu Constancia de Situación Fiscal.";
  if (!TAX_REGIMES[d.taxRegime]) return "Elige tu régimen fiscal.";
  if (!/^\d{5}$/.test(d.postalCode.trim())) return "El código postal fiscal debe tener 5 dígitos.";
  if (!CFDI_USES[d.cfdiUse]) return "Elige el uso del CFDI.";
  // Persona moral (12) vs física (13): régimen coherente
  const moral = rfc.length === 12;
  if (moral && ["605", "606", "612", "616", "621", "625"].includes(d.taxRegime)) return "Ese régimen es de persona física, pero el RFC es de empresa.";
  if (!moral && ["601", "603"].includes(d.taxRegime)) return "Ese régimen es de empresa, pero el RFC es de persona física.";
  return null;
}

export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
