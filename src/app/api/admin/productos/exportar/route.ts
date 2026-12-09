import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { toCsv, type CsvRow } from "@/modules/catalog/csv";

const STATUS_ES = { DRAFT: "borrador", ACTIVE: "activo", PAUSED: "pausado", ARCHIVED: "archivado" } as const;

/** Exporta el catálogo (una fila por SKU). ?plantilla=1 descarga solo el encabezado + un ejemplo. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "CUSTOMER") return new Response("No autorizado", { status: 401 });

  const url = new URL(req.url);
  let rows: CsvRow[];
  if (url.searchParams.get("plantilla")) {
    rows = [{
      sku: "EJEMPLO-001",
      titulo: "Ejemplo: bomba de desagüe para lavadora",
      precio: "450",
      costo: "220",
      existencia: "3",
      categoria: "lavadoras",
      marca: "Mabe",
      estado: "borrador",
      numeros_parte: "WH23X10030|290D1201P001",
      modelos_compatibles: "LMA79113VBAB0|LMH72201WBAB0",
      peso_g: "600",
      largo_cm: "15", ancho_cm: "12", alto_cm: "10",
      descripcion: "Borra esta fila antes de importar.",
    }];
  } else {
    const variants = await db.variant.findMany({
      include: { inventory: true, product: { include: { category: true, brand: true, images: { orderBy: { sortOrder: "asc" } }, compatible: true } } },
      orderBy: [{ product: { title: "asc" } }, { id: "asc" }],
    });
    rows = variants.map((v) => ({
      sku: v.sku,
      titulo: v.product.title,
      precio: String(v.price),
      precio_antes: v.compareAtPrice?.toString(),
      costo: v.cost?.toString(),
      existencia: String(v.inventory.reduce((n, l) => n + l.onHand, 0)),
      categoria: v.product.category?.slug,
      marca: v.product.brand?.name,
      estado: STATUS_ES[v.product.status],
      numeros_parte: v.product.partNumbers.join("|"),
      modelos_compatibles: v.product.compatible.map((c) => c.model).join("|"),
      peso_g: v.weightG?.toString(),
      largo_cm: v.lengthCm?.toString(),
      ancho_cm: v.widthCm?.toString(),
      alto_cm: v.heightCm?.toString(),
      descripcion: v.product.description ?? "",
      fotos: v.product.images.filter((i) => i.url.startsWith("https://")).map((i) => i.url).join("|"),
    }));
  }

  const date = new Date().toISOString().slice(0, 10);
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${url.searchParams.get("plantilla") ? "plantilla-productos" : `productos-${date}`}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
