import { describe, expect, it } from "vitest";
import type { Product } from "@/modules/catalog/types";
import { merchantEligible, merchantFeed, merchantItem, productJsonLd } from "./product-data";

const BASE = "https://tienda.example";
const prod = (over: Partial<Product> = {}): Product => ({
  id: "1",
  slug: "motor-ventilador",
  variants: [{ sku: "MV-01", title: null, price: 450, stock: 3 }],
  sku: "MV-01",
  title: "Motor ventilador para refrigerador LG",
  category: "refrigeracion",
  brand: "LG",
  partNumbers: ["EAU63103301"],
  compatibleModels: ["LG LT1000P"],
  price: 450,
  stock: 3,
  origin: "OWN",
  images: ["/media/mv.jpg"],
  ratingCount: 0,
  ...over,
});

describe("productJsonLd", () => {
  it("lleva precio en MXN, existencia, número de parte y URL absoluta de la foto", () => {
    const j = productJsonLd(prod(), BASE);
    expect(j.offers).toMatchObject({ "@type": "Offer", priceCurrency: "MXN", price: "450.00", availability: "https://schema.org/InStock" });
    expect(j.mpn).toBe("EAU63103301");
    expect(j.image).toEqual(["https://tienda.example/media/mv.jpg"]);
    expect(j.url).toBe("https://tienda.example/producto/motor-ventilador");
  });
  it("marca agotado y agrega calificación solo si hay reseñas", () => {
    const j = productJsonLd(prod({ stock: 0, ratingAvg: 4.666, ratingCount: 3 }), BASE);
    expect(j.offers.availability).toBe("https://schema.org/OutOfStock");
    expect(j.aggregateRating).toEqual({ "@type": "AggregateRating", ratingValue: "4.7", reviewCount: 3 });
    expect(productJsonLd(prod(), BASE).aggregateRating).toBeUndefined();
  });
  it("con variantes de distinto precio usa rango de precios", () => {
    const j = productJsonLd(prod({ variants: [{ sku: "A", title: "1", price: 100, stock: 1 }, { sku: "B", title: "2", price: 300, stock: 0 }] }), BASE);
    expect(j.offers).toMatchObject({ "@type": "AggregateOffer", lowPrice: "100.00", highPrice: "300.00", offerCount: 2 });
  });
});

describe("Google Merchant", () => {
  it("no manda productos sin foto", () => {
    expect(merchantEligible(prod({ images: [] }))).toBe(false);
    expect(merchantFeed([prod({ images: [] })], BASE, "Tienda")).not.toContain("<item>");
  });
  it("arma la entrada con precio, marca, número de parte y escapa caracteres especiales", () => {
    const x = merchantItem(prod({ title: 'Kit "A" & B <2>' }), BASE);
    expect(x).toContain("<g:price>450.00 MXN</g:price>");
    expect(x).toContain("<g:mpn>EAU63103301</g:mpn>");
    expect(x).toContain("<g:identifier_exists>yes</g:identifier_exists>");
    expect(x).toContain("Kit &quot;A&quot; &amp; B &lt;2&gt;");
    expect(x).toContain("<g:image_link>https://tienda.example/media/mv.jpg</g:image_link>");
  });
  it("con oferta: precio normal y precio rebajado", () => {
    const x = merchantItem(prod({ compareAtPrice: 600 }), BASE);
    expect(x).toContain("<g:price>600.00 MXN</g:price>");
    expect(x).toContain("<g:sale_price>450.00 MXN</g:sale_price>");
  });
  it("importados agotados quedan 'sobre pedido'", () => {
    expect(merchantItem(prod({ origin: "ALIEXPRESS", stock: 0 }), BASE)).toContain("<g:availability>backorder</g:availability>");
  });
});
