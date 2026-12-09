import Link from "next/link";
import { ArrowRight, BadgeCheck, CreditCard, PackageSearch, Search, ShieldCheck, Truck } from "lucide-react";
import { CATEGORIES } from "@/modules/catalog/categories";
import { countByCategory, getFeatured, listProducts } from "@/modules/catalog/repository";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ProductCard } from "@/components/ProductCard";

export default async function HomePage() {
  const [featured, counts, inStock] = await Promise.all([
    getFeatured(8),
    countByCategory(),
    listProducts({ inStock: true }),
  ]);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 text-white">
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full bg-sky-brand/30 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 right-1/3 size-80 rounded-full bg-alert/25 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 lg:grid-cols-[1.2fr_1fr] lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-medium">
              <BadgeCheck className="size-4" /> Especialistas en refacciones
            </p>
            <h1 className="mt-4 font-display text-5xl font-extrabold uppercase leading-[0.95] sm:text-6xl">
              La pieza exacta para tu<br />
              <span className="text-white/90">refrigerador, lavadora y estufa</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/85">
              Busca por número de parte, modelo del aparato o tipo de pieza. Pagas en línea y te lo enviamos a todo México.
            </p>
            <form action="/productos" className="mt-7 flex max-w-xl overflow-hidden rounded-xl bg-white shadow-xl">
              <label htmlFor="hero-q" className="sr-only">Número de parte o modelo</label>
              <input
                id="hero-q"
                name="q"
                placeholder="Ej. EAU63103301, SCM1110, quemador Mabe…"
                className="flex-1 px-4 py-4 text-ink placeholder:text-muted focus:outline-none"
              />
              <button className="inline-flex items-center gap-2 bg-alert px-5 font-semibold text-white hover:brightness-110">
                <Search className="size-5" /> <span className="hidden sm:inline">Buscar</span>
              </button>
            </form>
          </div>
          <div className="grid grid-cols-2 gap-3 self-center">
            {CATEGORIES.slice(0, 4).map((c) => (
              <Link
                key={c.slug}
                href={`/productos?categoria=${c.slug}`}
                className="group rounded-2xl bg-white/10 p-5 ring-1 ring-white/20 backdrop-blur transition hover:bg-white hover:text-brand-700"
              >
                <CategoryIcon category={c.slug} className="size-10" />
                <p className="mt-3 font-display text-xl font-bold uppercase">{c.short}</p>
                <p className="text-sm opacity-80">{counts[c.slug] ?? 0} productos</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CONFIANZA */}
      <section className="border-b border-line bg-white">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-6 text-sm lg:grid-cols-4">
          {[
            { icon: Truck, t: "Envíos a todo México", d: "Compara paqueterías y precios" },
            { icon: CreditCard, t: "Paga como prefieras", d: "Tarjeta, OXXO o transferencia" },
            { icon: ShieldCheck, t: "Compra protegida", d: "Pagos procesados por Mercado Pago" },
            { icon: PackageSearch, t: "Rastrea tu pedido", d: "Todos tus envíos en un solo lugar" },
          ].map(({ icon: Icon, t, d }) => (
            <li key={t} className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="size-5" /></span>
              <span><strong className="block">{t}</strong><span className="text-muted">{d}</span></span>
            </li>
          ))}
        </ul>
      </section>

      {/* CATEGORÍAS */}
      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-3xl font-bold uppercase">Compra por aparato</h2>
          <Link href="/productos" className="inline-flex items-center gap-1 text-sm font-semibold text-sky-brand hover:underline">
            Ver todo <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              href={`/productos?categoria=${c.slug}`}
              className="group flex flex-col items-center rounded-2xl border border-line bg-white p-5 text-center transition hover:border-brand-500 hover:shadow-md"
            >
              <span className="grid size-16 place-items-center rounded-full bg-brand-50 text-brand-600 transition group-hover:bg-brand-500 group-hover:text-white">
                <CategoryIcon category={c.slug} className="size-8" />
              </span>
              <span className="mt-3 font-semibold">{c.name}</span>
              <span className="text-xs text-muted">{counts[c.slug] ?? 0} productos</span>
            </Link>
          ))}
        </div>
      </section>

      {/* DESTACADOS */}
      {featured.length > 0 && (
        <section className="bg-surface py-14">
          <div className="mx-auto max-w-7xl px-4">
            <h2 className="font-display text-3xl font-bold uppercase">Productos destacados</h2>
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {featured.map((p) => <ProductCard key={p.slug} product={p} />)}
            </div>
          </div>
        </section>
      )}

      {/* BANNER AYUDA */}
      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="grid items-center gap-6 rounded-3xl bg-sky-brand p-8 text-white md:grid-cols-[1fr_auto] md:p-12">
          <div>
            <h2 className="font-display text-3xl font-bold uppercase">¿No encuentras tu refacción?</h2>
            <p className="mt-2 max-w-2xl text-white/90">
              Envíanos la marca, el modelo de tu aparato y una foto de la etiqueta. Te ayudamos a identificar la pieza correcta.
            </p>
          </div>
          <Link href="/contacto" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 font-semibold text-sky-brand hover:bg-sky-brand-50">
            Pedir ayuda <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      {/* DISPONIBLES */}
      {inStock.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-6">
          <h2 className="font-display text-3xl font-bold uppercase">Disponibles para envío inmediato</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {inStock.slice(0, 8).map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </section>
      )}
    </>
  );
}
