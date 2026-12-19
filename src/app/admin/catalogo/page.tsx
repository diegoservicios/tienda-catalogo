import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Submit } from "@/components/forms";
import { catalogIssues } from "@/modules/catalog/book-data";
import { regenerateCatalogPdfAction } from "@/modules/catalog/book-actions";
import { Card, PageTitle, Stat } from "../ui";

export const metadata = { title: "Catálogo (libro y PDF)" };
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export default async function CatalogoAdmin() {
  await requireAdmin();
  const [last, issues] = await Promise.all([
    db.catalogPdf.findFirst({ orderBy: { createdAt: "desc" }, select: { createdAt: true, bytes: true, pages: true, items: true } }),
    catalogIssues(),
  ]);
  return (
    <>
      <PageTitle title="Catálogo (libro y PDF)">
        <Link href="/catalogo" target="_blank" className="text-sm font-semibold text-sky-brand hover:underline">Ver el libro ↗</Link>
      </PageTitle>
      <p className="mb-6 max-w-3xl text-sm text-muted">
        El libro muestra las piezas publicadas que tienen foto, por aparato y por marca, sin precios. Para mandarlo por WhatsApp comparte el enlace
        del libro o el PDF. El PDF se rearma solo cada día; usa “Regenerar PDF” si acabas de importar piezas.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Piezas en el libro" value={issues.total} />
        <Stat label="Sin aparato" value={issues.noCategory} hint="Van a “Otras refacciones”" tone={issues.noCategory ? "alert" : "default"} />
        <Stat label="Sin marca de aparato" value={issues.noBrand} hint="Van a “Otras marcas”" tone={issues.noBrand ? "alert" : "default"} />
      </div>
      {(issues.noCategory > 0 || issues.noBrand > 0) && (
        <p className="mt-3 text-sm text-muted">
          Para acomodarlas, abre la pieza en <Link href="/admin/productos" className="font-semibold text-sky-brand hover:underline">Productos</Link> y ponle
          su categoría, su marca o los modelos compatibles. Si la marca del aparato aparece en el título, el libro la detecta sola.
        </p>
      )}
      <Card title="PDF del catálogo" className="mt-6 max-w-xl">
        {last ? (
          <p className="text-sm">
            Última versión: <b>{last.createdAt.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" })}</b> ·{" "}
            {last.pages} páginas · {last.items} piezas · {mb(last.bytes)}
          </p>
        ) : (
          <p className="text-sm text-muted">Todavía no se ha generado el PDF.</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <form action={regenerateCatalogPdfAction}>
            <Submit>Regenerar PDF</Submit>
          </form>
          {last && (
            <a href="/catalogo/pdf" target="_blank" className="text-sm font-semibold text-sky-brand hover:underline">Descargar PDF ↗</a>
          )}
        </div>
        <p className="mt-3 text-xs text-muted">Armar el PDF puede tardar uno o dos minutos con muchas piezas.</p>
      </Card>
    </>
  );
}
