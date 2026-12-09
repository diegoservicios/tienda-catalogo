/**
 * Valores iniciales de la empresa. Los campos en null se muestran como "Por completar".
 * Se editan en /admin/configuracion y se guardan en la tabla Setting (key = "company").
 */
export interface CompanySettings {
  name: string;
  tagline: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  whatsapp: string | null; // solo dígitos con lada, p.ej. 529931234567
  email: string | null;
  hours: string | null;
  social: { facebook: string | null; instagram: string | null; tiktok: string | null; youtube: string | null };
  warehousePostalCode: string;
}

export const DEFAULT_COMPANY: CompanySettings = {
  name: "Servicios Especializados",
  tagline: "Refrigeración, lavadoras y electrodomésticos",
  description: null,
  address: null,
  phone: null,
  whatsapp: null,
  email: null,
  hours: null,
  social: { facebook: null, instagram: null, tiktok: null, youtube: null },
  warehousePostalCode: "86000",
};

export const POLICY_PAGES = [
  { slug: "aviso-de-privacidad", title: "Aviso de privacidad" },
  { slug: "terminos-y-condiciones", title: "Términos y condiciones" },
  { slug: "politica-de-envios", title: "Política de envíos" },
  { slug: "politica-de-devoluciones", title: "Política de devoluciones" },
  { slug: "garantias", title: "Garantías" },
] as const;
