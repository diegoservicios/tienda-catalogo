/**
 * Dirección pública de la tienda, sin "/" final.
 * APP_URL (si se configuró) → dominio de producción que da Vercel → localhost.
 */
export function siteUrl(): string {
  const fromEnv = process.env.APP_URL?.trim();
  if (fromEnv && !fromEnv.includes("localhost")) return fromEnv.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/$/, "")}`;
  return (fromEnv || "http://localhost:3000").replace(/\/$/, "");
}

/** Convierte una ruta o URL de imagen en dirección completa (Google exige URLs absolutas) */
export const absoluteUrl = (pathOrUrl: string, base = siteUrl()) =>
  /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${base}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
