import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { applyBrandsAction } from "@/modules/catalog/brand-actions";
import { planBrands } from "@/modules/catalog/brand-plan";
import { Card, PageTitle, Pill } from "../../ui";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Marcas por título" };

const STATUS = { ACTIVE: "Activo", DRAFT: "Borrador", PAUSED: "Pausado", ARCHIVED: "Archivado" } as Record<string, string>;

export default async function MarcasPage() {
  await requireStaff();
  const { total, changes } = await planBrands();
  const list = (b: string[]) => (b.length ? b.join(", ") : <span className="text-muted">Sin marca</span>);
  return (
    <>
      <PageTitle title="Marcas por título" />
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Cada producto va en las marcas que dice su título: si dice <em>Daewoo</em> va en Daewoo; si dice varias
        (<em>Supra Avera Axcent Rynox</em>) aparece en todas. Si el título no nombra ninguna, se queda la marca de Mercado Libre solo si es una
        marca real (no «OEM», «Genérica» ni medidas).
      </p>
      <Card title="Revisar y aplicar">
        <p className="mb-3 text-sm text-muted">{changes.length} de {total} producto(s) cambian.</p>
        {changes.length > 0 && (
          <ActionForm action={applyBrandsAction} className="mb-4"><Submit>Aplicar {changes.length} cambio(s)</Submit></ActionForm>
        )}
        {changes.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-muted">
                <tr><th className="py-2 pr-2">Producto</th><th className="pr-2">Estado</th><th className="pr-2">Antes</th><th>Después</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {changes.map((c) => (
                  <tr key={c.id}>
                    <td className="py-1.5 pr-2"><Link href={`/admin/productos/${c.id}`} className="hover:underline">{c.title}</Link></td>
                    <td className="pr-2"><Pill tone="muted">{STATUS[c.status] ?? c.status}</Pill></td>
                    <td className="pr-2 text-muted">{list(c.before)}</td>
                    <td className="font-medium">{list(c.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
