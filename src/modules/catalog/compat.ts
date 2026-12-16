/**
 * "¿Le queda a mi aparato?": compara el modelo que escribe el cliente con los modelos compatibles
 * y números de parte de la pieza. Ignora mayúsculas, espacios, guiones, puntos y diagonales
 * ("WH-23x 10030" = "WH23X10030").
 */
export const normModel = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const MIN_MODEL_LEN = 4;

export type CompatAnswer =
  | { result: "yes"; matches: string[] }
  | { result: "no" } // la pieza tiene lista de modelos y el suyo no aparece
  | { result: "unknown" } // la pieza no tiene lista de modelos
  | { result: "short" }; // escribió muy poco para comparar

export function checkCompat(input: string, models: string[], partNumbers: string[] = []): CompatAnswer {
  const q = normModel(input);
  if (q.length < MIN_MODEL_LEN) return { result: "short" };
  const candidates = [...models, ...partNumbers];
  const matches = candidates.filter((m) => {
    const n = normModel(m);
    // "Mabe LMA79113VBAB0" contiene "LMA79113VBAB0"; el cliente también puede escribir el modelo con sufijos de color
    return n.length >= MIN_MODEL_LEN && (n.includes(q) || q.includes(n));
  });
  if (matches.length) return { result: "yes", matches };
  return models.length ? { result: "no" } : { result: "unknown" };
}

/** ¿La pieza le queda a alguno de los modelos guardados? (Mis aparatos) */
export const fitsModel = (model: string, models: string[], partNumbers: string[] = []) => checkCompat(model, models, partNumbers).result === "yes";
