import { ActionForm, Submit } from "@/components/forms";
import { decodeEntities } from "@/modules/catalog/html-text";
import { inputCls } from "@/components/input-class";
import { saveProductAction } from "@/modules/admin/actions";
import { ORIGIN_LABEL, STATUS_LABEL } from "../ui";

interface ProductFormValues {
  id?: string;
  title?: string;
  slug?: string;
  description?: string | null;
  categorySlug?: string;
  brand?: string;
  origin?: string;
  status?: string;
  featured?: boolean;
  inCatalog?: boolean;
  sku?: string;
  price?: number;
  compareAtPrice?: number | null;
  cost?: number | null;
  weightG?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  lowStockThreshold?: number;
  partNumbers?: string[];
  compatible?: string[];
  images?: string[];
}

const label = "block text-sm font-medium";

export function ProductForm({ v, categories }: { v: ProductFormValues; categories: { slug: string; name: string }[] }) {
  return (
    <ActionForm action={saveProductAction} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <div className="space-y-6">
        <section className="space-y-4 rounded-2xl border border-line bg-white p-5">
          <label className={label}>Título
            <input name="title" required defaultValue={v.title} className={inputCls} />
          </label>
          <label className={label}>Descripción
            <textarea name="description" rows={7} defaultValue={decodeEntities(v.description ?? "")} className={inputCls} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>Números de parte <span className="font-normal text-muted">(separados por coma)</span>
              <input name="partNumbers" defaultValue={v.partNumbers?.join(", ")} className={inputCls} placeholder="222D6383P001, 222D6383" />
            </label>
            <label className={label}>Marca
              <input name="brand" defaultValue={v.brand} className={inputCls} placeholder="Mabe, LG, Samsung…" />
            </label>
          </div>
          <label className={label}>Modelos compatibles <span className="font-normal text-muted">(uno por línea)</span>
            <textarea name="compatible" rows={3} defaultValue={v.compatible?.join("\n")} className={inputCls} />
          </label>
          {!v.id && <p className="text-sm text-muted">Las fotos y variantes se agregan después de crear el producto.</p>}
        </section>

        <section className="space-y-4 rounded-2xl border border-line bg-white p-5">
          <h2 className="font-semibold">Precio y costo <span className="text-sm font-normal text-muted">(MXN, precio con IVA)</span></h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className={label}>Precio de venta<input name="price" required inputMode="decimal" defaultValue={v.price} className={inputCls} /></label>
            <label className={label}>Precio anterior<input name="compareAtPrice" inputMode="decimal" defaultValue={v.compareAtPrice ?? ""} className={inputCls} placeholder="Para ofertas" /></label>
            <label className={label}>Costo<input name="cost" inputMode="decimal" defaultValue={v.cost ?? ""} className={inputCls} /></label>
          </div>
          <h2 className="pt-2 font-semibold">Paquete <span className="text-sm font-normal text-muted">(necesario para cotizar envíos)</span></h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <label className={label}>Peso (g)<input name="weightG" inputMode="numeric" defaultValue={v.weightG ?? ""} className={inputCls} /></label>
            <label className={label}>Largo (cm)<input name="lengthCm" inputMode="decimal" defaultValue={v.lengthCm ?? ""} className={inputCls} /></label>
            <label className={label}>Ancho (cm)<input name="widthCm" inputMode="decimal" defaultValue={v.widthCm ?? ""} className={inputCls} /></label>
            <label className={label}>Alto (cm)<input name="heightCm" inputMode="decimal" defaultValue={v.heightCm ?? ""} className={inputCls} /></label>
          </div>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="space-y-4 rounded-2xl border border-line bg-white p-5">
          <label className={label}>Estado
            <select name="status" defaultValue={v.status ?? "DRAFT"} className={inputCls}>
              {Object.entries(STATUS_LABEL).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </label>
          <label className={label}>Origen
            <select name="origin" defaultValue={v.origin ?? "OWN"} className={inputCls}>
              {Object.entries(ORIGIN_LABEL).map(([k, s]) => <option key={k} value={k}>{s}</option>)}
            </select>
          </label>
          <label className={label}>Categoría
            <select name="categorySlug" defaultValue={v.categorySlug ?? ""} className={inputCls}>
              <option value="">Sin categoría</option>
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </label>
          <label className={label}>SKU<input name="sku" required defaultValue={v.sku} className={`${inputCls} font-mono`} /></label>
          <label className={label}>URL (slug) <span className="font-normal text-muted">opcional</span>
            <input name="slug" defaultValue={v.slug} className={`${inputCls} font-mono text-xs`} />
          </label>
          <label className={label}>Alerta de stock bajo (pzas)
            <input name="lowStockThreshold" inputMode="numeric" defaultValue={v.lowStockThreshold ?? 2} className={inputCls} />
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="featured" defaultChecked={v.featured} className="accent-brand-500" /> Producto destacado
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="inCatalog" defaultChecked={v.inCatalog ?? true} className="accent-brand-500" /> Mostrar en el catálogo (libro y PDF)
          </label>
        </section>
        <Submit className="w-full">{v.id ? "Guardar cambios" : "Crear producto"}</Submit>
        <p className="text-xs text-muted">Para quitar un producto de la tienda cámbialo a “Pausado” o “Archivado”. No se borra, para conservar el historial de pedidos.</p>
      </aside>
    </ActionForm>
  );
}
