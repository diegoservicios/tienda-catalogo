import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Document, Image, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import { getCompany } from "@/lib/settings";
import { whatsappUrl } from "@/modules/quotes/message";
import { buildChapters, compatLabel, paginate, prettyPhone, type BookEntry, type BookPage } from "./book";
import { loadBookItems } from "./book-data";
import { toPdfJpegs } from "./book-images";

/** Colores de globals.css (el PDF no lee Tailwind) */
const C = { navy900: "#0e2241", navy700: "#1b3d6e", navy200: "#b4c8e6", brand: "#1fa34a", sky: "#1479c2", alert: "#e1251b", ink: "#0f1d33", muted: "#5d687a", line: "#e2e8f0" };

const s = StyleSheet.create({
  page: { padding: 28, fontFamily: "Helvetica", fontSize: 9, color: C.ink, backgroundColor: "#ffffff" },
  dark: { padding: 28, fontFamily: "Helvetica", color: "#ffffff", backgroundColor: C.navy900, alignItems: "center", justifyContent: "center" },
  stripe: { position: "absolute", left: 0, right: 0, height: 8 },
  h1: { fontFamily: "Helvetica-Bold", fontSize: 30, textTransform: "uppercase", marginTop: 28, textAlign: "center" },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 20, textTransform: "uppercase", color: C.navy900 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderBottomWidth: 2, borderBottomColor: C.brand, paddingBottom: 4, marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, flexGrow: 1, alignContent: "flex-start" },
  cell: { width: 178, height: 214, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 6 },
  photo: { width: 164, height: 130, objectFit: "contain" },
  noPhoto: { width: 164, height: 130, backgroundColor: C.line, borderRadius: 4 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 8.5, marginTop: 4, maxLines: 2, textOverflow: "ellipsis" },
  small: { fontSize: 7.5, color: C.muted, marginTop: 2, maxLines: 1, textOverflow: "ellipsis" },
  ask: { marginTop: "auto", backgroundColor: C.brand, color: "#ffffff", fontFamily: "Helvetica-Bold", fontSize: 7.5, textAlign: "center", paddingVertical: 3, borderRadius: 4, textDecoration: "none" },
  foot: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 4, marginTop: 8, fontSize: 7.5, color: C.muted },
});

type Ctx = { company: string; whatsapp: string | null; logo: Buffer; photos: Map<string, Buffer | null>; total: number };

const ask = (ctx: Ctx, e: BookEntry) =>
  ctx.whatsapp ? whatsappUrl(ctx.whatsapp, `Hola, ¿tienen disponible ${e.title}${e.partNumbers[0] ? ` (${e.partNumbers[0]})` : ""}?`) : null;

function Foot({ n, ctx }: { n: number; ctx: Ctx }) {
  return (
    <View style={s.foot} fixed>
      <Text style={{ fontFamily: "Helvetica-Bold", color: C.navy700 }}>{ctx.company.toUpperCase()}</Text>
      {ctx.whatsapp ? <Text>WhatsApp {prettyPhone(ctx.whatsapp)}</Text> : <Text> </Text>}
      <Text>{n}</Text>
    </View>
  );
}

function Stripes() {
  return (
    <>
      <View style={[s.stripe, { top: 0, backgroundColor: C.brand }]} />
      <View style={[s.stripe, { bottom: 0, backgroundColor: C.sky }]} />
    </>
  );
}

