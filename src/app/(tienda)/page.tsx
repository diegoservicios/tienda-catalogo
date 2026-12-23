import Link from "next/link";
import { ArrowRight, ArrowUpRight, CreditCard, Droplets, Flame, PackageSearch, Search, ShieldCheck, Snowflake, Truck, type LucideIcon } from "lucide-react";
import { CATEGORIES } from "@/modules/catalog/categories";
import { countByCategory, getFeatured, listBrands, listProducts } from "@/modules/catalog/repository";
import { brandHref, brandsForHome } from "@/modules/catalog/brands";
import { DeviceFinder } from "@/components/DeviceFinder";
import { ProductCard } from "@/components/ProductCard";
import { SearchSuggest } from "@/components/SearchSuggest";

/** Encabezado de sección: título a la izquierda y enlace discreto a la derecha */
function SectionHead({ title, text, href, link }: { title: string; text?: string; href?: string; link?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b border-line pb-5">
      <div className="max-w-2xl">
        <h2 data-reveal className="font-display text-3xl font-normal text-navy-900 sm:text-[2.6rem] sm:leading-[1.05]">{title}</h2>
        {text && <p className="mt-3 text-pretty text-muted">{text}</p>}
      </div>
      {href && link && (
        <Link href={href} className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-sky-brand underline-offset-4 hover:text-navy-700 hover:underline">
          {link} <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={1.5} />
        </Link>
      )}
    </div>
  );
}

