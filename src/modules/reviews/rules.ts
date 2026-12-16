import { z } from "zod";

/** Reglas de reseñas sin dependencias del servidor (se prueban aparte). */

export const REVIEW_FOLDER = "resenas";
export const MAX_VIDEO_MB = 50;
export const MAX_BODY = 2000;
export const VIDEO_FORMATS = ["mp4", "mov", "webm"] as const;
/** Pedidos cuyo artículo ya puede reseñarse */
export const REVIEWABLE_STATUSES = ["DELIVERED", "COMPLETED"] as const;

export const reviewInput = z.object({
  orderItemId: z.string().min(1).max(40),
  rating: z.coerce.number().int().min(1, "Elige de 1 a 5 estrellas").max(5, "Elige de 1 a 5 estrellas"),
  body: z.preprocess((v) => (typeof v === "string" ? v.trim() : undefined), z.string().max(MAX_BODY, `Máximo ${MAX_BODY} caracteres`).optional()),
  videoUrl: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : undefined), z.string().url().max(500).optional()),
});

/**
 * public_id de un video subido a NUESTRA cuenta de Cloudinary, en la carpeta de reseñas.
 * null si la URL es de otra cuenta, otro dominio, otra carpeta o no es video.
 */
export function videoPublicId(url: string, cloudName: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.hostname !== "res.cloudinary.com" || u.search || u.hash) return null;
  const m = u.pathname.match(new RegExp(`^/([^/]+)/video/upload/(?:v\\d+/)?(${REVIEW_FOLDER}/[A-Za-z0-9_-]+)\\.(?:${VIDEO_FORMATS.join("|")})$`, "i"));
  if (!m || m[1] !== cloudName) return null;
  return m[2];
}

/** Miniatura que Cloudinary genera del primer segundo del video */
export const posterFor = (videoUrl: string) => videoUrl.replace(/\/video\/upload\//, "/video/upload/so_1/").replace(/\.(mp4|mov|webm)$/i, ".jpg");

export type Stars = 1 | 2 | 3 | 4 | 5;

export function breakdown(ratings: number[]) {
  const byStar: Record<Stars, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of ratings) if (r >= 1 && r <= 5) byStar[r as Stars]++;
  const count = ratings.length;
  return { count, avg: count ? Math.round((ratings.reduce((a, b) => a + b, 0) / count) * 100) / 100 : null, byStar };
}

/** "Juan Pérez López" → "Juan P."; sin nombre, la parte local del correo */
export function publicName(name: string | null | undefined, email: string) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return email.split("@")[0].slice(0, 30);
  return parts.length > 1 ? `${parts[0]} ${parts[1][0].toUpperCase()}.` : parts[0];
}

export const SOURCE_LABEL = { STORE: "Compra verificada", MERCADOLIBRE: "Reseña de Mercado Libre", ALIEXPRESS: "Reseña de AliExpress" } as const;

/** Lo que ve el cliente: nunca dice de qué tienda o proveedor viene la reseña (SOURCE_LABEL es solo para el panel). */
export const PUBLIC_SOURCE_LABEL = { STORE: "Compra verificada", MERCADOLIBRE: "Reseña de comprador", ALIEXPRESS: "Reseña de comprador" } as const;

/** Nombre público del autor: si menciona una tienda o proveedor (p. ej. "Comprador de AliExpress") se muestra solo "Comprador". */
export function publicAuthor(name: string) {
  return /ali\s*express|mercado\s*libre|amazon|temu|shein|alibaba/i.test(name) ? "Comprador" : name;
}
