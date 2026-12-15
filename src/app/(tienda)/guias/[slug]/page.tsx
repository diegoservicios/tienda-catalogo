import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site";
import { getCategory } from "@/modules/catalog/categories";
import { listProducts } from "@/modules/catalog/repository";
import { ProductCard } from "@/components/ProductCard";
import { GuideBody } from "@/components/GuideBody";

export const dynamic = "force-dynamic";
type Params = Promise<{ slug: string }>;

const getGuide = (slug: string) => db.repairGuide.findFirst({ where: { slug, published: true } });

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const g = await getGuide((await params).slug);
  if (!g) return {};
  return { title: g.title, description: g.summary, alternates: { canonical: `/guias/${g.slug}` }, openGraph: { title: g.title, description: g.summary, type: "article" } };
}

export default async function GuiaPage({ params }: { params: Params }) {
  const g = await getGuide((await params).slug);
  if (!g) notFound();
  const cat = g.category ? getCategory(g.category) : undefined;
  const all = await listProducts();
  const wanted = new Set(g.productSkus.map((s) => s.toUpperCase()));
  const picked = all.filter((p) => p.variants.some((v) => wanted.has(v.sku.toUpperCase())));
  const products = picked.length ? picked : cat ? all.filter((p) => p.category === cat.slug && p.stock > 0).slice(0, 4) : [];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    description: g.summary,
    dateModified: g.updatedAt.toISOString(),
    datePublished: g.createdAt.toISOString(),
    mainEntityOfPage: `${siteUrl()}/guias/${g.slug}`,
  };

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav className="text-sm text-muted" aria-label="Ruta">
        <Link href="/guias" className="hover:underline">Guías</Link>{cat && <> / <span>{cat.name}</span></>}
      </nav>
      <h1 className="mt-3 font-display text-4xl font-bold leading-tight text-navy-900">{g.title}</h1>
      <p className="mt-3 text-lg text-muted">{g.summary}</p>
      <div className="mt-8"><GuideBody body={g.body} /></div>

      <p className="mt-8 rounded-2xl bg-alert-50 p-4 text-sm text-alert">
        Antes de revisar cualquier pieza, desconecta el aparato de la corriente (y cierra el gas o el agua si aplica). Si no te sientes seguro, busca a un técnico.
      </p>

      {products.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold uppercase">Piezas para esta reparación</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3">
            {products.slice(0, 6).map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
      <p className="mt-10 text-sm">
        ¿No sabes qué pieza necesitas? <Link href="/cotizacion" className="font-semibold text-sky-brand hover:underline">Pide una cotización</Link> o <Link href="/contacto" className="font-semibold text-sky-brand hover:underline">escríbenos</Link>.
      </p>
    </article>
  );
}
