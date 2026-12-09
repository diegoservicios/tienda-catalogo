import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Almacenamiento de imágenes de producto.
 * - Si existe CLOUDINARY_URL (cloudinary://API_KEY:API_SECRET@CLOUD_NAME) se suben a Cloudinary
 *   con firma generada en el servidor (la llave secreta nunca llega al navegador).
 * - Si no, en desarrollo se guardan en public/uploads. En producción (Vercel) el disco es de
 *   solo lectura, así que sin Cloudinary la subida se rechaza con un mensaje claro.
 */

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
];

/** Valida por contenido real (no por la extensión que manda el navegador) */
export function detectImage(buf: Buffer) {
  return SIGNATURES.find((s) => s.test(buf)) ?? null;
}

function cloudinaryConfig() {
  const url = process.env.CLOUDINARY_URL;
  if (!url) return null;
  const m = url.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
  if (!m) throw new Error("CLOUDINARY_URL con formato inválido");
  return { apiKey: m[1], apiSecret: m[2], cloudName: m[3] };
}

export function storageMode(): "cloudinary" | "local" | "none" {
  if (process.env.CLOUDINARY_URL) return "cloudinary";
  return process.env.NODE_ENV === "production" && process.env.VERCEL ? "none" : "local";
}

export async function saveImage(buf: Buffer, folder = "productos"): Promise<string> {
  const kind = detectImage(buf);
  if (!kind) throw new Error("Formato no permitido. Usa JPG, PNG o WebP.");
  if (buf.length > MAX_IMAGE_BYTES) throw new Error("La imagen supera 5 MB.");

  const cfg = cloudinaryConfig();
  if (cfg) {
    const timestamp = Math.floor(Date.now() / 1000);
    const params = `folder=${folder}&timestamp=${timestamp}`;
    const signature = createHash("sha1").update(params + cfg.apiSecret).digest("hex");
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(buf)], { type: kind.mime }));
    form.append("api_key", cfg.apiKey);
    form.append("timestamp", String(timestamp));
    form.append("folder", folder);
    form.append("signature", signature);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, { method: "POST", body: form });
    const json = (await res.json()) as { secure_url?: string; error?: { message: string } };
    if (!res.ok || !json.secure_url) throw new Error(`Cloudinary: ${json.error?.message ?? res.status}`);
    return json.secure_url;
  }

  if (storageMode() === "none") {
    throw new Error("Falta configurar Cloudinary (CLOUDINARY_URL) para subir imágenes en producción.");
  }
  const dir = path.join(LOCAL_ROOT, folder);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${kind.ext}`;
  await writeFile(path.join(dir, name), buf);
  return `/media/${folder}/${name}`;
}

/** Carpeta local (fuera de /public: Next solo sirve /public con lo que existía al compilar) */
export const LOCAL_ROOT = path.join(process.cwd(), "storage", "uploads");

/** Ruta segura dentro de LOCAL_ROOT para una URL /media/...; null si intenta salirse */
export function localPathFor(url: string): string | null {
  if (!url.startsWith("/media/")) return null;
  const file = path.resolve(LOCAL_ROOT, "." + url.slice("/media".length));
  return file.startsWith(LOCAL_ROOT + path.sep) ? file : null;
}

/** Borra archivos locales; en Cloudinary se conservan (se pueden limpiar desde su consola) */
export async function deleteImage(url: string) {
  const file = localPathFor(url);
  if (file) await unlink(file).catch(() => {});
}
