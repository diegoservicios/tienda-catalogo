import type { Product } from "@/modules/catalog/types";
import { getCategory } from "@/modules/catalog/categories";

/**
 * Datos para Google (sin base de datos, se pueden probar):
 * - productJsonLd: ficha "Product" que Google lee en la página del producto (precio, existencia, reseñas).
 * - merchantItem: una entrada de la lista de productos para Google Merchant Center.
 */

const absolute = (base: string, url: string) => (/^https?:\/\//.test(url) ? url : `${base}${url.startsWith("/") ? "" : "/"}${url}`);
const price2 = (n: number) => n.toFixed(2);

/** Precio más bajo entre variantes */
const fromPrice = (p: Product) => Math.min(...p.variants.map((v) => v.price));

/** Texto limpio y corto para descripciones (Google acepta hasta 5000 caracteres) */
export function plainDescription(p: Product, max = 4900): string {
  const cat = getCategory(p.category)?.name ?? "electrodomésticos";
  const parts = [
    p.description?.trim() || `${p.title}. Refacción para ${cat.toLowerCase()}.`,
    p.partNumbers.length ? `Número de parte: ${p.partNumbers.join(", ")}.` : "",
    p.compatibleModels.length ? `Compatible con: ${p.compatibleModels.slice(0, 30).join(", ")}.` : "",
  ];
  const text = parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function productJsonLd(p: Product, base: string) {
  const url = `${base}/producto/${p.slug}`;
  const low = fromPrice(p);
  const high = Math.max(...p.variants.map((v) => v.price));
  const availability = p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    sku: p.sku,
    ...(p.partNumbers[0] ? { mpn: p.partNumbers[0] } : {}),
    ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
    ...(p.images.length ? { image: p.images.map((i) => absolute(base, i)) } : {}),
    description: plainDescription(p, 1000),
    category: getCategory(p.category)?.name,
    url,
    offers:
      p.variants.length > 1 && high !== low
        ? { "@type": "AggregateOffer", priceCurrency: "MXN", lowPrice: price2(low), highPrice: price2(high), offerCount: p.variants.length, availability, url }
        : {
            "@type": "Offer",
            priceCurrency: "MXN",
            price: price2(low),
            availability,
            itemCondition: "https://schema.org/NewCondition",
            url,
          },
    ...(p.ratingCount > 0 && p.ratingAvg != null
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.ratingAvg.toFixed(1), reviewCount: p.ratingCount } }
      : {}),
  };
}

/** Google Merchant exige foto real: los productos sin foto no se mandan */
export function merchantEligible(p: Product): boolean {
  return p.images.length > 0 && p.price > 0;
}

const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function merchantItem(p: Product, base: string): string {
  const onSale = !!p.compareAtPrice && p.compareAtPrice > p.price;
  const fields: [string, string | undefined][] = [
    ["g:id", p.sku],
    ["g:title", p.title.slice(0, 150)],
    ["g:description", plainDescription(p)],
    ["g:link", `${base}/producto/${p.slug}`],
    ["g:image_link", absolute(base, p.images[0])],
    ...p.images.slice(1, 10).map((i): [string, string] => ["g:additional_image_link", absolute(base, i)]),
    ["g:availability", p.stock > 0 ? "in_stock" : p.origin === "ALIEXPRESS" ? "backorder" : "out_of_stock"],
    // Con oferta: g:price es el precio normal y g:sale_price el rebajado
    ["g:price", `${price2(onSale ? p.compareAtPrice! : fromPrice(p))} MXN`],
    ["g:sale_price", onSale ? `${price2(p.price)} MXN` : undefined],
    ["g:condition", "new"],
    ["g:brand", p.brand],
    ["g:mpn", p.partNumbers[0]],
    ["g:identifier_exists", p.brand && p.partNumbers[0] ? "yes" : "no"],
    ["g:google_product_category", "Hogar y jardín > Electrodomésticos > Accesorios para electrodomésticos"],
    ["g:product_type", `Refacciones > ${getCategory(p.category)?.name ?? "Otros"}`],
  ];
  const lines = fields.filter(([, v]) => v != null && v !== "").map(([k, v]) => `      <${k}>${xml(v!)}</${k}>`);
  return `    <item>\n${lines.join("\n")}\n    </item>`;
}

export function merchantFeed(products: Product[], base: string, storeName: string): string {
  const items = products.filter(merchantEligible).map((p) => merchantItem(p, base));
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${xml(storeName)}</title>
    <link>${xml(base)}</link>
    <description>Refacciones para electrodomésticos</description>
${items.join("\n")}
  </channel>
</rss>
`;
}
