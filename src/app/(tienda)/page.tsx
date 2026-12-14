import Link from "next/link";
import { ArrowRight, BadgeCheck, CreditCard, PackageSearch, Search, ShieldCheck, Truck } from "lucide-react";
import { CATEGORIES } from "@/modules/catalog/categories";
import { countByCategory, getFeatured, listBrands, listProducts } from "@/modules/catalog/repository";
import { brandHref, brandsForHome } from "@/modules/catalog/brands";
import { ApplianceArt, type ApplianceKind } from "@/components/ApplianceArt";
import { DeviceFinder } from "@/components/DeviceFinder";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ProductCard } from "@/components/ProductCard";

export default async function HomePage() {
  const [featured, counts, inStock, stockedBrands] = await Promise.all([
    getFeatured(8),
    countByCategory(),
    listProducts({ inStock: true }),
    listBrands(),
  ]);
  const brands = brandsForHome(stockedBrands);
  const MAIN: { slug: string; title: string; kind: ApplianceKind; text: string; tone: string }[] = [
    { slug: "refrigeracion", title: "Refrigeradores", kind: "refrigerador", text: "Termostatos, ventiladores, sensores, empaques y tarjetas", tone: "from-navy-700 via-navy-600 to-sky-brand" },
    { slug: "lavadoras", title: "Lavadoras", kind: "lavadora", text: "Bombas de desagüe, motores, transmisiones y tarjetas", tone: "from-navy-800 via-navy-700 to-brand-600" },
    { slug: "estufas-hornos", title: "Estufas", kind: "estufa", text: "Quemadores, perillas, válvulas, encendedores y termopares", tone: "from-navy-950 via-navy-900 to-navy-600" },
  ];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-800 to-navy-600 bg-[length:200%_200%] text-white animate-gradient">
        <div aria-hidden className="bg-grid absolute inset-0" />
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full bg-sky-brand/35 blur-3xl animate-float" />
        <div aria-hidden className="absolute -bottom-32 right-1/3 size-80 rounded-full bg-brand-500/30 blur-3xl animate-float-slow" />
        <div aria-hidden className="absolute -left-20 top-1/3 size-64 rounded-full bg-brand-400/15 blur-3xl animate-float" />
        {/* Ilustraciones de fondo: lavadora, refrigerador y estufa */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-7xl items-end justify-between px-4 text-white/[0.07]">
          <ApplianceArt kind="refrigerador" className="h-72 translate-y-10 sm:h-96" />
          <ApplianceArt kind="lavadora" className="hidden h-64 translate-y-8 md:block" />
          <ApplianceArt kind="estufa" className="h-60 translate-y-8 sm:h-80" />
        </div>
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 lg:grid-cols-[1.2fr_1fr] lg:py-20">
          <div>
            <p className="inline-flex animate-fade-up items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium ring-1 ring-white/20 backdrop-blur">
              <BadgeCheck className="size-4 text-brand-300" /> Especialistas en refacciones
            </p>
            <h1 className="mt-4 animate-fade-up font-display text-5xl font-extrabold uppercase leading-[0.95] [animation-delay:80ms] sm:text-6xl">
              La pieza exacta para tu<br />
              <span className="text-gradient">refrigerador, lavadora y estufa</span>
            </h1>
            <p className="mt-5 max-w-xl animate-fade-up text-lg text-navy-100 [animation-delay:160ms]">
              Busca por número de parte, modelo del aparato o tipo de pieza. Pagas en línea y te lo enviamos a todo México.
            </p>
            <form action="/productos" className="mt-7 flex max-w-xl animate-fade-up overflow-hidden rounded-xl bg-white shadow-2xl shadow-navy-950/40 ring-1 ring-white/30 transition focus-within:ring-4 focus-within:ring-brand-400/50 [animation-delay:240ms]">
              <label htmlFor="hero-q" className="sr-only">Número de parte o modelo</label>
              <input
                id="hero-q"
                name="q"
                placeholder="Ej. EAU63103301, SCM1110, quemador Mabe…"
                className="flex-1 px-4 py-4 text-ink placeholder:text-muted focus:outline-none"
              />
              <button className="btn-shine inline-flex items-center gap-2 bg-alert px-5 font-semibold text-white hover:brightness-110">
                <Search className="size-5" /> <span className="hidden sm:inline">Buscar</span>
              </button>
            </form>
          </div>
          <div className="grid grid-cols-2 gap-3 self-center">
            {CATEGORIES.slice(0, 4).map((c, i) => (
              <Link
                key={c.slug}
                href={`/productos?categoria=${c.slug}`}
                style={{ animationDelay: `${300 + i * 90}ms` }}
                className="group animate-fade-up rounded-2xl bg-white/[0.08] p-5 ring-1 ring-white/15 backdrop-blur transition duration-300 hover:-translate-y-1 hover:bg-white hover:text-navy-800 hover:shadow-2xl hover:shadow-navy-950/40"
              >
                <CategoryIcon category={c.slug} className="size-10 text-brand-300 transition duration-300 group-hover:scale-110 group-hover:text-brand-500" />
                <p className="mt-3 font-display text-xl font-bold uppercase">{c.short}</p>
                <p className="text-sm opacity-80">{counts[c.slug] ?? 0} productos</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CONFIANZA */}
      <section className="relative z-10 border-b border-line bg-white shadow-sm">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-6 text-sm lg:grid-cols-4">
          {[
            { icon: Truck, t: "Envíos a todo México", d: "Compara paqueterías y precios" },
            { icon: CreditCard, t: "Paga como prefieras", d: "Tarjeta, OXXO o transferencia" },
            { icon: ShieldCheck, t: "Compra protegida", d: "Pagos procesados por Mercado Pago" },
            { icon: PackageSearch, t: "Rastrea tu pedido", d: "Todos tus envíos en un solo lugar" },
          ].map(({ icon: Icon, t, d }, i) => (
            <li key={t} data-reveal={i} className="group flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-600 ring-1 ring-navy-100 transition duration-300 group-hover:-rotate-6 group-hover:bg-navy-600 group-hover:text-white"><Icon className="size-5" /></span>
              <span><strong className="block text-navy-900">{t}</strong><span className="text-muted">{d}</span></span>
            </li>
          ))}
        </ul>
      </section>

      {/* BUSCADOR POR APARATO */}
      <DeviceFinder brands={brands} />

      {/* APARATOS PRINCIPALES */}
      <section className="mx-auto max-w-7xl px-4 pt-14">
        <h2 data-reveal className="font-display text-3xl font-bold uppercase text-navy-900">Las refacciones más buscadas</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {MAIN.map((m, i) => (
            <Link
              key={m.slug}
              href={`/productos?categoria=${m.slug}`}
              data-reveal={i}
              className={`group relative flex min-h-52 flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br ${m.tone} p-6 text-white shadow-md shadow-navy-900/20 ring-1 ring-white/10 transition duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-navy-900/30`}
            >
              <ApplianceArt kind={m.kind} className="absolute -right-6 -top-4 h-56 text-white/15 transition duration-500 group-hover:-rotate-3 group-hover:scale-110 group-hover:text-brand-300/40" />
              <span className="relative font-display text-3xl font-bold uppercase">{m.title}</span>
              <span className="relative mt-1 max-w-[16rem] text-sm text-white/85">{m.text}</span>
              <span className="relative mt-3 inline-flex items-center gap-1 text-sm font-semibold">
                {counts[m.slug] ?? 0} productos <ArrowRight className="size-4 transition duration-300 group-hover:translate-x-1.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* CATEGORÍAS */}
      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="flex items-end justify-between gap-4">
          <h2 data-reveal className="font-display text-3xl font-bold uppercase text-navy-900">Compra por aparato</h2>
          <Link href="/productos" className="inline-flex items-center gap-1 group text-sm font-semibold text-sky-brand hover:text-navy-700">
            Ver todo <ArrowRight className="size-4 transition group-hover:translate-x-1" />
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map((c, i) => (
            <Link
              key={c.slug}
              href={`/productos?categoria=${c.slug}`}
              data-reveal={i % 5}
              className="group flex flex-col items-center rounded-2xl border border-line bg-white p-5 text-center transition duration-300 hover:-translate-y-1 hover:border-navy-300 hover:shadow-xl hover:shadow-navy-900/10"
            >
              <span className="grid size-16 place-items-center rounded-full bg-navy-50 text-navy-600 ring-1 ring-navy-100 transition duration-300 group-hover:scale-110 group-hover:bg-gradient-to-br group-hover:from-navy-600 group-hover:to-brand-500 group-hover:text-white group-hover:ring-0">
                <CategoryIcon category={c.slug} className="size-8" />
              </span>
              <span className="mt-3 font-semibold text-navy-900">{c.name}</span>
              <span className="text-xs text-muted">{counts[c.slug] ?? 0} productos</span>
            </Link>
          ))}
        </div>
      </section>

      {/* MARCAS */}
      <section className="border-y border-line bg-surface py-14">
        <div className="mx-auto max-w-7xl px-4">
          <h2 data-reveal className="font-display text-3xl font-bold uppercase text-navy-900">Refacciones para todas las marcas</h2>
          <p className="mt-1 text-muted">Elige la marca de tu aparato. Si no ves la tuya, cotízala por WhatsApp.</p>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {brands.map((b, i) => (
              <li key={b} data-reveal={i % 8}>
                <Link
                  href={brandHref(b, stockedBrands)}
                  className="flex h-16 items-center justify-center rounded-xl border border-line bg-white px-3 text-center font-display text-xl font-bold uppercase tracking-wide text-navy-900/70 transition duration-300 hover:-translate-y-0.5 hover:border-navy-300 hover:text-navy-700 hover:shadow-lg hover:shadow-navy-900/10"
                >
                  {b}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">Las marcas mencionadas pertenecen a sus respectivos dueños. Vendemos refacciones compatibles y originales; no somos distribuidores oficiales.</p>
        </div>
      </section>

      {/* DESTACADOS */}
      {featured.length > 0 && (
        <section className="bg-surface py-14">
          <div className="mx-auto max-w-7xl px-4">
            <h2 data-reveal className="font-display text-3xl font-bold uppercase text-navy-900">Productos destacados</h2>
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {featured.map((p) => <ProductCard key={p.slug} product={p} />)}
            </div>
          </div>
        </section>
      )}

      {/* BANNER AYUDA */}
      <section className="mx-auto max-w-7xl px-4 py-14">
        <div data-reveal className="relative grid items-center gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 via-navy-700 to-sky-brand bg-[length:200%_200%] p-8 text-white shadow-xl shadow-navy-900/20 animate-gradient md:grid-cols-[1fr_auto] md:p-12">
          <div aria-hidden className="absolute -right-16 -top-16 size-64 rounded-full bg-brand-400/25 blur-3xl animate-float" />
          <div className="relative">
            <h2 className="font-display text-3xl font-bold uppercase">¿No encuentras tu refacción?</h2>
            <p className="mt-2 max-w-2xl text-white/90">
              Mándanos por WhatsApp la marca, el modelo de tu aparato y una foto de la etiqueta o de la pieza. Te ayudamos a identificar la correcta.
            </p>
          </div>
          <Link href="/contacto#buscar-pieza" className="press group relative inline-flex items-center justify-center gap-2 rounded-xl bg-brand-500 px-6 py-3.5 font-semibold text-white shadow-lg shadow-brand-700/30 hover:-translate-y-0.5 hover:bg-brand-400">
            Enviar foto por WhatsApp <ArrowRight className="size-4 transition group-hover:translate-x-1" />
          </Link>
        </div>
      </section>

      {/* DISPONIBLES */}
      {inStock.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-6">
          <h2 data-reveal className="font-display text-3xl font-bold uppercase text-navy-900">Disponibles para envío inmediato</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {inStock.slice(0, 8).map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </section>
      )}
    </>
  );
}
