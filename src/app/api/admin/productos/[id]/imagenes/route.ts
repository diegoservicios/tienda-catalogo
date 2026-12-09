import { NextResponse } from "next/server";
import { getCurrentUser, audit } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_IMAGE_BYTES, saveImage } from "@/lib/storage";

const MAX_FILES = 10;
const MAX_IMAGES_PER_PRODUCT = 12;

/** Subida de fotos de producto (multipart). Solo STAFF/ADMIN, mismo origen. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role === "CUSTOMER") return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  // Defensa CSRF: la petición debe venir de este mismo sitio
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || new URL(origin).host !== host) return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });

  const { id } = await params;
  const product = await db.product.findUnique({ where: { id }, include: { _count: { select: { images: true } } } });
  if (!product) return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });

  const form = await req.formData();
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return NextResponse.json({ error: "Selecciona al menos una imagen" }, { status: 400 });
  if (files.length > MAX_FILES) return NextResponse.json({ error: `Máximo ${MAX_FILES} imágenes por subida` }, { status: 400 });
  if (product._count.images + files.length > MAX_IMAGES_PER_PRODUCT) {
    return NextResponse.json({ error: `Un producto puede tener hasta ${MAX_IMAGES_PER_PRODUCT} fotos` }, { status: 400 });
  }

  const uploaded: string[] = [];
  const errors: string[] = [];
  let order = product._count.images;
  for (const f of files) {
    if (f.size > MAX_IMAGE_BYTES) {
      errors.push(`${f.name}: supera 5 MB`);
      continue;
    }
    try {
      const url = await saveImage(Buffer.from(await f.arrayBuffer()));
      await db.productImage.create({ data: { productId: id, url, alt: product.title, sortOrder: order++ } });
      uploaded.push(url);
    } catch (e) {
      errors.push(`${f.name}: ${(e as Error).message}`);
    }
  }
  if (uploaded.length) await audit(user.id, "product.images.upload", "Product", id, undefined, { uploaded });
  return NextResponse.json({ uploaded, errors }, { status: uploaded.length ? 200 : 400 });
}
