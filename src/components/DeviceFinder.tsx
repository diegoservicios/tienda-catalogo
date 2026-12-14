import { Search, Tag } from "lucide-react";
import { CATEGORIES } from "@/modules/catalog/categories";

/** Dónde suele estar la etiqueta con el modelo de cada aparato */
export const LABEL_TIPS: { name: string; tip: string }[] = [
  { name: "Refrigerador", tip: "Dentro del compartimiento de alimentos, en la pared lateral o arriba; a veces atrás, abajo." },
  { name: "Lavadora", tip: "Bajo la tapa, en el marco; en carga frontal, alrededor de la puerta o atrás." },
  { name: "Estufa", tip: "Al abrir el cajón o la puerta del horno, en el marco; o en la parte trasera." },
  { name: "Microondas", tip: "Dentro, en el marco de la puerta, o en la parte trasera." },
  { name: "Minisplit", tip: "En un costado de la unidad interior (bajo la tapa) y en la condensadora." },
];

const field =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm transition focus:border-navy-400 focus:shadow-[0_0_0_4px_rgb(52_99_165/0.12)] focus:outline-none hover:border-navy-200";

export function DeviceFinder({ brands }: { brands: string[] }) {
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - 1989 }, (_, i) => String(thisYear - i));
  return (
    <section className="mx-auto max-w-7xl px-4 pt-14" aria-labelledby="finder-title">
      <div data-reveal className="relative overflow-hidden rounded-3xl border border-navy-100 bg-gradient-to-br from-navy-50 via-white to-brand-50 p-6 shadow-sm md:p-8">
        <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-navy-600 to-brand-500" />
        <h2 id="finder-title" className="font-display text-3xl font-bold uppercase text-navy-900">Busca por tu aparato</h2>
        <p className="mt-1 text-muted">
          Con el modelo de la etiqueta o el número de parte impreso en la pieza encontramos la refacción exacta.
        </p>
        <form action="/productos" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <label className="text-sm font-medium lg:col-span-1">
            Aparato
            <select name="categoria" className={`${field} mt-1`} defaultValue="">
              <option value="">Cualquiera</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium lg:col-span-1">
            Marca
            <select name="aparato" className={`${field} mt-1`} defaultValue="">
              <option value="">Cualquiera</option>
              {brands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium lg:col-span-1">
            Modelo del aparato
            <input name="modelo" maxLength={60} placeholder="Ej. LT1000PXZA" className={`${field} mt-1`} />
          </label>
          <label className="text-sm font-medium lg:col-span-1">
            Número de parte
            <input name="parte" maxLength={60} placeholder="Ej. 222D6383P001" className={`${field} mt-1`} />
          </label>
          <label className="text-sm font-medium lg:col-span-1">
            Año <span className="font-normal text-muted">(opcional)</span>
            <select name="anio" className={`${field} mt-1`} defaultValue="">
              <option value="">No sé</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end lg:col-span-1">
            <button className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 font-semibold text-white shadow-md shadow-brand-700/25 hover:-translate-y-0.5 hover:bg-brand-600 hover:shadow-lg">
              <Search className="size-4" /> Buscar pieza
            </button>
          </div>
        </form>
        <details className="mt-5 text-sm">
          <summary className="inline-flex cursor-pointer items-center gap-2 font-semibold text-sky-brand">
            <Tag className="size-4" /> ¿Dónde encuentro el modelo de mi aparato?
          </summary>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {LABEL_TIPS.map((t) => (
              <li key={t.name} className="animate-fade-up rounded-lg bg-white p-3 ring-1 ring-navy-100">
                <strong>{t.name}:</strong> <span className="text-muted">{t.tip}</span>
              </li>
            ))}
            <li className="animate-fade-up rounded-lg bg-white p-3 ring-1 ring-navy-100">
              <strong>Número de parte:</strong>{" "}
              <span className="text-muted">viene impreso o en una etiqueta sobre la misma pieza (ej. 222D6383P001).</span>
            </li>
          </ul>
        </details>
      </div>
    </section>
  );
}
