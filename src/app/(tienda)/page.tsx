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

/** Degradados de color para íconos (se alternan para dar variedad sin perder la marca) */
const TONES = [
  "from-navy-600 to-sky-brand",
  "from-brand-400 to-brand-600",
  "from-cyan-pop to-sky-brand",
  "from-violet-pop to-navy-500",
  "from-amber-pop to-coral-pop",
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
    { slug: "lavadoras", title: "Lavadoras", kind: "lavadora", text: "Bombas de desagüe, motores, transmisiones y tarjetas", tone: "from-navy-800 via-navy-700 to-brand-600" },
    { slug: "estufas-hornos", title: "Estufas", kind: "estufa", text: "Quemadores, perillas, válvulas, encendedores y termopares", tone: "from-navy-950 via-navy-900 to-navy-600" },
  ];

  return (
    <>
      {/* HERO */}
      <section className="relative bg-gradient-to-br from-navy-950 via-navy-800 to-navy-600 bg-[length:200%_200%] text-white animate-gradient">
        {/* Decoración recortada aquí (no la sección) para que las sugerencias del buscador puedan salir */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div aria-hidden className="bg-grid absolute inset-0" />
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full bg-sky-brand/35 blur-3xl animate-float" />
        <div aria-hidden className="absolute -bottom-32 right-1/3 size-80 rounded-full bg-brand-500/30 blur-3xl animate-float-slow" />
        <div aria-hidden className="absolute -left-20 top-1/3 size-64 rounded-full bg-brand-400/15 blur-3xl animate-float" />
        <div aria-hidden className="absolute left-1/3 -top-24 size-72 rounded-full bg-violet-pop/25 blur-3xl animate-float-slow" />
        <div aria-hidden className="absolute bottom-0 -left-10 size-72 rounded-full bg-cyan-pop/20 blur-3xl animate-float" />
        {/* Plumas de Quetzalcóatl, como las del logo */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {[
            { c: "left-[46%] top-10 size-14", color: "#e1251b", r: -20, d: "0s" },
            { c: "left-[52%] top-24 size-9", color: "#ff6b5a", r: 15, d: "-2s" },
            { c: "right-10 bottom-24 size-12", color: "#e1251b", r: 40, d: "-4s" },
            { c: "left-6 bottom-10 size-10", color: "#3fc26c", r: -50, d: "-1s" },
            { c: "right-[38%] bottom-8 size-8", color: "#ff6b5a", r: 70, d: "-5s" },
          ].map((f, i) => (
            <Feather
              key={i}
              color={f.color}
              className={`feather-drift absolute opacity-70 drop-shadow-[0_4px_12px_rgb(225_37_27/0.45)] ${f.c}`}
              style={{ "--r": `${f.r}deg`, animationDelay: f.d } as React.CSSProperties}
            />
          ))}
        </div>
        {/* Ilustraciones de fondo: lavadora, refrigerador y estufa */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-7xl items-end justify-between px-4 text-white/[0.07]">
          <ApplianceArt kind="refrigerador" className="h-72 translate-y-10 sm:h-96" />
          <ApplianceArt kind="lavadora" className="hidden h-64 translate-y-8 md:block" />
          <ApplianceArt kind="estufa" className="h-60 translate-y-8 sm:h-80" />
        </div>
        </div>
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 lg:grid-cols-[1.2fr_1fr] lg:py-20">
          <div>
            <p className="glass-dark inline-flex animate-fade-up items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium">
              <BadgeCheck className="size-4 text-brand-300" /> Especialistas en refacciones
            </p>
            <h1 className="mt-4 animate-fade-up font-display text-5xl font-extrabold uppercase leading-[0.95] [animation-delay:80ms] sm:text-6xl">
              La pieza exacta para tu<br />
              <span className="text-gradient">refrigerador, lavadora y estufa</span>
            </h1>
            <p className="mt-5 max-w-xl animate-fade-up text-lg text-navy-100 [animation-delay:160ms]">
              Busca por número de parte, modelo del aparato o tipo de pieza. Pagas en línea y te lo enviamos a todo México.
            </p>
            <form action="/productos" className="glass-dark relative z-20 mt-7 flex max-w-xl animate-fade-up gap-1.5 rounded-2xl p-1.5 transition focus-within:ring-4 focus-within:ring-cyan-pop/40 [animation-delay:240ms]">
              <label htmlFor="hero-q" className="sr-only">Número de parte o modelo</label>
              <SearchSuggest
                id="hero-q"
                type="text"
                placeholder="Ej. EAU63103301, SCM1110, quemador Mabe…"
                className="w-full min-w-0 rounded-xl bg-white/95 px-4 py-3.5 text-ink placeholder:text-muted focus:outline-none"
              />
              <button className="btn-shine inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-coral-pop to-alert px-5 font-semibold text-white shadow-lg shadow-alert/40 hover:scale-[1.03] hover:brightness-110">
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
                data-spotlight
                className="glass-dark group animate-pop rounded-3xl p-5 transition duration-500 [transition-timing-function:var(--ease-spring)] hover:-translate-y-1.5 hover:scale-[1.02] hover:bg-white/95 hover:text-navy-800 hover:shadow-2xl hover:shadow-navy-950/40"
              >
                <CategoryIcon category={c.slug} className="size-10 text-brand-300 transition duration-500 [transition-timing-function:var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-125 group-hover:text-brand-500" />
                <p className="mt-3 font-display text-xl font-bold uppercase">{c.short}</p>
                <p className="text-sm opacity-80">{productos(counts[c.slug] ?? 0)}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CONFIANZA */}
      <section className="relative z-10 mx-auto -mt-8 max-w-7xl px-4">
        <ul className="glass-strong grid grid-cols-2 gap-4 rounded-3xl px-5 py-5 text-sm lg:grid-cols-4">
          {[
            { icon: Truck, t: "Envíos a todo México", d: "Compara paqueterías y precios" },
            { icon: CreditCard, t: "Paga como prefieras", d: "Tarjeta, OXXO o transferencia" },
            { icon: ShieldCheck, t: "Compra protegida", d: "Pagos procesados por Mercado Pago" },
            { icon: PackageSearch, t: "Rastrea tu pedido", d: "Todos tus envíos en un solo lugar" },
          ].map(({ icon: Icon, t, d }, i) => (
            <li key={t} data-reveal={i} className="group flex items-center gap-3">
              <span className={`grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${TONES[i % TONES.length]} text-white shadow-lg shadow-navy-900/15 transition duration-500 [transition-timing-function:var(--ease-spring)] group-hover:-rotate-12 group-hover:scale-110`}><Icon className="size-5" /></span>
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
              data-spotlight
              data-tilt
              className={`group relative flex min-h-56 flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br ${m.tone} p-6 text-white shadow-lg shadow-navy-900/25 ring-1 ring-white/20 hover:shadow-2xl hover:shadow-navy-900/35`}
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
      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="flex items-end justify-between gap-4">
          <h2 data-reveal className="font-display text-3xl font-bold uppercase text-navy-900">Compra por aparato</h2>
          <Link href="/productos" className="glass group inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-semibold text-sky-brand hover:text-navy-700">
            Ver todo <ArrowRight className="size-4 transition group-hover:translate-x-1" />
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map((c, i) => (
            <Link
              key={c.slug}
              href={`/productos?categoria=${c.slug}`}
              data-reveal={i % 5}
              data-spotlight
              data-tilt
              className="glass group flex flex-col items-center rounded-3xl p-5 text-center hover:shadow-2xl hover:shadow-navy-900/15"
            >
              <span className={`grid size-16 place-items-center rounded-2xl bg-gradient-to-br ${TONES[i % TONES.length]} text-white shadow-lg shadow-navy-900/20 ring-4 ring-white/60 transition duration-500 [transition-timing-function:var(--ease-spring)] group-hover:-translate-y-1 group-hover:rotate-6 group-hover:scale-115`}>
                <CategoryIcon category={c.slug} className="size-8" />
              </span>
              <span className="mt-3 font-semibold text-navy-900">{c.name}</span>
              <span className="text-xs text-muted">{productos(counts[c.slug] ?? 0)}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* MARCAS */}
      <section className="py-14">
        <div className="mx-auto max-w-7xl px-4">
          <h2 data-reveal className="font-display text-3xl font-bold uppercase text-navy-900">Refacciones para todas las marcas</h2>
          <p className="mt-1 text-muted">Elige la marca de tu aparato. Si no ves la tuya, cotízala por WhatsApp.</p>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {brands.map((b, i) => (
              <li key={b} data-reveal={i % 8}>
                <Link
                  href={brandHref(b, stockedBrands)}
                  className="glass flex h-16 items-center justify-center rounded-2xl px-3 text-center font-display text-xl font-bold uppercase tracking-wide text-navy-900/70 transition duration-500 [transition-timing-function:var(--ease-spring)] hover:-translate-y-1 hover:scale-105 hover:text-navy-700 hover:shadow-xl hover:shadow-navy-900/15"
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
        <section className="py-14">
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
        <div data-reveal>
        <div className="ring-glow relative grid items-center gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-700 to-violet-pop bg-[length:200%_200%] p-8 text-white shadow-2xl shadow-navy-900/30 animate-gradient md:grid-cols-[1fr_auto] md:p-12">
          <div aria-hidden className="absolute -right-16 -top-16 size-64 rounded-full bg-brand-400/30 blur-3xl animate-float" />
          <div aria-hidden className="absolute -bottom-20 left-1/4 size-56 rounded-full bg-cyan-pop/30 blur-3xl animate-float-slow" />
          <LogoHand className="pointer-events-none absolute -bottom-6 right-[28%] hidden h-40 text-white/10 feather-drift md:block" />
          <div className="relative">
            <h2 className="font-display text-3xl font-bold uppercase">¿No encuentras tu refacción?</h2>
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
          <h2 data-reveal className="font-display text-3xl font-bold uppercase text-navy-900">Disponibles para envío inmediato</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {inStock.slice(0, 8).map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </section>
      )}
    </>
  );
}

const productos = (n: number) => (n === 1 ? "1 producto" : `${n} productos`);
