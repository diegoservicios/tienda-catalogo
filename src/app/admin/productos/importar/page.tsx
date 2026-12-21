import Link from "next/link";
import { Download } from "lucide-react";
import { db } from "@/lib/db";
import { CSV_COLUMNS } from "@/modules/catalog/csv";
import { Card, PageTitle } from "../../ui";
import { ImportForm } from "./ImportForm";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Importar productos" };

const HELP: Partial<Record<(typeof CSV_COLUMNS)[number], string>> = {
  sku: "Obligatorio. Si ya existe, se actualiza ese producto; si no, se crea.",
  titulo: "Obligatorio para productos nuevos.",
  precio: "Obligatorio para nuevos. Con IVA incluido. Ej. 1490 o 1,490.50",
  existencia: "Conteo físico: fija el total (no suma). Queda en la bitácora.",
  categoria: "Clave o nombre de la categoría (ver abajo).",
  estado: "borrador, activo, pausado o archivado. Nuevos sin estado → borrador.",
  numeros_parte: "Varios separados por |",
  modelos_compatibles: "Varios separados por |",
  fotos: "URLs https separadas por | (reemplazan las fotos actuales).",
};

export default async function ImportarProductos() {
  await requireStaff();
  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } });
  const btn = "inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-surface";
  return (
    <>
      <Link href="/admin/productos" className="text-sm text-muted hover:underline">← Productos</Link>
      <PageTitle title="Importar / exportar">
        <a href="/api/admin/productos/exportar?plantilla=1" className={btn}><Download className="size-4" /> Plantilla</a>
        <a href="/api/admin/productos/exportar" className={btn}><Download className="size-4" /> Exportar catálogo</a>
      </PageTitle>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <ImportForm />
        <div className="space-y-4">
          <Card title="Cómo funciona">
            <ol className="list-decimal space-y-1.5 pl-5 text-sm">
              <li>Exporta el catálogo (o baja la plantilla) y ábrelo en Excel.</li>
              <li>Edita o agrega filas. <strong>Celda vacía = no se cambia.</strong></li>
              <li>Guarda como CSV UTF-8 y súbelo aquí.</li>
              <li>Revisa la vista previa y presiona <em>Importar</em>.</li>
            </ol>
          </Card>
          <Card title="Columnas">
            <dl className="space-y-1.5 text-sm">
              {CSV_COLUMNS.map((c) => (
                <div key={c}><dt className="inline font-mono text-xs font-semibold">{c}</dt>{HELP[c] && <dd className="inline text-muted"> — {HELP[c]}</dd>}</div>
              ))}
            </dl>
          </Card>
          <Card title="Categorías">
            <ul className="grid grid-cols-2 gap-1 text-xs">
              {categories.map((c) => <li key={c.slug}><span className="font-mono">{c.slug}</span></li>)}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
