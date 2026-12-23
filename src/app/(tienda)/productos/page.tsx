import Link from "next/link";
import { ApplianceArt, CATEGORY_ART } from "@/components/ApplianceArt";
import type { Metadata } from "next";
import { SlidersHorizontal, X, Zap } from "lucide-react";
import { CATEGORIES, getCategory } from "@/modules/catalog/categories";
import { listBrands, listProducts } from "@/modules/catalog/repository";
import type { ProductFilters } from "@/modules/catalog/types";
import { ProductCard } from "@/components/ProductCard";
import { parseFinder, searchHelpMessage } from "@/modules/catalog/finder";
import { whatsappUrl } from "@/modules/quotes/message";
import { getCompany } from "@/lib/settings";

type SP = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const many = (v: string | string[] | undefined) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const num = (v: string | undefined) => (v && !Number.isNaN(Number(v)) ? Number(v) : undefined);

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const finder = parseFinder(sp);
  const cat = getCategory(finder.category ?? "");
  const q = finder.device ? undefined : finder.q;
  if (finder.device) return { title: "Refacciones para tu aparato" };
  const marcas = many(sp.marca);
  const brand = marcas.length === 1 ? marcas[0] : undefined;
  return { title: q ? `Resultados para “${q}”` : cat ? `Refacciones de ${cat.name}` : brand ? `Refacciones ${brand}` : "Todas las refacciones" };
}

