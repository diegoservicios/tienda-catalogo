export type ProductOrigin = "OWN" | "MERCADOLIBRE" | "ALIEXPRESS";

export type CategoryKey =
  | "refrigeracion"
  | "lavadoras"
  | "estufas-hornos"
  | "microondas"
  | "minisplit"
  | "ventiladores"
  | "cocina"
  | "calefaccion"
  | "electronica"
  | "insumos";

export interface Category {
  slug: CategoryKey;
  name: string;
  short: string;
  description: string;
  /** Sectores de SmartSelling que se agrupan aquí (normalizados a minúsculas) */
  aliases: string[];
}

export interface ProductVariant {
  sku: string;
  title: string | null;
  price: number;
  compareAtPrice?: number;
  /** Oferta por tiempo limitado: cuándo termina (ISO) */
  offerEndsAt?: string;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  /** Variantes activas; sku/price/stock de abajo corresponden a la variante por defecto */
  variants: ProductVariant[];
  sku: string;
  title: string;
  description?: string;
  category: CategoryKey;
  brand?: string;
  /** Todas las marcas del producto (la principal incluida); sirve para el filtro de marca */
  brands?: string[];
  partNumbers: string[];
  compatibleModels: string[];
  price: number; // MXN, IVA incluido
  compareAtPrice?: number;
  stock: number;
  origin: ProductOrigin;
  images: string[];
  featured?: boolean;
  /** Para AliExpress: rango de días de entrega del proveedor */
  supplierEtaDays?: [number, number];
  /** AliExpress: el envío internacional se cobra aparte (false = ya va en el precio) */
  aeShippingSeparate?: boolean;
  /** Reseñas visibles: promedio (1–5) y cuántas */
  ratingAvg?: number;
  ratingCount: number;
}

export interface ProductFilters {
  q?: string;
  category?: string;
  brands?: string[];
  min?: number;
  max?: number;
  inStock?: boolean;
  /** Solo inventario propio con existencia (sale de inmediato) */
  immediate?: boolean;
  sort?: "relevancia" | "precio-asc" | "precio-desc" | "nombre";
}
