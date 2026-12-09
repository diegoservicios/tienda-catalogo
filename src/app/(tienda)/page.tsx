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
    { slug: "refrigeracion", title: "Refrigeradores", kind: "refrigerador", text: "Termostatos, ventiladores, sensores, empaques y tarjetas", tone: "from-sky-brand to-brand-600" },
    { slug: "lavadoras", title: "Lavadoras", kind: "lavadora", text: "Bombas de desagüe, motores, transmisiones y tarjetas", tone: "from-brand-600 to-brand-500" },
    { slug: "estufas-hornos", title: "Estufas", kind: "estufa", text: "Quemadores, perillas, válvulas, encendedores y termopares", tone: "from-ink to-brand-700" },
  ];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 text-white">
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full bg-sky-brand/30 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 right-1/3 size-80 rounded-full bg-alert/25 blur-3xl" />
        {/* Ilustraciones de fondo: lavadora, refrigerador y estufa */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-7xl items-end justify-between px-4 text-white/10">
          <ApplianceArt kind="refrigerador" className="h-72 translate-y-10 sm:h-96" />
          <ApplianceArt kind="lavadora" className="hidden h-64 translate-y-8 md:block" />
          <ApplianceArt kind="estufa" className="h-60 translate-y-8 sm:h-80" />
        </div>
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

      {/* BUSCADOR POR APARATO */}
      <DeviceFinder brands={brands} />

      {/* APARATOS PRINCIPALES */}
      <section className="mx-auto max-w-7xl px-4 pt-14">
        <h2 className="font-display text-3xl font-bold uppercase">Las refacciones más buscadas</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {MAIN.map((m) => (
            <Link
              key={m.slug}
              href={`/productos?categoria=${m.slug}`}
              className={`group relative flex min-h-52 flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br ${m.tone} p-6 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg`}
            >
              <ApplianceArt kind={m.kind} className="absolute -right-6 -top-4 h-56 text-white/20 transition group-hover:scale-105 group-hover:text-white/30" />
              <span className="relative font-display text-3xl font-bold uppercase">{m.title}</span>
              <span className="relative mt-1 max-w-[16rem] text-sm text-white/85">{m.text}</span>
              <span className="relative mt-3 inline-flex items-center gap-1 text-sm font-semibold">
                {counts[m.slug] ?? 0} productos <ArrowRight className="size-4 transition group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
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

      {/* MARCAS */}
      <section className="border-y border-line bg-surface py-14">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="font-display text-3xl font-bold uppercase">Refacciones para todas las marcas</h2>
          <p className="mt-1 text-muted">Elige la marca de tu aparato. Si no ves la tuya, cotízala por WhatsApp.</p>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {brands.map((b) => (
              <li key={b}>
                <Link
                  href={brandHref(b, stockedBrands)}
                  className="flex h-16 items-center justify-center rounded-xl border border-line bg-white px-3 text-center font-display text-xl font-bold uppercase tracking-wide text-ink/80 transition hover:border-brand-500 hover:text-brand-700 hover:shadow-md"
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
              Mándanos por WhatsApp la marca, el modelo de tu aparato y una foto de la etiqueta o de la pieza. Te ayudamos a identificar la correcta.
            </p>
          </div>
          <Link href="/contacto#buscar-pieza" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 font-semibold text-sky-brand hover:bg-sky-brand-50">
            Enviar foto por WhatsApp <ArrowRight className="size-4" />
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