export default async function ProductosPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const finder = parseFinder(sp);
  const device = finder.device;
  const filters: ProductFilters = {
    q: finder.q,
    category: finder.category,
    brands: many(sp.marca),
    min: num(one(sp.min)),
    max: num(one(sp.max)),
    inStock: one(sp.disponible) === "1",
    immediate: one(sp.inmediato) === "1",
    sort: (one(sp.orden) as ProductFilters["sort"]) ?? "relevancia",
  };
  const [products, brands, company] = await Promise.all([listProducts(filters), listBrands(filters.category), getCompany()]);
  const deviceCat = getCategory(device?.category ?? "");
  const helpText = searchHelpMessage({
    applianceName: deviceCat?.name,
    brand: device?.brand,
    model: device?.model,
    part: device?.part,
    year: device?.year,
    query: device ? undefined : filters.q,
  });
  const helpHref = company.whatsapp ? whatsappUrl(company.whatsapp, helpText) : "/contacto#buscar-pieza";
  const cat = getCategory(filters.category ?? "");

  const art = cat ? CATEGORY_ART[cat.slug] : undefined;
  const oneBrand = filters.brands?.length === 1 ? filters.brands[0] : undefined;
  const title = device ? "Refacciones para tu aparato" : filters.q ? `Resultados para “${filters.q}”` : cat ? (oneBrand ? `${cat.name} ${oneBrand}` : cat.name) : oneBrand ? `Refacciones ${oneBrand}` : "Todas las refacciones";

  const FilterForm = (
    <form className="space-y-6 text-sm" action="/productos">
      {filters.q && <input type="hidden" name="q" value={filters.q} />}
      <fieldset>
        <legend className="mb-2 font-semibold">Categoría</legend>
        <div className="space-y-1.5">
          <label className="flex items-center gap-2"><input type="radio" name="categoria" value="" defaultChecked={!filters.category} className="accent-brand-500" /> Todas</label>
          {CATEGORIES.map((c) => (
            <label key={c.slug} className="flex items-center gap-2">
              <input type="radio" name="categoria" value={c.slug} defaultChecked={filters.category === c.slug} className="accent-brand-500" />
              {c.name}
            </label>
          ))}
        </div>
      </fieldset>
      {brands.length > 0 && (
        <fieldset>
          <legend className="mb-2 font-semibold">Marca</legend>
          <div className="space-y-1.5">
            {brands.map((b) => (
              <label key={b} className="flex items-center gap-2">
                <input type="checkbox" name="marca" value={b} defaultChecked={filters.brands?.includes(b)} className="accent-brand-500" /> {b}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-2 font-semibold">Precio (MXN)</legend>
        <div className="flex items-center gap-2">
          <input name="min" type="number" min={0} inputMode="numeric" placeholder="Mín" defaultValue={filters.min} className="w-full rounded-lg border border-white/80 bg-white/70 px-2 py-1.5" />
          <span>–</span>
          <input name="max" type="number" min={0} inputMode="numeric" placeholder="Máx" defaultValue={filters.max} className="w-full rounded-lg border border-white/80 bg-white/70 px-2 py-1.5" />
        </div>
      </fieldset>
      <label className="flex items-center gap-2 font-medium">
        <input type="checkbox" name="disponible" value="1" defaultChecked={filters.inStock} className="accent-brand-500" />
        Solo con existencia
      </label>
      <label className="flex items-center gap-2 font-medium">
        <input type="checkbox" name="inmediato" value="1" defaultChecked={filters.immediate} className="accent-brand-500" />
        <span className="inline-flex items-center gap-1">Solo envío inmediato <Zap className="size-3.5 text-brand-600" /></span>
      </label>
      <input type="hidden" name="orden" value={filters.sort} />
      <div className="flex gap-2">
        <button className="flex-1 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 px-4 py-2.5 font-semibold text-white shadow-md shadow-brand-700/30 hover:scale-[1.02]">Aplicar</button>
        <Link href="/productos" className="rounded-xl border border-white/80 bg-white/60 px-4 py-2.5 font-medium hover:bg-white">Limpiar</Link>
      </div>
    </form>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav className="text-sm text-muted" aria-label="Ruta">
        <Link href="/" className="hover:underline">Inicio</Link> / <span>{cat?.name ?? "Productos"}</span>
      </nav>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="relative">
          {art && !filters.q && (
            <ApplianceArt kind={art} className="pointer-events-none absolute left-full top-1/2 ml-6 hidden h-28 -translate-y-1/2 text-brand-500/25 sm:block" />
          )}
          <h1 className="animate-fade-up bg-gradient-to-r from-navy-900 via-navy-600 to-sky-brand bg-clip-text font-display text-4xl font-bold uppercase text-transparent">{title}</h1>
          {cat && !filters.q && <p className="mt-1 text-muted">{cat.description}</p>}
          <p className="mt-1 text-sm text-muted">{products.length} producto{products.length === 1 ? "" : "s"}</p>
        </div>
        <form action="/productos" className="flex items-center gap-2 text-sm">
          {Object.entries(sp).flatMap(([k, v]) =>
            k === "orden" ? [] : many(v).map((val, i) => <input key={`${k}-${i}`} type="hidden" name={k} value={val} />),
          )}
          <label htmlFor="orden" className="text-muted">Ordenar</label>
          <select id="orden" name="orden" defaultValue={filters.sort} className="rounded-full border border-white/80 bg-white/70 px-3 py-2 backdrop-blur-md">
            <option value="relevancia">Relevancia</option>
            <option value="precio-asc">Precio: menor a mayor</option>
            <option value="precio-desc">Precio: mayor a menor</option>
            <option value="nombre">Nombre</option>
          </select>
          <button className="rounded-full border border-white/80 bg-white/60 px-3 py-2 font-medium hover:bg-white">Aplicar</button>
        </form>
      </div>

      {device && (
        <p className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-700">
          Tu aparato:{" "}
          <strong>
            {[
              [deviceCat?.name, device.brand].filter(Boolean).join(" "),
              device.model && `modelo ${device.model}`,
              device.year,
              device.part && `pieza ${device.part}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </strong>
          <Link href="/productos" aria-label="Quitar búsqueda"><X className="size-4" /></Link>
        </p>
      )}

      {filters.q && !device && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-700">
          Búsqueda: <strong>{filters.q}</strong>
          <Link href={cat ? `/productos?categoria=${cat.slug}` : "/productos"} aria-label="Quitar búsqueda"><X className="size-4" /></Link>
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block">
          <div className="glass sticky top-40 rounded-3xl p-5">{FilterForm}</div>
        </aside>
        <details className="glass rounded-2xl p-4 lg:hidden">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold"><SlidersHorizontal className="size-4" /> Filtros</summary>
          <div className="mt-4">{FilterForm}</div>
        </details>

        <section>
          {products.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-10 text-center">
              <p className="text-lg font-semibold">
                {device || filters.q ? "No encontramos esa pieza en la tienda… todavía." : "No encontramos productos con esos filtros."}
              </p>
              <p className="mx-auto mt-1 max-w-lg text-muted">
                Muchas piezas las conseguimos por pedido. Mándanos tus datos por WhatsApp con una foto de la etiqueta y te decimos si la tenemos.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <a href={helpHref} className="inline-block rounded-lg bg-brand-500 px-5 py-2.5 font-semibold text-white hover:bg-brand-600">
                  {company.whatsapp ? "Preguntar por WhatsApp" : "Pedir ayuda"}
                </a>
                {deviceCat && (
                  <Link href={`/productos?categoria=${deviceCat.slug}`} className="inline-block rounded-lg border border-line px-5 py-2.5 font-semibold hover:bg-surface">
                    Ver piezas de {deviceCat.name}
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {products.map((p) => <ProductCard key={p.slug} product={p} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
