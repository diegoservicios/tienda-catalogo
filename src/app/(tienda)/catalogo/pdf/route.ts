import { db } from "@/lib/db";
import { catalogPdfFilename } from "@/modules/catalog/book-pdf";

export const dynamic = "force-dynamic";

const CHUNK = 256 * 1024;

/**
 * Último PDF del catálogo. Se envía en partes (streaming): Vercel limita a ~4.5 MB las respuestas
 * enviadas de un golpe y el catálogo completo puede pesar más. La CDN lo guarda una hora.
 * Las visitas nunca lo arman: eso lo hacen el cron diario y el botón del panel.
 */
export async function GET() {
  const pdf = await db.catalogPdf.findFirst({ orderBy: { createdAt: "desc" }, select: { data: true, createdAt: true } });
  if (!pdf) return new Response("El catálogo en PDF se está preparando. Vuelve a intentarlo en unos minutos.", { status: 503, headers: { "Retry-After": "600" } });
  const data = pdf.data;
  let offset = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= data.length) return controller.close();
      controller.enqueue(new Uint8Array(data.subarray(offset, offset + CHUNK)));
      offset += CHUNK;
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${catalogPdfFilename(pdf.createdAt)}"`,
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