function PdfPage({ page, n, ctx }: { page: BookPage; n: number; ctx: Ctx }) {
  const id = `p${n}`;
  switch (page.kind) {
    case "cover":
      return (
        <Page size="LETTER" style={s.dark}>
          <Stripes />
          <View id={id} style={{ backgroundColor: "#ffffff", borderRadius: 12, padding: 10 }}>
            <Image src={{ data: ctx.logo, format: "jpg" }} style={{ width: 330 }} />
          </View>
          <Text style={s.h1}>Catálogo de refacciones</Text>
          <Text style={{ color: C.navy200, marginTop: 8, fontSize: 12 }}>Piezas para línea blanca y electrodomésticos · {new Date().getFullYear()}</Text>
          {ctx.whatsapp && <Text style={{ marginTop: 28, backgroundColor: C.brand, padding: "8 16", borderRadius: 16, fontFamily: "Helvetica-Bold", fontSize: 12 }}>WhatsApp {prettyPhone(ctx.whatsapp)}</Text>}
        </Page>
      );
    case "index":
      return (
        <Page size="LETTER" style={s.page}>
          <Text id={id} style={s.h2}>Contenido</Text>
          <View style={{ width: 50, height: 3, backgroundColor: C.brand, marginTop: 4, marginBottom: 14 }} />
          {page.chapters.length === 0 && <Text style={{ color: C.muted }}>Pronto agregaremos piezas a este catálogo.</Text>}
          {page.chapters.map((c) => (
            <Link key={c.slug} src={`#p${c.page}`} style={{ flexDirection: "row", paddingVertical: 5, textDecoration: "none", color: C.ink, fontSize: 12 }}>
              <Text style={{ flexGrow: 1 }}>{c.name}</Text>
              <Text style={{ color: C.muted }}>{c.page}</Text>
            </Link>
          ))}
          <View style={{ flexGrow: 1 }} />
          <Foot n={n} ctx={ctx} />
        </Page>
      );
    case "chapter":
      return (
        <Page size="LETTER" style={[s.dark, { backgroundColor: C.navy700 }]}>
          <Stripes />
          <Text id={id} style={[s.h1, { marginTop: 0, fontSize: 34 }]}>{page.chapter.name}</Text>
          <Text style={{ color: C.navy200, marginTop: 10, fontSize: 12, maxWidth: 380, textAlign: "center" }}>{page.chapter.description}</Text>
          <Text style={{ marginTop: 24, fontSize: 11, maxWidth: 420, textAlign: "center" }}>{page.chapter.brands.join("  ·  ")}</Text>
          <Text style={{ position: "absolute", bottom: 20, right: 28, fontSize: 8, color: C.navy200 }}>{n}</Text>
        </Page>
      );
    case "items":
      return (
        <Page size="LETTER" style={s.page}>
          <View id={id} style={s.head}>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 14, textTransform: "uppercase", color: C.navy900 }}>
              {page.brand}
              {page.continued ? " (continuación)" : ""}
            </Text>
            <Text style={{ fontSize: 8, color: C.sky, textTransform: "uppercase" }}>{page.chapterName}</Text>
          </View>
          <View style={s.grid}>
            {page.entries.map((e) => {
              const photo = ctx.photos.get(e.image);
              const href = ask(ctx, e);
              const models = compatLabel(e.models);
              return (
                <View key={e.id} style={s.cell} wrap={false}>
                  {photo ? <Image src={{ data: photo, format: "jpg" }} style={s.photo} /> : <View style={s.noPhoto} />}
                  <Text style={s.title}>{e.title}</Text>
                  {e.partNumbers[0] ? <Text style={s.small}>No. parte {e.partNumbers[0]}</Text> : null}
                  {models ? <Text style={[s.small, { color: C.sky }]}>Modelos: {models}</Text> : null}
                  {href ? <Link src={href} style={s.ask}>Preguntar por WhatsApp</Link> : null}
                </View>
              );
            })}
          </View>
          <Foot n={n} ctx={ctx} />
        </Page>
      );
    case "back":
      return (
        <Page size="LETTER" style={s.dark}>
          <Stripes />
          <View id={id} style={{ backgroundColor: "#ffffff", borderRadius: 12, padding: 10 }}>
            <Image src={{ data: ctx.logo, format: "jpg" }} style={{ width: 260 }} />
          </View>
          <Text style={{ marginTop: 24, color: C.navy200, fontSize: 12, maxWidth: 360, textAlign: "center" }}>
            ¿No encuentras tu pieza? Mándanos el modelo de tu aparato y te ayudamos a encontrarla.
          </Text>
          {ctx.whatsapp && (
            <Link src={whatsappUrl(ctx.whatsapp, "Hola, vi su catálogo de refacciones y busco una pieza.")} style={{ marginTop: 20, color: "#ffffff", backgroundColor: C.brand, padding: "8 16", borderRadius: 16, fontFamily: "Helvetica-Bold", fontSize: 12, textDecoration: "none" }}>
              WhatsApp {prettyPhone(ctx.whatsapp)}
            </Link>
          )}
          <Text style={{ position: "absolute", bottom: 20, right: 28, fontSize: 8, color: C.navy200 }}>{n}</Text>
        </Page>
      );
  }
}

export async function renderCatalogPdf(pages: BookPage[], company: { whatsapp: string | null; name: string }): Promise<{ data: Buffer; pages: number }> {
  const urls = pages.flatMap((p) => (p.kind === "items" ? p.entries.map((e) => e.image) : []));
  const [photos, logo] = await Promise.all([toPdfJpegs(urls), readFile(path.join(process.cwd(), "public", "logo.jpg"))]);
  const ctx: Ctx = { company: company.name, whatsapp: company.whatsapp, logo, photos, total: pages.length };
  const data = await renderToBuffer(
    <Document title="Catálogo de refacciones" author={company.name} language="es-MX">
      {pages.map((p, i) => (
        <PdfPage key={i} page={p} n={i + 1} ctx={ctx} />
      ))}
    </Document>,
  );
  return { data: Buffer.from(data), pages: pages.length };
}

/** Arma el PDF con las piezas actuales, lo guarda y borra las versiones anteriores */
export async function regenerateCatalogPdf(): Promise<{ bytes: number; pages: number; items: number }> {
  const [items, company] = await Promise.all([loadBookItems(), getCompany()]);
  const { data, pages } = await renderCatalogPdf(paginate(buildChapters(items)), company);
  const saved = await db.catalogPdf.create({ data: { data: new Uint8Array(data), bytes: data.length, pages, items: items.length }, select: { id: true, createdAt: true } });
  await db.catalogPdf.deleteMany({ where: { createdAt: { lt: saved.createdAt } } });
  return { bytes: data.length, pages, items: items.length };
}

export const catalogPdfFilename = (d = new Date()) =>
  `catalogo-servicios-especializados-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}.pdf`;
