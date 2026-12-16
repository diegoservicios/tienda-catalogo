import Link from "next/link";
import { ArrowRight, BadgeCheck, CreditCard, PackageSearch, Search, ShieldCheck, Truck } from "lucide-react";
import { CATEGORIES } from "@/modules/catalog/categories";
import { countByCategory, getFeatured, listBrands, listProducts } from "@/modules/catalog/repository";
import { brandHref, brandsForHome } from "@/modules/catalog/brands";
import { ApplianceArt, type ApplianceKind } from "@/components/ApplianceArt";
import { DeviceFinder } from "@/components/DeviceFinder";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ProductCard } from "@/components/ProductCard";
import { SearchSuggest } from "@/components/SearchSuggest";
import { Feather, LogoHand } from "@/components/motion/quetzal";

/** Degradados para íconos: sólo verde y azul del logotipo (se alternan para dar ritmo) */
const TONES = [
  "from-brand-400 to-brand-600",
  "from-sky-brand-400 to-sky-brand",
  "from-navy-500 to-navy-700",
  "from-brand-500 to-sky-brand",
];

export default async function HomePage() {
  const [featured, counts, inStock, stockedBrands] = await Promise.all([
    getFeatured(8),
    countByCategory(),
    listProducts({ immediate: true }),
    listBrands(),
  ]);
  const brands = brandsForHome(stockedBrands);
  const MAIN: { slug: string; title: string; kind: ApplianceKind; text: string; tone: string }[] = [
    { slug: "refrigeracion", title: "Refrigeradores", kind: "refrigerador", text: "Termostatos, ventiladores, sensores, empaques y tarjetas", tone: "from-navy-700 via-navy-600 to-sky-brand" },
    { slug: "lavadoras", title: "Lavadoras", kind: "lavadora", text: "Bombas de desagüe, motores, transmisiones y tarjetas", tone: "from-brand-700 via-brand-600 to-brand-500" },
    { slug: "estufas-hornos", title: "Estufas", kind: "estufa", text: "Quemadores, perillas, válvulas, encendedores y termopares", tone: "from-navy-900 via-navy-800 to-navy-600" },
  ];

  return (
    <>
      {/* HERO: fondo claro con los colores del logotipo */}
      <section className="relative border-b border-line/70 bg-gradient-to-br from-white via-brand-50/70 to-sky-brand-50 text-navy-900">
        {/* Decoración recortada aquí (no la sección) para que las sugerencias del buscador puedan salir */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="bg-grid absolute inset-0" />
          <div className="absolute -right-24 -top-24 hidden size-96 rounded-full bg-sky-brand-400/15 blur-3xl md:block" />
          <div className="absolute -bottom-32 left-1/4 hidden size-80 rounded-full bg-brand-400/15 blur-3xl md:block" />
          {/* Flamas rojas, como las del logo (quietas) */}
          {[
            { c: "right-6 top-6 size-10 md:left-[47%] md:right-auto md:top-10 md:size-14", r: -20 },
            { c: "hidden md:block right-10 bottom-16 size-11", r: 40 },
          ].map((f, i) => (
            <Feather key={i} color="#e1251b" className={`absolute opacity-60 ${f.c}`} style={{ rotate: `${f.r}deg` }} />
          ))}
          {/* Ilustraciones de fondo: lavadora, refrigerador y estufa */}
          <div className="absolute inset-x-0 bottom-0 mx-auto hidden max-w-7xl items-end justify-between px-4 text-navy-900/[0.05] md:flex">
            <ApplianceArt kind="refrigerador" className="h-96 translate-y-10" />
            <ApplianceArt kind="lavadora" className="h-64 translate-y-8" />
            <ApplianceArt kind="estufa" className="h-80 translate-y-8" />
          </div>
        </div>
        <div className="relative mx-auto grid max-w-7xl gap-6 px-4 pb-14 pt-7 md:gap-10 md:py-16 lg:grid-cols-[1.2fr_1fr] lg:py-20">
          <div>
            <p className="inline-flex animate-fade-up items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-brand-700 shadow-sm ring-1 ring-brand-100">
              <BadgeCheck className="size-4 text-brand-500" /> Especialistas en refacciones
            </p>
            <h1 className="mt-4 animate-fade-up font-display text-[2.6rem] font-extrabold uppercase leading-[0.95] text-navy-900 [animation-delay:60ms] sm:text-6xl">
              La pieza exacta para tu{" "}
              <span className="text-gradient">refrigerador, lavadora y estufa</span>
            </h1>
            <p className="mt-4 max-w-xl animate-fade-up text-base text-muted [animation-delay:120ms] sm:mt-5 sm:text-lg">
              Busca por número de parte, modelo del aparato o tipo de pieza. Pagas en línea y te lo enviamos a todo México.
            </p>
            <form action="/productos" className="relative z-20 mt-6 flex max-w-xl animate-fade-up gap-1.5 rounded-2xl bg-white p-1.5 shadow-xl shadow-navy-900/10 ring-1 ring-line transition focus-within:ring-4 focus-within:ring-brand-400/30 [animation-delay:180ms] sm:mt-7">
              <label htmlFor="hero-q" className="sr-only">Número de parte o modelo</label>
              <SearchSuggest
                id="hero-q"
                type="text"
                placeholder="Ej. EAU63103301, quemador Mabe…"
                className="w-full min-w-0 rounded-xl bg-transparent px-3 py-3.5 text-base text-ink placeholder:text-muted focus:outline-none sm:px-4"
              />
              <button className="btn-shine inline-flex min-w-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 px-4 font-semibold text-white shadow-lg shadow-brand-700/30 hover:brightness-105 sm:px-5" aria-label="Buscar">
                <Search className="size-5" /> <span className="hidden sm:inline">Buscar</span>
              </button>
            </form>
          </div>
          <div className="grid grid-cols-2 gap-2.5 self-center sm:gap-3">
            {CATEGORIES.slice(0, 4).map((c, i) => (
              <Link
                key={c.slug}
                href={`/productos?categoria=${c.slug}`}
                style={{ animationDelay: `${200 + i * 60}ms` }}
                data-spotlight
                className="group flex animate-pop items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-line transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-navy-900/10 hover:ring-brand-300 sm:block sm:rounded-3xl sm:p-5"
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${TONES[i % TONES.length]} text-white shadow-md transition duration-300 group-hover:scale-110 sm:size-12 sm:rounded-2xl`}>
                  <CategoryIcon category={c.slug} className="size-5 sm:size-6" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-lg font-bold uppercase leading-tight sm:mt-3 sm:text-xl">{c.short}</span>
                  <span className="block text-xs text-muted sm:text-sm">{productos(counts[c.slug] ?? 0)}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CONFIANZA */}
      <section className="relative z-10 mx-auto -mt-8 max-w-7xl px-4">
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-3xl bg-white px-4 py-4 text-sm shadow-xl shadow-navy-900/10 ring-1 ring-line sm:gap-4 sm:px-5 sm:py-5 lg:grid-cols-4">
          {[
            { icon: Truck, t: "Envíos a todo México", d: "Compara paqueterías y precios" },
            { icon: CreditCard, t: "Paga como prefieras", d: "Tarjeta, OXXO o transferencia" },
            { icon: ShieldCheck, t: "Compra protegida", d: "Pagos procesados por Mercado Pago" },
            { icon: PackageSearch, t: "Rastrea tu pedido", d: "Todos tus envíos en un solo lugar" },
          ].map(({ icon: Icon, t, d }, i) => (
            <li key={t} data-reveal={i} className="group flex items-center gap-3">
              <span className={`grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${TONES[i % TONES.length]} text-white shadow-md transition duration-300 group-hover:scale-110 sm:size-11`}><Icon className="size-5" /></span>
              <span className="min-w-0"><strong className="block leading-tight text-navy-900">{t}</strong><span className="text-xs text-muted sm:text-sm">{d}</span></span>
            </li>
          ))}
        </ul>
      </section>

      {/* BUSCADOR POR APARATO */}
      <DeviceFinder brands={brands} />

      {/* APARATOS PRINCIPALES */}
      <section className="mx-auto max-w-7xl px-4 pt-10 md:pt-14">
        <h2 data-reveal className="font-display text-2xl font-bold uppercase text-navy-900 sm:text-3xl">Las refacciones más buscadas</h2>
        <div className="no-scrollbar -mx-4 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:mt-6 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 md:pb-0">
          {MAIN.map((m, i) => (
            <Link
              key={m.slug}
              href={`/productos?categoria=${m.slug}`}
              data-reveal={i}
              data-spotlight
              data-tilt
              className={`group relative flex min-h-48 w-[82%] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br ${m.tone} p-5 text-white shadow-lg shadow-navy-900/20 ring-1 ring-white/20 hover:shadow-2xl hover:shadow-navy-900/30 md:min-h-56 md:w-auto md:p-6`}
            >
              <ApplianceArt kind={m.kind} className="absolute -right-6 -top-4 h-56 text-white/15 transition duration-500 group-hover:-rotate-3 group-hover:scale-110 group-hover:text-brand-300/40" />
              <div aria-hidden className="absolute -bottom-16 -left-10 size-48 rounded-full bg-white/15 blur-2xl transition duration-700 group-hover:scale-150" />
              <span className="relative font-display text-3xl font-bold uppercase">{m.title}</span>
              <span className="relative mt-1 max-w-[16rem] text-sm text-white/85">{m.text}</span>
              <span className="glass-dark relative mt-3 inline-flex w-fit items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold">
                {productos(counts[m.slug] ?? 0)} <ArrowRight className="size-4 transition duration-300 group-hover:translate-x-1.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* CATEGORÍAS */}
      <section className="mx-auto max-w-7xl px-4 py-10 md:py-14">
        <div className="flex items-end justify-between gap-4">
          <h2 data-reveal className="font-display text-2xl font-bold uppercase text-navy-900 sm:text-3xl">Compra por aparato</h2>
          <Link href="/productos" className="glass group inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-semibold text-sky-brand hover:text-navy-700">
            Ver todo <ArrowRight className="size-4 transition group-hover:translate-x-1" />
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2.5 sm:mt-6 sm:gap-3 lg:grid-cols-5">
          {CATEGORIES.map((c, i) => (
            <Link
              key={c.slug}
              href={`/productos?categoria=${c.slug}`}
              data-reveal={i % 5}
              data-spotlight
              data-tilt
              className="group flex flex-col items-center rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-line hover:shadow-xl hover:shadow-navy-900/10 hover:ring-brand-300 sm:rounded-3xl sm:p-5"
            >
              <span className={`grid size-12 place-items-center rounded-2xl bg-gradient-to-br ${TONES[i % TONES.length]} text-white shadow-md transition duration-300 group-hover:scale-110 sm:size-16`}>
                <CategoryIcon category={c.slug} className="size-6 sm:size-8" />
              </span>
              <span className="mt-2 text-sm font-semibold leading-tight text-navy-900 sm:mt-3 sm:text-base">{c.name}</span>
              <span className="text-xs text-muted">{productos(counts[c.slug] ?? 0)}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* MARCAS */}
      <section className="py-10 md:py-14">
        <div className="mx-auto max-w-7xl px-4">
          <h2 data-reveal className="font-display text-2xl font-bold uppercase text-navy-900 sm:text-3xl">Refacciones para todas las marcas</h2>
          <p className="mt-1 text-muted">Elige la marca de tu aparato. Si no ves la tuya, cotízala por WhatsApp.</p>
          {/* En celular: fila que se desliza (antes eran 10 renglones de marcas) */}
          <ul className="no-scrollbar -mx-4 mt-5 flex snap-x gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-4 sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-8">
            {brands.map((b, i) => (
              <li key={b} data-reveal={i % 8} className="shrink-0 snap-start">
                <Link
                  href={brandHref(b, stockedBrands)}
                  className="flex h-14 min-w-28 items-center justify-center rounded-2xl bg-white px-4 text-center font-display text-lg font-bold uppercase tracking-wide text-navy-900/70 shadow-sm ring-1 ring-line transition duration-300 hover:-translate-y-0.5 hover:text-brand-700 hover:shadow-lg hover:ring-brand-300 sm:h-16 sm:min-w-0 sm:text-xl"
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
        <section className="py-10 md:py-14">
          <div className="mx-auto max-w-7xl px-4">
            <h2 data-reveal className="font-display text-2xl font-bold uppercase text-navy-900 sm:text-3xl">Productos destacados</h2>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {featured.map((p) => <ProductCard key={p.slug} product={p} />)}
            </div>
          </div>
        </section>
      )}

      {/* BANNER AYUDA */}
      <section className="mx-auto max-w-7xl px-4 py-10 md:py-14">
        <div data-reveal>
        <div className="ring-glow relative grid items-center gap-5 overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-sky-brand p-6 text-white shadow-2xl shadow-navy-900/25 md:grid-cols-[1fr_auto] md:gap-6 md:p-12">
          <div aria-hidden className="absolute -right-16 -top-16 size-64 rounded-full bg-brand-400/25 blur-3xl" />
          <LogoHand className="pointer-events-none absolute -bottom-6 right-[28%] hidden h-40 text-white/10 md:block" />
          <div className="relative">
            <h2 className="font-display text-2xl font-bold uppercase sm:text-3xl">¿No encuentras tu refacción?</h2>
            <p className="mt-2 max-w-2xl text-white/90">
              Mándanos por WhatsApp la marca, el modelo de tu aparato y una foto de la etiqueta o de la pieza. Te ayudamos a identificar la correcta.
            </p>
          </div>
          <Link href="/contacto#buscar-pieza" className="press btn-shine group relative inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-brand-700/40 ring-1 ring-white/30 hover:-translate-y-0.5 hover:scale-[1.03]">
            Enviar foto por WhatsApp <ArrowRight className="size-4 transition group-hover:translate-x-1" />
          </Link>
        </div>
        </div>
      </section>

      {/* DISPONIBLES */}
      {inStock.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-6">
          <h2 data-reveal className="font-display text-2xl font-bold uppercase text-navy-900 sm:text-3xl">Disponibles para envío inmediato</h2>
          {/* En celular sólo 4 (los demás están en "Ver todo") */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 max-md:[&>*:nth-child(n+5)]:hidden">
            {inStock.slice(0, 8).map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </section>
      )}
    </>
  );
}

const productos = (n: number) => (n === 1 ? "1 producto" : `${n} productos`);
