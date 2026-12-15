/**
 * Lector de CSV compatible con Excel en español: detecta tabulador (pegado de una hoja), punto y coma o coma;
 * comillas dobles (con comas y saltos de línea dentro); quita el BOM; salta renglones vacíos.
 * Sin dependencias del servidor: también corre en el navegador (vistas previas).
 */
export function parseDelimited(text: string): string[][] {
  text = text.replace(/^﻿/, "");
  const first = text.slice(0, text.search(/\r?\n|$/));
  const delim = first.includes("\t") ? "\t" : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const endRow = () => {
    row.push(field);
    field = "";
    if (row.some((x) => x.trim())) out.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delim) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      endRow();
    } else field += c;
  }
  endRow();
  return out;
}
