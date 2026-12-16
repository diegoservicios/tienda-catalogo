import "server-only";
import { cache } from "react";
import { db } from "./db";
import { DEFAULT_BOXES, type BoxType } from "@/modules/shipping/packing";
import { DEFAULT_COMPANY, type CompanySettings } from "./settings-defaults";

export { DEFAULT_COMPANY, POLICY_PAGES, type CompanySettings } from "./settings-defaults";

export const getCompany = cache(async (): Promise<CompanySettings> => {
  const row = await db.setting.findUnique({ where: { key: "company" } });
  const v = (row?.value ?? {}) as Partial<CompanySettings>;
  return { ...DEFAULT_COMPANY, ...v, social: { ...DEFAULT_COMPANY.social, ...(v.social ?? {}) } };
});

/** Envío provisional (hasta conectar Skydropx en la Etapa 9). Sin tarifa capturada, no se puede elegir envío. */
interface ShippingSettings {
  flatRate: number | null; // precio del envío estándar (IVA incluido)
  freeOver: number | null; // envío gratis a partir de este subtotal
  etaText: string | null; // ej. "3 a 6 días hábiles"
  pickupEnabled: boolean;
  pickupInstructions: string | null;
  reservationMinutes: number; // tiempo que se aparta el stock mientras se paga
}

const DEFAULT_SHIPPING: ShippingSettings = {
  flatRate: null,
  freeOver: null,
  etaText: null,
  pickupEnabled: false,
  pickupInstructions: null,
  reservationMinutes: 60,
};

export const getShipping = cache(async (): Promise<ShippingSettings> => {
  const row = await db.setting.findUnique({ where: { key: "shipping" } });
  return { ...DEFAULT_SHIPPING, ...((row?.value ?? {}) as Partial<ShippingSettings>) };
});

/** Paquetería (Skydropx). Todo editable en el panel; sin remitente ni caja capturados no se cotiza. */
export interface SkydropxSettings {
  enabled: boolean;
  origin: {
    name: string; // quien envía (máx. 30)
    company: string;
    phone: string;
    email: string;
    street: string; // calle y número (máx. 45)
    neighborhood: string;
    city: string;
    state: string;
    postalCode: string;
    reference: string; // máx. 30
  } | null;
  boxes: BoxType[]; // tipos de empaque (el cálculo elige el más chico donde cabe el pedido)
  /** @deprecated caja única anterior; se convierte en un empaque al leer */
  box?: { lengthCm: number; widthCm: number; heightCm: number } | null;
  packagingWeightG?: number;
  defaultItemWeightG: number | null; // para productos sin peso capturado (vacío = no se cotiza)
  markupPercent: number; // se suma a la tarifa de la paquetería
  markupFixed: number; // $ por envío (empaque, manejo)
  carriers: string[]; // vacío = todas las de tu cuenta
  maxOptions: number;
  consignmentNote: string | null; // código Carta Porte del contenido
  packageType: string | null; // código de empaque (p. ej. caja de cartón)
  printingFormat: "standard" | "thermal";
}

const DEFAULT_SKYDROPX: SkydropxSettings = {
  enabled: false,
  origin: null,
  boxes: [], // vacío = DEFAULT_BOXES (ver withBoxes)
  defaultItemWeightG: null,
  markupPercent: 0,
  markupFixed: 0,
  carriers: [],
  maxOptions: 4,
  consignmentNote: null,
  packageType: null,
  printingFormat: "standard",
};

export const getSkydropxSettings = cache(async (): Promise<SkydropxSettings> => {
  const row = await db.setting.findUnique({ where: { key: "skydropx" } });
  return withBoxes({ ...DEFAULT_SKYDROPX, ...((row?.value ?? {}) as Partial<SkydropxSettings>) });
});

/** Configuraciones guardadas antes de los tipos de empaque: la caja estándar se vuelve un empaque más. */
function withBoxes(s: SkydropxSettings): SkydropxSettings {
  if (Array.isArray(s.boxes) && s.boxes.length) return s;
  if (s.box) {
    const legacy: BoxType = { id: "estandar", name: "Caja estándar", ...s.box, emptyWeightG: s.packagingWeightG ?? 0, maxWeightG: 30000 };
    return { ...s, boxes: [...DEFAULT_BOXES, legacy] };
  }
  return { ...s, boxes: DEFAULT_BOXES };
}

/** Reglas de precio para productos de AliExpress. Sin margen capturado no se importa. */
interface AliExpressSettings {
  marginPercent: number | null; // sobre costo (producto + envío del proveedor)
  maxIncreasePercent: number; // si el costo sube más que esto, el producto se pausa
  shippingMarkupPercent: number; // recargo sobre el envío que cobra AliExpress (se cobra aparte en el checkout)
  autoReprice: boolean; // al revisar costos, recalcular el precio con el margen cuando AliExpress cambia el costo
}

const DEFAULT_ALIEXPRESS: AliExpressSettings = { marginPercent: null, maxIncreasePercent: 10, shippingMarkupPercent: 5, autoReprice: false };

/** Herramientas de venta: meses sin intereses, carritos abandonados. Todo apagado hasta que el dueño lo active. */
export interface SalesSettings {
  msiMonths: number | null; // meses sin intereses que ofreces en Mercado Pago (null = no se muestran)
  msiMinAmount: number; // monto mínimo para ofrecer MSI
  abandonedCartEnabled: boolean;
  abandonedCartHours: number; // horas sin movimiento antes del recordatorio
  abandonedCartCoupon: string | null; // cupón (ya creado en Cupones) que se incluye en el recordatorio
}

const DEFAULT_SALES: SalesSettings = { msiMonths: null, msiMinAmount: 300, abandonedCartEnabled: false, abandonedCartHours: 2, abandonedCartCoupon: null };

export const getSalesSettings = cache(async (): Promise<SalesSettings> => {
  const row = await db.setting.findUnique({ where: { key: "sales" } });
  return { ...DEFAULT_SALES, ...((row?.value ?? {}) as Partial<SalesSettings>) };
});

export const getAliExpressSettings = cache(async (): Promise<AliExpressSettings> => {
  const row = await db.setting.findUnique({ where: { key: "aliexpress" } });
  return { ...DEFAULT_ALIEXPRESS, ...((row?.value ?? {}) as Partial<AliExpressSettings>) };
});

/** Precio de venta (IVA incluido) = costo × (1 + margen), redondeado hacia arriba al peso */
export const salePrice = (cost: number, marginPercent: number) => Math.ceil(cost * (1 + marginPercent / 100));

export async function getPolicy(slug: string): Promise<string | null> {
  const row = await db.setting.findUnique({ where: { key: `policy:${slug}` } });
  return typeof row?.value === "string" ? row.value : null;
}
