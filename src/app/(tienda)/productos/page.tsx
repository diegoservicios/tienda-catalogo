import Link from "next/link";
import { ApplianceArt, CATEGORY_ART } from "@/components/ApplianceArt";
import type { Metadata } from "next";
import { SlidersHorizontal, X } from "lucide-react";
import { CATEGORIES, getCategory } from "@/modules/catalog/categories";
import { listBrands, listProducts } from "@/modules/catalog/repository";
import type { ProductFilters } from "@/modules/catalog/types";
import { ProductCard } from "@/components/ProductCard";

type SP = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const many = (v: string | string[] | undefined) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const num = (v: string | undefined) => (v && !Number.isNaN(Number(v)) ? Number(v) : undefined);

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const cat = getCategory(one(sp.categoria) ?? "");
  const q = one(sp.q);
  const marcas = many(sp.marca);
  const brand = marcas.length === 1 ? marcas[0] : undefined;
  return { title: q ? `Resultados para “${q}”` : cat ? `Refacciones de ${cat.name}` : brand ? `Refacciones ${brand}` : "Todas las refacciones" };
}

export default async function ProductosPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const filters: ProductFilters = {
    q: one(sp.q),
    category: one(sp.categoria),
    brands: many(sp.marca),
    min: num(one(sp.min)),
    max: num(one(sp.max)),
    inStock: one(sp.disponible) === "1",
    sort: (one(sp.orden) as ProductFilters["sort"]) ?? "relevancia",
  };
  const [products, brands] = await Promise.all([listProducts(filters), listBrands(filters.category)]);
  const cat = getCategory(filters.category ?? "");

  const art = cat ? CATEGORY_ART[cat.slug] : undefined;
  const oneBrand = filters.brands?.length === 1 ? filters.brands[0] : undefined;
  const title = filters.q ? `Resultados para “${filters.q}”` : cat ? (oneBrand ? `${cat.name} ${oneBrand}` : cat.name) : oneBrand ? `Refacciones ${oneBrand}` : "Todas las refacciones";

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
          <input name="min" type="number" min={0} inputMode="numeric" placeholder="Mín" defaultValue={filters.min} className="w-full rounded-md border border-line px-2 py-1.5" />
          <span>–</span>
          <input name="max" type="number" min={0} inputMode="numeric" placeholder="Máx" defaultValue={filters.max} className="w-full rounded-md border border-line px-2 py-1.5" />
        </div>
      </fieldset>
      <label className="flex items-center gap-2 font-medium">
        <input type="checkbox" name="disponible" value="1" defaultChecked={filters.inStock} className="accent-brand-500" />
        Solo con existencia
      </label>
      <input type="hidden" name="orden" value={filters.sort} />
      <div className="flex gap-2">
        <button className="flex-1 rounded-lg bg-brand-500 px-4 py-2.5 font-semibold text-white hover:bg-brand-600">Aplicar</button>
        <Link href="/productos" className="rounded-lg border border-line px-4 py-2.5 font-medium hover:bg-surface">Limpiar</Link>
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
          <h1 className="font-display text-4xl font-bold uppercase">{title}</h1>
          {cat && !filters.q && <p className="mt-1 text-muted">{cat.description}</p>}
          <p className="mt-1 text-sm text-muted">{products.length} producto{products.length === 1 ? "" : "s"}</p>
        </div>
        <form action="/productos" className="flex items-center gap-2 text-sm">
          {Object.entries(sp).flatMap(([k, v]) =>
            k === "orden" ? [] : many(v).map((val, i) => <input key={`${k}-${i}`} type="hidden" name={k} value={val} />),
          )}
          <label htmlFor="orden" className="text-muted">Ordenar</label>
          <select id="orden" name="orden" defaultValue={filters.sort} className="rounded-lg border border-line bg-white px-3 py-2">
            <option value="relevancia">Relevancia</option>
            <option value="precio-asc">Precio: menor a mayor</option>
            <option value="precio-desc">Precio: mayor a menor</option>
            <option value="nombre">Nombre</option>
          </select>
          <button className="rounded-lg border border-line px-3 py-2 font-medium hover:bg-surface">OK</button>
        </form>
      </div>

      {filters.q && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-700">
          Búsqueda: <strong>{filters.q}</strong>
          <Link href={cat ? `/productos?categoria=${cat.slug}` : "/productos"} aria-label="Quitar búsqueda"><X className="size-4" /></Link>
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-40 rounded-xl border border-line p-4">{FilterForm}</div>
        </aside>
        <details className="rounded-xl border border-line p-4 lg:hidden">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold"><SlidersHorizontal className="size-4" /> Filtros</summary>
          <div className="mt-4">{FilterForm}</div>
        </details>

        <section>
          {products.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-10 text-center">
              <p className="text-lg font-semibold">No encontramos productos con esos filtros.</p>
              <p className="mt-1 text-muted">Prueba con el número de parte impreso en la pieza o escríbenos para ayudarte.</p>
              <Link href="/contacto" className="mt-4 inline-block rounded-lg bg-brand-500 px-5 py-2.5 font-semibold text-white hover:bg-brand-600">Pedir ayuda</Link>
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
