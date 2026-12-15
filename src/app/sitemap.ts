import type { MetadataRoute } from "next";
import { listProducts } from "@/modules/catalog/repository";
import { CATEGORIES } from "@/modules/catalog/categories";
import { POLICY_PAGES } from "@/lib/settings-defaults";
import { siteUrl } from "@/lib/site";

// Se arma en cada visita: al compilar en Vercel no hay acceso a la base de datos
export const dynamic = "force-dynamic";

/** Mapa del sitio para Google: portada, categorías, cada producto y políticas */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const products = await listProducts();
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/productos`, changeFrequency: "daily", priority: 0.9 },
    ...CATEGORIES.map((c) => ({ url: `${base}/productos?categoria=${c.slug}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...products.map((p) => ({
      url: `${base}/producto/${p.slug}`,
      changeFrequency: "weekly" as const,
      priority: p.stock > 0 ? 0.7 : 0.4,
      ...(p.images.length ? { images: p.images.slice(0, 5).map((i) => (/^https?:/.test(i) ? i : `${base}${i}`)) } : {}),
    })),
    { url: `${base}/contacto`, changeFrequency: "monthly", priority: 0.5 },
    ...POLICY_PAGES.map((p) => ({ url: `${base}/politicas/${p.slug}`, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
