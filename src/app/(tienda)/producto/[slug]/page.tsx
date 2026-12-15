import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CreditCard, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { getProduct, getRelated } from "@/modules/catalog/repository";
import { getCategory } from "@/modules/catalog/categories";
import { formatMXN } from "@/lib/format";
import { ProductImage } from "@/components/ProductImage";
import { ProductCard } from "@/components/ProductCard";
import { PurchaseBox } from "@/components/PurchaseBox";
import { ReviewsSection } from "@/components/reviews/ReviewsSection";
import { Stars } from "@/components/reviews/Stars";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  return p ? { title: p.title, description: `${p.title}. SKU ${p.sku}. ${formatMXN(p.price)} IVA incluido.` } : {};
}

export default async function ProductPage({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const product = await getProduct((await params).slug);
  const sp = await searchParams;
  if (!product) notFound();
  const [related, cat] = [await getRelated(product), getCategory(product.category)];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav className="text-sm text-muted" aria-label="Ruta">
        <Link href="/" className="hover:underline">Inicio</Link> /{" "}
        <Link href={`/productos?categoria=${product.category}`} className="hover:underline">{cat?.name}</Link> /{" "}
        <span className="text-ink">{product.sku}</span>
      </nav>

      <div data-fly-root className="mt-6 grid gap-10 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="glass animate-pop rounded-[2rem] p-2"><ProductImage product={product} className="aspect-square rounded-3xl bg-white" /></div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-5 gap-2">
              {product.images.map((_, i) => (
                <ProductImage key={i} product={product} index={i} className="glass aspect-square rounded-xl p-1 transition duration-300 hover:-translate-y-0.5 hover:scale-105" />
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted">{product.brand ?? "Refacción"}</p>
          <h1 className="mt-1 animate-fade-up font-display text-4xl font-bold leading-tight text-navy-900">{product.title}</h1>
          {product.ratingCount > 0 && product.ratingAvg != null && (
            <a href="#resenas" className="mt-2 inline-flex items-center gap-2 text-sm hover:underline">
              <Stars value={product.ratingAvg} /> <strong className="tabular-nums">{product.ratingAvg.toFixed(1)}</strong>
              <span className="text-muted">({product.ratingCount} reseña{product.ratingCount === 1 ? "" : "s"})</span>
            </a>
          )}
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div><dt className="inline text-muted">SKU: </dt><dd className="inline font-semibold">{product.sku}</dd></div>
            {product.partNumbers.length > 0 && (
              <div><dt className="inline text-muted">No. de parte: </dt><dd className="inline font-semibold">{product.partNumbers.join(", ")}</dd></div>
            )}
          </dl>

          <div className="glass ring-glow mt-6 rounded-3xl p-5">
            <PurchaseBox product={product} />

            <ul className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
              <li className="flex gap-2"><Truck className="size-4 shrink-0 text-sky-brand" /> Elige paquetería y precio de envío al pagar.</li>
              <li className="flex gap-2"><CreditCard className="size-4 shrink-0 text-sky-brand" /> Tarjeta de crédito o débito, OXXO o transferencia SPEI.</li>
              <li className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-sky-brand" /> Pago procesado de forma segura por Mercado Pago.</li>
            </ul>
          </div>

          <div className="mt-6 rounded-3xl bg-gradient-to-br from-sky-brand-50/90 to-white/60 p-5 text-sm ring-1 ring-white backdrop-blur-xl">
            <h2 className="flex items-center gap-2 font-semibold text-sky-brand"><PackageCheck className="size-5" /> Verifica la compatibilidad</h2>
            {product.compatibleModels.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {product.compatibleModels.map((m) => <li key={m} className="rounded-md bg-white px-2 py-1 font-mono text-xs">{m}</li>)}
              </ul>
            ) : (
              <p className="mt-2 text-ink/80">
                Compara el número de parte con el de tu pieza original o con la etiqueta de tu aparato. ¿Dudas?{" "}
                <Link href="/contacto" className="font-semibold text-sky-brand hover:underline">Escríbenos antes de comprar</Link>.
              </p>
            )}
          </div>
        </div>
      </div>

      <section className="mt-12 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase">Descripción</h2>
          {product.description ? (
            <p className="mt-3 whitespace-pre-line leading-relaxed text-ink/90">{product.description}</p>
          ) : (
            <p className="mt-3 text-muted">La descripción completa se importará desde tu publicación de Mercado Libre.</p>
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

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-2xl font-bold uppercase">Productos relacionados</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
