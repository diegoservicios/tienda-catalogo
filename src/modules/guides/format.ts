/**
 * Guías de reparación: el texto se escribe sencillo en el panel y aquí se convierte en bloques.
 *   "## Título"  → subtítulo
 *   "- texto"    → viñeta
 *   "1. texto"   → paso numerado
 *   línea vacía  → separa párrafos
 * No se interpreta HTML: todo se muestra como texto (seguro).
 */
export type GuideBlock =
  | { type: "h2"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] };

export function parseGuide(body: string): GuideBlock[] {
  const blocks: GuideBlock[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of body.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const h = line.match(/^#{1,3}\s+(.+)/);
    const li = line.match(/^[-*•]\s+(.+)/);
    const ol = line.match(/^\d+[.)]\s+(.+)/);
    if (h) {
      flush();
      blocks.push({ type: "h2", text: h[1] });
    } else if (li || ol) {
      flush();
      const type = li ? "ul" : "ol";
      const text = (li ?? ol)![1];
      const last = blocks[blocks.length - 1];
      if (last && last.type === type) last.items.push(text);
      else blocks.push({ type, items: [text] });
    } else para.push(line);
  }
  flush();
  return blocks;
}

export const guideSlug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);

/** SKUs escritos separados por coma, espacio o renglón */
export const parseSkus = (s: string) => [...new Set(s.split(/[\s,;|]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 12);
