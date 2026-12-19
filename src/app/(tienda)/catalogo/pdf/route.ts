import { db } from "@/lib/db";
import { catalogPdfFilename, regenerateCatalogPdf } from "@/modules/catalog/book-pdf";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Último PDF del catálogo; si todavía no existe ninguno, lo arma en ese momento. */
export async function GET() {
  let pdf = await db.catalogPdf.findFirst({ orderBy: { createdAt: "desc" }, select: { data: true, createdAt: true } });
  if (!pdf) {
    await regenerateCatalogPdf();
    pdf = await db.catalogPdf.findFirst({ orderBy: { createdAt: "desc" }, select: { data: true, createdAt: true } });
  }
  if (!pdf) return new Response("El catálogo no está disponible por ahora.", { status: 503 });
  return new Response(new Uint8Array(pdf.data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${catalogPdfFilename(pdf.createdAt)}"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
