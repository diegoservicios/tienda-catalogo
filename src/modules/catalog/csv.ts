/** CSV compatible con Excel (es-MX): detecta coma o punto y coma, comillas dobles, BOM. */

export const CSV_COLUMNS = [
  "sku",
  "titulo",
  "precio",
  "precio_antes",
  "costo",
  "existencia",
  "categoria",
  "marca",
  "estado",
  "numeros_parte",
  "modelos_compatibles",
  "peso_g",
  "largo_cm",
  "ancho_cm",
  "alto_cm",
  "descripcion",
  "fotos",
] as const;

export type CsvColumn = (typeof CSV_COLUMNS)[number];
export type CsvRow = Partial<Record<CsvColumn, string>>;

export function parseCsv(text: string): { header: string[]; rows: string[][] } {
  text = text.replace(/^﻿/, "");
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";

  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delim) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((x) => x.trim() !== "")) out.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x.trim() !== "")) out.push(row);

  const [header = [], ...rows] = out;
  return { header: header.map((h) => normalizeHeader(h)), rows };
}

function normalizeHeader(h: string) {
  return h.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/(^_|_$)/g, "");
}

export function toRecords(header: string[], rows: string[][]): CsvRow[] {
  return rows.map((r) => {
    const rec: CsvRow = {};
    header.forEach((h, i) => {
      if ((CSV_COLUMNS as readonly string[]).includes(h)) rec[h as CsvColumn] = (r[i] ?? "").trim();
    });
    return rec;
  });
}

const esc = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Evita inyección de fórmulas al abrir en Excel
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
  return /[",\n\r;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function toCsv(rows: CsvRow[]): string {
  const lines = [CSV_COLUMNS.join(","), ...rows.map((r) => CSV_COLUMNS.map((c) => esc(r[c])).join(","))];
  return "﻿" + lines.join("\r\n") + "\r\n";
}

/** Lista separada por | (también acepta saltos de línea) */
export const splitList = (v?: string) => (v ?? "").split(/\s*[|\n]\s*/).map((s) => s.trim()).filter(Boolean);
