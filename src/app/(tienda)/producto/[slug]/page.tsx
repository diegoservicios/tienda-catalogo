import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CreditCard, Globe2, MessageCircle, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { getCompany, getSalesSettings } from "@/lib/settings";
import { productQuestion, whatsappUrl } from "@/modules/quotes/message";
import { getBoughtTogether, getProduct, getRelated } from "@/modules/catalog/repository";
import { BoughtTogether } from "@/components/BoughtTogether";
import { getCategory } from "@/modules/catalog/categories";
import { formatMXN } from "@/lib/format";
import { ProductGallery } from "@/components/ProductGallery";
import { decodeEntities } from "@/modules/catalog/html-text";
import { ProductCard } from "@/components/ProductCard";
import { PurchaseBox } from "@/components/PurchaseBox";
import { ReviewsSection } from "@/components/reviews/ReviewsSection";
import { Stars } from "@/components/reviews/Stars";
import { productJsonLd } from "@/modules/seo/product-data";
import { siteUrl } from "@/lib/site";
import { TrackViewItem } from "@/components/analytics/TrackEvents";
import { CompatChecker } from "@/components/CompatChecker";
import { FavoriteButton } from "@/components/FavoriteButton";
import { TrustBadges } from "@/components/TrustBadges";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const SOLD_STATES = ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED"] as const;

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return {};
  const description = `${p.title}${p.partNumbers[0] ? ` (No. de parte ${p.partNumbers[0]})` : ""}. ${formatMXN(p.price)} IVA incluido. Envío a todo México.`;
  return {
    title: p.title,
    description,
    alternates: { canonical: `/producto/${p.slug}` },
    openGraph: { title: p.title, description, url: `/producto/${p.slug}`, ...(p.images[0] ? { images: [p.images[0]] } : {}) },
  };
}

