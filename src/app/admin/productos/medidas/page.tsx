import Link from "next/link";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { applyEstimatesAction, importMeliDimsAction, saveMeasuresAction } from "@/modules/catalog/dims-actions";
import { Card, PageTitle, Pill } from "../../ui";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Pesos y medidas" };

const SOURCE = {
  ESTIMATED: { label: "Estimado", tone: "alert" },
  MERCADOLIBRE: { label: "Mercado Libre", tone: "sky" },
  MANUAL: { label: "Manual", tone: "brand" },
} as const;

export default async function MedidasPage() {
  await requireStaff();
  const variants = await db.variant.findMany({
    where: { product: { origin: { not: "ALIEXPRESS" }, status: { in: ["ACTIVE", "DRAFT", "PAUSED"] } } },
    include: { product: { select: { id: true, title: true, status: true } } },
    orderBy: [{ dimsSource: { sort: "asc", nulls: "first" } }, { product: { title: "asc" } }],
  });
  const missing = variants.filter((v) => v.weightG == null).length;
  const estimated = variants.filter((v) => v.dimsSource === "ESTIMATED").length;
  const num = (v: unknown) => (v == null ? "" : String(Number(v)));

  return (
    <>
      <PageTitle title="Pesos y medidas" />
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Skydropx cotiza con el peso y las medidas de cada pieza <strong>ya empacada en su bolsa</strong>. Con eso la tienda elige el empaque
        (Configuración → Paquetería). Los valores <em>estimados</em> son aproximados: pesa y mide tus piezas cuando puedas y corrígelos aquí.
      </p>
      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <Card title="Rellenar automáticamente">
          <p className="mb-3 text-sm text-muted">{missing} sin peso · {estimated} estimadas. No se tocan las capturadas a mano ni las de Mercado Libre.</p>
          <div className="flex flex-wrap gap-3">
            <ActionForm action={applyEstimatesAction} className="space-y-2"><Submit>Estimar las que faltan</Submit></ActionForm>
            <ActionForm action={importMeliDimsAction} className="space-y-2"><Submit className="bg-sky-brand hover:bg-sky-brand/90">Traer de Mercado Libre</Submit></ActionForm>
          </div>
        </Card>
      </div>
      <Card>
        <ActionForm action={saveMeasuresAction}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-muted">
                <tr><th className="py-2 pr-2">Producto</th><th className="pr-2">Fuente</th><th className="w-24 pr-2">Peso (g)</th><th className="w-20 pr-2">Largo</th><th className="w-20 pr-2">Ancho</th><th className="w-20">Alto (cm)</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {variants.map((v) => {
                  const src = v.dimsSource ? SOURCE[v.dimsSource] : null;
                  return (
                    <tr key={v.id}>
                      <td className="py-1.5 pr-2">
                        <Link href={`/admin/productos/${v.product.id}`} className="hover:underline">{v.product.title}{v.title ? ` – ${v.title}` : ""}</Link>
                        <span className="ml-2 font-mono text-xs text-muted">{v.sku}</span>
                      </td>
                      <td className="pr-2">{src ? <Pill tone={src.tone}>{src.label}</Pill> : <Pill tone="muted">Sin dato</Pill>}</td>
                      <td className="pr-2"><input name={`w_${v.id}`} defaultValue={v.weightG ?? ""} inputMode="numeric" className={inputCls} /></td>
                      <td className="pr-2"><input name={`l_${v.id}`} defaultValue={num(v.lengthCm)} inputMode="decimal" className={inputCls} /></td>
                      <td className="pr-2"><input name={`a_${v.id}`} defaultValue={num(v.widthCm)} inputMode="decimal" className={inputCls} /></td>
                      <td><input name={`h_${v.id}`} defaultValue={num(v.heightCm)} inputMode="decimal" className={inputCls} /></td>
                    </tr>
                  );
                })}
                {!variants.length && <tr><td colSpan={6} className="py-3 text-muted">No hay productos propios.</td></tr>}
              </tbody>
            </table>
          </div>
          <Submit>Guardar cambios</Submit>
        </ActionForm>
      </Card>
    </>
  );
}
