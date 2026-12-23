/** Servidor de fotos de Mercado Libre: lo único que se copia (nunca una dirección cualquiera). */
export const MELI_PHOTO_PREFIX = "https://http2.mlstatic.com/";

export function isMeliPhoto(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.host === "http2.mlstatic.com";
  } catch {
    return false;
  }
}
