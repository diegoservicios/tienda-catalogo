/**
 * Reseñas de AliExpress pegadas a mano: CSV (coma o punto y coma) o texto copiado de una hoja de cálculo (tabuladores).
 * Columnas: sku, estrellas, texto, nombre, fecha. Encabezado opcional. Corre también en el navegador (vista previa).
 */

export interface ReviewRow { sku: string; rating: number; body: string | null; authorName: string; reviewedAt: Date; externalId: string }

export const MAX_ROWS = 500;
const DEFAULT_NAME = "Comprador de AliExpress";

function split(text: string): string[][] {
  text = text.replace(/^﻿/, "");
  const first = text.slice(0, text.search(/\r?\n|$/));
  const delim = first.includes("\t") ? "\t" : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delim) row.push(field), (field = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((x) => x.trim())) out.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x.trim())) out.push(row);
  return out;
}

/** 2026-11-02, 02/11/2026 o 2/11/26 (día/mes/año, como en México). Inválida → null */
function parseDate(s: string): Date | null {
  const t = s.trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return null;
}
function valid(y: number, mo: number, d: number) {
  const dt = new Date(Date.UTC(y, mo - 1, d, 12));
  return dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d && dt.getTime() <= Date.now() + 86_400_000 ? dt : null;
}

/** Huella estable (FNV-1a) para no duplicar la misma reseña si se vuelve a pegar */
function fingerprint(s: string) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619);
    h2 = Math.imul(h2 ^ s.charCodeAt(i), 2246822519);
  }
  return `ae-${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}

export function parseReviewRows(text: string): { rows: ReviewRow[]; errors: string[] } {
  let lines = split(text);
  if (lines[0] && /^sku$/i.test(lines[0][0]?.trim() ?? "") && /estrella|rating|calif/i.test(lines[0][1] ?? "")) lines = lines.slice(1);
  const errors: string[] = [];
  if (lines.length > MAX_ROWS) {
    errors.push(`Sólo se leen los primeros ${MAX_ROWS} renglones por vez.`);
    lines = lines.slice(0, MAX_ROWS);
  }
  const rows: ReviewRow[] = [];
  lines.forEach((cols, i) => {
    const n = i + 1;
    const [sku = "", stars = "", body = "", name = "", date = ""] = cols.map((c) => c.trim());
    if (!sku) return errors.push(`Renglón ${n}: falta el SKU.`);
    const rating = Number(stars);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return errors.push(`Renglón ${n}: estrellas deben ser de 1 a 5.`);
    rows.push({
      sku: sku.slice(0, 60),
      rating,
      body: body.slice(0, 2000) || null,
      authorName: name.slice(0, 60) || DEFAULT_NAME,
      reviewedAt: parseDate(date) ?? new Date(),
      externalId: fingerprint([sku, rating, body, name, date].join("|")),
    });
  });
  return { rows, errors };
}