export default async function HomePage() {
  const [featured, counts, inStock, stockedBrands] = await Promise.all([
    getFeatured(8),
    countByCategory(),
    listProducts({ immediate: true }),
    listBrands(),
  ]);
  const brands = brandsForHome(stockedBrands);
  // Índice del inicio: las categorías con más piezas (nunca una vacía)
  const topCategories = CATEGORIES.filter((c) => (counts[c.slug] ?? 0) > 0)
    .sort((a, b) => (counts[b.slug] ?? 0) - (counts[a.slug] ?? 0))
    .slice(0, 5);
  // Símbolo de cada aparato: hielo (refrigerador), agua (lavadora) y fuego (estufa)
  const MAIN: { slug: string; title: string; icon: LucideIcon; tone: string; text: string }[] = [
    { slug: "refrigeracion", title: "Refrigeradores", icon: Snowflake, tone: "text-sky-brand-400", text: "Termostatos, ventiladores, sensores, empaques y tarjetas" },
    { slug: "lavadoras", title: "Lavadoras", icon: Droplets, tone: "text-sky-brand", text: "Bombas de desagüe, motores, transmisiones y tarjetas" },
    { slug: "estufas-hornos", title: "Estufas", icon: Flame, tone: "text-alert", text: "Quemadores, perillas, válvulas, encendedores y termopares" },
  ];

  return (
    <>
      {/* PORTADA: titular grande, buscador y el índice de categorías */}
      <section className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 pb-16 pt-12 sm:pt-16 lg:grid-cols-[1.7fr_1fr] lg:gap-16 xl:gap-24 lg:pb-24 lg:pt-24">
          <div className="flex flex-col justify-center">
            <h1 className="animate-fade-up text-balance font-display text-[2.6rem] font-normal leading-[1.03] text-navy-900 sm:text-6xl xl:text-7xl">
              La pieza exacta para tu{" "}
              <span className="text-gradient">refrigerador, lavadora y estufa.</span>
            </h1>
            <p className="mt-6 max-w-xl animate-fade-up text-pretty text-lg leading-relaxed text-muted [animation-delay:60ms]">
              Escribe el número de parte o el modelo de tu aparato. Enviamos desde Villahermosa, Tabasco, a todo México.
            </p>
            <form action="/productos" role="search" className="relative z-20 mt-9 flex max-w-xl animate-fade-up items-center gap-2 rounded-full border border-ink/15 bg-white p-1.5 pl-5 transition-[border-color] focus-within:border-ink [animation-delay:120ms]">
              <label htmlFor="hero-q" className="sr-only">Número de parte o modelo</label>
              <Search aria-hidden className="size-5 shrink-0 text-muted" strokeWidth={1.5} />
              <SearchSuggest
                id="hero-q"
                type="text"
                placeholder="Ej. EAU63103301, quemador Mabe…"
                className="w-full min-w-0 bg-transparent py-3 text-base text-ink placeholder:text-muted focus:outline-none"
              />
              <button className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-500 px-6 py-3 text-sm font-medium text-white hover:bg-brand-600">
                Buscar
              </button>
            </form>
          </div>

          {/* Índice: categorías con más piezas */}
          {topCategories.length > 0 && (
            <nav aria-label="Categorías con más piezas" className="animate-fade-up self-center rounded-xl bg-surface p-6 [animation-delay:180ms] sm:p-8">
              <p className="text-sm text-muted">Categorías con más piezas</p>
              <ul className="mt-3 divide-y divide-line">
                {topCategories.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/productos?categoria=${c.slug}`} className="group flex items-baseline justify-between gap-4 py-4">
                      <span className="font-display text-2xl text-navy-900 transition duration-300 group-hover:translate-x-1 group-hover:text-brand-700">{c.name}</span>
                      <span className="flex items-center gap-2 text-sm tabular-nums text-muted">
                        {counts[c.slug]} <ArrowUpRight aria-hidden className="size-4 text-brand-600 opacity-50 transition-opacity group-hover:opacity-100" strokeWidth={1.5} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/productos" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-sky-brand underline-offset-4 hover:text-navy-700 hover:underline">
                Ver todo el catálogo <ArrowRight aria-hidden className="size-4" strokeWidth={1.5} />
              </Link>
            </nav>
          )}
        </div>
      </section>

      {/* CONFIANZA: cuatro datos, separados por líneas finas */}
      <section className="border-b border-line bg-white">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 px-4 lg:grid-cols-4 lg:divide-x lg:divide-line">
          {[
            { icon: Truck, t: "Envíos a todo México", d: "Compara paqueterías y precios" },
            { icon: CreditCard, t: "Paga como prefieras", d: "Tarjeta, OXXO o transferencia" },
            { icon: ShieldCheck, t: "Compra protegida", d: "Pagos procesados por Mercado Pago" },
            { icon: PackageSearch, t: "Rastrea tu pedido", d: "Todos tus envíos en un solo lugar" },
          ].map(({ icon: Icon, t, d }, i) => (
            <li key={t} data-reveal={i} className="flex items-start gap-3 py-6 lg:px-8 lg:first:pl-0">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-600" strokeWidth={1.5} />
              <span className="min-w-0">
                <strong className="block text-sm font-medium text-ink">{t}</strong>
                <span className="text-sm text-muted">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* BUSCADOR POR APARATO */}
      <DeviceFinder brands={brands} />

      {/* APARATOS PRINCIPALES */}
      <section className="mx-auto max-w-7xl px-4 pt-20 md:pt-28">
        <SectionHead title="Refacciones por aparato" href="/productos" link="Ver todas" />
        <div className="no-scrollbar -mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0">
          {MAIN.map((m, i) => (
            <Link
              key={m.slug}
              href={counts[m.slug] ? `/productos?categoria=${m.slug}` : "/contacto#buscar-pieza"}
              data-reveal={i}
              className="group relative flex min-h-80 w-[82%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-xl bg-surface p-6 md:w-auto md:p-8"
            >
              <m.icon aria-hidden strokeWidth={1} className={`absolute -bottom-8 -right-8 size-64 opacity-[0.13] transition duration-700 group-hover:-rotate-6 group-hover:scale-105 group-hover:opacity-25 ${m.tone}`} />
              <span className="relative text-sm tabular-nums text-muted">
                {counts[m.slug] ? (counts[m.slug] === 1 ? "1 producto" : `${counts[m.slug]} productos`) : "Cotiza tu pieza"}
              </span>
              <span className="relative">
                <span className="block font-display text-4xl text-navy-900">{m.title}</span>
                <span className="mt-2 block max-w-[17rem] text-sm leading-relaxed text-muted">{m.text}</span>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-sky-brand group-hover:text-brand-700">
                  {counts[m.slug] ? "Explorar" : "Escríbenos"} <ArrowRight aria-hidden className="size-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.5} />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* DESTACADOS */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-20 md:pt-28">
          <SectionHead title="Productos destacados" href="/productos" link="Ver catálogo" />
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {featured.map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </section>
      )}

      {/* MARCAS: sólo los nombres, en una cuadrícula de líneas finas */}
      {brands.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-20 md:pt-28">
          <SectionHead title="Para todas las marcas" text="Elige la marca de tu aparato. Si no ves la tuya, cotízala por WhatsApp." />
          <ul className="grid grid-cols-2 border-l border-line sm:grid-cols-4 lg:grid-cols-6">
            {brands.map((b, i) => (
              <li key={b} data-reveal={i % 6} className="border-b border-r border-line">
                <Link
                  href={brandHref(b, stockedBrands)}
                  className="flex h-20 items-center justify-center px-4 text-center font-display text-lg text-navy-900/60 transition-colors hover:bg-brand-50 hover:text-brand-700 sm:h-24"
                >
                  {b}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">Las marcas mencionadas pertenecen a sus respectivos dueños. Vendemos refacciones compatibles y originales; no somos distribuidores oficiales.</p>
        </section>
      )}

      {/* DISPONIBLES */}
      {inStock.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-20 md:pt-28">
          <SectionHead title="Listos para enviar" text="Piezas en existencia que salen de Villahermosa." href="/productos?inmediato=1" link="Ver todos" />
          {/* En celular sólo 4 (los demás están en "Ver todos") */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 max-md:[&>*:nth-child(n+5)]:hidden">
            {inStock.slice(0, 8).map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </section>
      )}

      {/* AYUDA: cierre en banda azul marino */}
      <section className="home-band mt-20 bg-navy-900 text-white md:mt-28">
        <div data-reveal className="mx-auto grid max-w-7xl items-end gap-8 px-4 py-16 md:grid-cols-[1fr_auto] md:gap-12 md:py-24">
          <div>
            <h2 className="max-w-2xl text-balance font-display text-4xl font-normal leading-[1.05] sm:text-5xl">¿No encuentras tu refacción?</h2>
            <p className="mt-4 max-w-xl text-pretty leading-relaxed text-white/75">
              Mándanos por WhatsApp la marca, el modelo de tu aparato y una foto de la etiqueta o de la pieza. Te ayudamos a identificar la correcta.
            </p>
          </div>
          <Link href="/contacto#buscar-pieza" className="press group inline-flex items-center justify-center gap-2 rounded-full bg-brand-500 px-7 py-4 text-sm font-medium text-white hover:bg-brand-600">
            Enviar foto por WhatsApp <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" strokeWidth={1.5} />
          </Link>
        </div>
      </section>
    </>
  );
}
