import { readFile } from "node:fs/promises";
import { detectImage, localPathFor } from "@/lib/storage";

/** Sirve las imágenes guardadas localmente (solo cuando no se usa Cloudinary) */
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const file = localPathFor("/media/" + path.join("/"));
  if (!file) return new Response("No encontrado", { status: 404 });
  try {
    const buf = await readFile(file);
    const kind = detectImage(buf);
    if (!kind) return new Response("No encontrado", { status: 404 });
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": kind.mime,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("No encontrado", { status: 404 });
  }
}
