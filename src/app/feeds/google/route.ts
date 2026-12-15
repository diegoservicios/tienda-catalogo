import { listProducts } from "@/modules/catalog/repository";
import { merchantFeed } from "@/modules/seo/product-data";
import { getCompany } from "@/lib/settings";
import { siteUrl } from "@/lib/site";

/**
 * Lista de productos para Google Merchant Center (pestaña Shopping gratis).
 * En Merchant Center: Productos → Fuentes de datos → Agregar → "Recuperación programada"
 * con la dirección https://TU-DOMINIO/feeds/google
 */
export async function GET() {
  const [products, company] = await Promise.all([listProducts(), getCompany()]);
  return new Response(merchantFeed(products, siteUrl(), company.name), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
