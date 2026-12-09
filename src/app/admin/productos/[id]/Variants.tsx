import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { addVariantAction, updateVariantAction } from "@/modules/admin/actions";
import { formatMXN } from "@/lib/format";
import { Card } from "../../ui";

interface V {
  id: string;
  sku: string;
  title: string | null;
  price: number;
  cost: number | null;
  isActive: boolean;
  stock: number;
}

const small = "w-full rounded-md border border-line px-2 py-1.5 text-sm";

export function Variants({ productId, variants }: { productId: string; variants: V[] }) {
  return (
    <Card title={`Variantes (${variants.length})`}>
      <p className="mb-3 text-sm text-muted">
        Usa variantes cuando una misma refacción tiene versiones con distinto precio o existencia (voltaje, tamaño, kit de 1 o 2 piezas…).
        La primera es la principal y se edita también desde el formulario de arriba.
      </p>
      <div className="space-y-2">
        {variants.map((v, i) => (
          <ActionForm key={v.id} action={updateVariantAction} className="grid items-end gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1fr_1.2fr_110px_110px_auto_auto]">
            <input type="hidden" name="id" value={v.id} />
            <div className="text-sm">
              <p className="font-mono text-xs text-muted">{i === 0 ? "Principal · " : ""}SKU</p>
              <p className="font-mono font-semibold">{v.sku}</p>
              <p className="text-xs text-muted">Exist.: <strong className={v.stock <= 0 ? "text-alert" : "text-brand-700"}>{v.stock}</strong></p>
            </div>
            <label className="text-xs font-medium">Nombre<input name="title" defaultValue={v.title ?? ""} placeholder="Ej. 110 V" className={small} /></label>
            <label className="text-xs font-medium">Precio<input name="price" defaultValue={v.price} inputMode="decimal" className={small} /></label>
            <label className="text-xs font-medium">Costo<input name="cost" defaultValue={v.cost ?? ""} inputMode="decimal" className={small} /></label>
            <label className="flex items-center gap-1 pb-2 text-xs font-medium"><input type="checkbox" name="isActive" defaultChecked={v.isActive} className="accent-brand-500" /> Activa</label>
            <Submit className="!px-3 !py-1.5 text-sm">Guardar</Submit>
          </ActionForm>
        ))}
      </div>

      <details className="mt-4 rounded-lg bg-surface p-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand-700">+ Agregar variante</summary>
        <ActionForm action={addVariantAction} className="mt-3 grid gap-3 sm:grid-cols-5">
          <input type="hidden" name="productId" value={productId} />
          <label className="text-sm font-medium sm:col-span-2">Nombre<input name="title" required className={inputCls} placeholder="Ej. Kit 2 piezas" /></label>
          <label className="text-sm font-medium">SKU<input name="sku" required className={`${inputCls} font-mono`} /></label>
          <label className="text-sm font-medium">Precio<input name="price" required inputMode="decimal" className={inputCls} /></label>
          <label className="text-sm font-medium">Costo<input name="cost" inputMode="decimal" className={inputCls} /></label>
          <label className="text-sm font-medium">Existencia inicial<input name="stock" inputMode="numeric" defaultValue={0} className={inputCls} /></label>
          <div className="flex items-end sm:col-span-4"><Submit>Agregar variante</Submit></div>
        </ActionForm>
      </details>
      {variants.length > 1 && (
        <p className="mt-3 text-xs text-muted">En la tienda se mostrará “desde {formatMXN(Math.min(...variants.filter((v) => v.isActive).map((v) => v.price)))}” y un selector de variante.</p>
      )}
    </Card>
  );
}
