import Link from "next/link";
import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { ProductCard } from "@/components/ProductCard";
import { CATEGORIES } from "@/modules/catalog/categories";
import { fitsModel } from "@/modules/catalog/compat";
import { listProducts } from "@/modules/catalog/repository";
import { addApplianceAction, deleteApplianceAction } from "@/modules/account/extras-actions";

export const metadata: Metadata = { title: "Mis aparatos" };

export default async function Aparatos() {
  const me = await requireUser("/cuenta/aparatos");
  const [appliances, products] = await Promise.all([
    db.savedAppliance.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" } }),
    listProducts(),
  ]);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-line p-5">
        <h2 className="font-semibold">Guarda el modelo de tus aparatos</h2>
        <p className="mt-1 text-sm text-muted">Te mostramos las piezas que les quedan. El modelo viene en la etiqueta (atrás, dentro de la puerta o debajo de la tapa).</p>
        <ActionForm action={addApplianceAction} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end">
          <label className="block text-sm font-medium">Aparato
            <select name="kind" className={inputCls} defaultValue="">
              <option value="">Elegir…</option>
              {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.short}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Marca
            <input name="brand" maxLength={40} placeholder="Mabe, LG, Whirlpool…" className={inputCls} />
          </label>
          <label className="block text-sm font-medium">Modelo
            <input name="model" required maxLength={60} placeholder="LMA79113VBAB0" className={`${inputCls} font-mono uppercase`} />
          </label>
          <Submit>Guardar</Submit>
        </ActionForm>
      </section>

      {appliances.length === 0 && <p className="text-sm text-muted">Aún no guardas aparatos.</p>}

      {appliances.map((a) => {
        const cat = CATEGORIES.find((c) => c.slug === a.kind);
        const fits = products.filter((p) => fitsModel(a.model, p.compatibleModels, p.partNumbers));
        const search = new URLSearchParams({ modelo: a.model, ...(a.brand ? { aparato: a.brand } : {}), ...(a.kind ? { categoria: a.kind } : {}) });
        return (
          <section key={a.id}>
            <header className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-2xl font-bold uppercase">
                {[cat?.short, a.brand].filter(Boolean).join(" ")} <span className="font-mono text-lg text-sky-brand">{a.model}</span>
              </h3>
              <form action={deleteApplianceAction}>
                <input type="hidden" name="id" value={a.id} />
                <button className="inline-flex items-center gap-1 text-sm text-muted hover:text-alert"><Trash2 className="size-4" aria-hidden /> Quitar</button>
              </form>
            </header>
            {fits.length ? (
              <div className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-3">
                {fits.slice(0, 12).map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            ) : (
              <p className="mt-2 rounded-xl bg-surface p-4 text-sm">
                Aún no tenemos piezas marcadas para este modelo.{" "}
                <Link href={`/productos?${search}`} className="font-semibold text-sky-brand hover:underline">Buscar en el catálogo</Link> o pídenos una cotización.
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