export default async function ProductPage({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const product = await getProduct((await params).slug);
  const sp = await searchParams;
  if (!product) notFound();
  const me = await getCurrentUser();
  const [related, company, fav, sold, sales, together] = await Promise.all([
    getRelated(product),
    getCompany(),
    me ? db.favorite.findUnique({ where: { userId_productId: { userId: me.id, productId: product.id } } }) : null,
    db.orderItem.aggregate({ where: { variant: { productId: product.id }, order: { status: { in: [...SOLD_STATES] } } }, _sum: { quantity: true } }),
    getSalesSettings(),
    getBoughtTogether(product),
  ]);
  const cat = getCategory(product.category);
  const askUrl = company.whatsapp ? whatsappUrl(company.whatsapp, productQuestion(product, `${siteUrl()}/producto/${product.slug}`)) : "/contacto";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <TrackViewItem item={{ sku: product.sku, title: product.title, price: product.price }} />
      {/* Ficha para Google (precio, existencia, reseñas) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product, siteUrl())).replace(/</g, "\\u003c") }}
      />
      <nav className="text-sm text-muted" aria-label="Ruta">
        <Link href="/" className="hover:underline">Inicio</Link> /{" "}
        <Link href={`/productos?categoria=${product.category}`} className="hover:underline">{cat?.name}</Link> /{" "}
        <span className="text-ink">{product.sku}</span>
      </nav>

      <div data-fly-root className="mt-6 grid gap-10 lg:grid-cols-2">
        <ProductGallery product={product} />

        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted">{product.brands?.join(" · ") || product.brand || "Refacción"}</p>
          <h1 className="mt-1 animate-fade-up font-display text-4xl font-bold leading-tight text-navy-900">{product.title}</h1>
          {product.ratingCount > 0 && product.ratingAvg != null && (
            <a href="#resenas" className="mt-2 inline-flex items-center gap-2 text-sm hover:underline">
              <Stars value={product.ratingAvg} /> <strong className="tabular-nums">{product.ratingAvg.toFixed(1)}</strong>
              <span className="text-muted">({product.ratingCount} reseña{product.ratingCount === 1 ? "" : "s"})</span>
            </a>
          )}
          <div className="mt-3"><FavoriteButton productId={product.id} slug={product.slug} initial={!!fav} /></div>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div><dt className="inline text-muted">SKU: </dt><dd className="inline font-semibold">{product.sku}</dd></div>
            {product.partNumbers.length > 0 && (
              <div><dt className="inline text-muted">No. de parte: </dt><dd className="inline font-semibold">{product.partNumbers.join(", ")}</dd></div>
            )}
          </dl>

          <div className="glass ring-glow mt-6 rounded-3xl p-5">
            <PurchaseBox product={product} signedIn={!!me} msi={sales} />

            <ul className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
              {product.origin === "ALIEXPRESS" ? (
                <li className="flex gap-2">
                  <Globe2 className="size-4 shrink-0 text-amber-600" />
                  <span>
                    Se pide al proveedor cuando pagas. Antes de comprar, revisa la{" "}
                    <Link href="/politicas/politica-de-devoluciones" className="font-semibold text-sky-brand hover:underline">política de devoluciones de importados</Link>.
                  </span>
                </li>
              ) : (
                <li className="flex gap-2"><Truck className="size-4 shrink-0 text-sky-brand" /> Elige paquetería y precio de envío al pagar.</li>
              )}
              <li className="flex gap-2"><CreditCard className="size-4 shrink-0 text-sky-brand" /> Tarjeta de crédito o débito, OXXO o transferencia SPEI.</li>
              <li className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-sky-brand" /> Pago procesado de forma segura por Mercado Pago.</li>
            </ul>
          </div>

          <div className="mt-6 rounded-3xl bg-gradient-to-br from-sky-brand-50/90 to-white/60 p-5 text-sm ring-1 ring-white backdrop-blur-xl">
            <h2 className="flex items-center gap-2 font-semibold text-sky-brand"><PackageCheck className="size-5" /> ¿Le queda a mi aparato?</h2>
            <CompatChecker models={product.compatibleModels} partNumbers={product.partNumbers} />
            {product.compatibleModels.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {product.compatibleModels.map((m) => <li key={m} className="rounded-md bg-white px-2 py-1 font-mono text-xs">{m}</li>)}
              </ul>
            ) : (
              <p className="mt-2 text-ink/80">Compara el número de parte con el de tu pieza original o con la etiqueta de tu aparato.</p>
            )}
            {product.compatibleModels.length > 0 && <p className="mt-1 text-xs text-muted">Modelos compatibles conocidos.</p>}
            <a
              href={askUrl}
              target={company.whatsapp ? "_blank" : undefined}
              rel="noopener noreferrer"
              className="press mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-3 font-semibold text-white shadow-lg shadow-[#25D366]/30 hover:-translate-y-0.5 hover:brightness-105 sm:w-auto"
            >
              <MessageCircle className="size-5" /> ¿Dudas? Pregúntanos por WhatsApp
            </a>
          </div>
          <div className="mt-6"><TrustBadges sold={sold._sum.quantity ?? 0} /></div>
        </div>
      </div>

      <section className="mt-12 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase">Descripción</h2>
          {product.description ? (
            <p className="mt-3 whitespace-pre-line leading-relaxed text-ink/90">{decodeEntities(product.description)}</p>
          ) : (
            <p className="mt-3 text-muted">Compara el número de parte y las medidas con tu pieza original. Si tienes dudas, mándanos una foto por WhatsApp y te confirmamos si le queda a tu aparato.</p>
          )}
        </div>
      </section>

      <ReviewsSection
        productId={product.id}
        slug={product.slug}
        page={Number(sp.resenas) || 1}
        videoOnly={sp.video === "1"}
        thanks={sp.gracias === "1"}
      />

      {together.length > 0 && <BoughtTogether base={product} items={together} />}

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-2xl font-bold uppercase">Te puede servir también</h2>
          <p className="mt-1 text-sm text-muted">Piezas para el mismo aparato o de la misma línea.</p>
          <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
