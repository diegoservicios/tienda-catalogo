"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { notifyBackInStockSafe } from "@/modules/email/notify";
import { audit, requireStaff } from "@/lib/auth";
import { parseCsv, splitList, toRecords, type CsvRow } from "@/modules/catalog/csv";

export interface ImportReport {
  error?: string;
  applied?: boolean;
  total?: number;
  created?: number;
  updated?: number;
  unchanged?: number;
  stockChanges?: number;
  issues?: { row: number; sku?: string; message: string }[];
  preview?: { row: number; sku: string; action: "crear" | "actualizar" | "sin cambios"; title: string; changes: string[] }[];
}

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 2000;
const STATUS: Record<string, "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED"> = {
  borrador: "DRAFT", draft: "DRAFT",
  activo: "ACTIVE", active: "ACTIVE", publicado: "ACTIVE",
  pausado: "PAUSED", paused: "PAUSED",
  archivado: "ARCHIVED", archived: "ARCHIVED",
};

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 90);

function num(v: string | undefined, { int = false, positive = false } = {}): number | null | "invalid" {
  if (v == null || v === "") return null;
  // "1,490.50" y "1490" → miles con coma; "1,5" → decimal con coma
  let s = v.replace(/[$\s]/g, "");
  s = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || (positive && n <= 0) || (int && !Number.isInteger(n)) || n > 10_000_000) return "invalid";
  return n;
}

interface Parsed {
  row: number;
  sku: string;
  title?: string;
  price?: number;
  compareAtPrice?: number | null;
  cost?: number | null;
  stock?: number;
  categorySlug?: string;
  brand?: string;
  status?: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";
  partNumbers?: string[];
  compatible?: string[];
  weightG?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  description?: string;
  images?: string[];
}

/**
 * Importación masiva por SKU. Solo se actualizan las columnas que traen valor (celda vacía = no tocar).
 * "existencia" funciona como conteo físico: fija el total y deja un movimiento en la bitácora.
 * mode=preview valida y muestra los cambios sin guardar nada.
 */
export async function importCsvAction(_: ImportReport, fd: FormData): Promise<ImportReport> {
  const me = await requireStaff();
  const file = fd.get("file");
  const apply = fd.get("mode") === "apply";
  if (!(file instanceof File) || file.size === 0) return { error: "Selecciona un archivo CSV." };
  if (file.size > MAX_BYTES) return { error: "El archivo supera 2 MB. Divídelo en partes." };

  const text = new TextDecoder("utf-8").decode(await file.arrayBuffer());
  const { header, rows } = parseCsv(text);
  if (!header.includes("sku")) return { error: "Falta la columna “sku”. Descarga la plantilla para ver el formato." };
  if (rows.length === 0) return { error: "El archivo no tiene filas." };
  if (rows.length > MAX_ROWS) return { error: `Máximo ${MAX_ROWS} filas por archivo.` };
  const records = toRecords(header, rows);

  const categories = new Map((await db.category.findMany({ select: { slug: true, name: true, aliases: true } })).flatMap((c) =>
    [c.slug, slugify(c.name), ...c.aliases.map(slugify)].map((k) => [k, c.slug] as const),
  ));

  const issues: NonNullable<ImportReport["issues"]> = [];
  const parsed: Parsed[] = [];
  const seen = new Set<string>();

  records.forEach((r: CsvRow, i) => {
    const row = i + 2; // +1 encabezado, +1 base 1
    const sku = (r.sku ?? "").trim();
    const fail = (message: string) => issues.push({ row, sku, message });
    if (!sku) return fail("Fila sin SKU");
    if (sku.length > 60) return fail("SKU demasiado largo");
    if (seen.has(sku.toLowerCase())) return fail("SKU repetido en el archivo");
    seen.add(sku.toLowerCase());

    const p: Parsed = { row, sku };
    if (r.titulo) {
      if (r.titulo.length < 3 || r.titulo.length > 200) return fail("Título debe tener 3–200 caracteres");
      p.title = r.titulo;
    }
    const price = num(r.precio, { positive: true });
    if (price === "invalid") return fail(`Precio inválido: “${r.precio}”`);
    if (price != null) p.price = price;
    for (const [col, key] of [["precio_antes", "compareAtPrice"], ["costo", "cost"], ["largo_cm", "lengthCm"], ["ancho_cm", "widthCm"], ["alto_cm", "heightCm"]] as const) {
      const n = num(r[col]);
      if (n === "invalid") return fail(`${col} inválido: “${r[col]}”`);
      if (n != null) p[key] = n;
    }
    const w = num(r.peso_g, { int: true });
    if (w === "invalid") return fail(`peso_g inválido: “${r.peso_g}”`);
    if (w != null) p.weightG = w;
    const st = num(r.existencia, { int: true });
    if (st === "invalid") return fail(`Existencia inválida: “${r.existencia}” (entero ≥ 0)`);
    if (st != null) p.stock = st;
    if (r.categoria) {
      const c = categories.get(slugify(r.categoria));
      if (!c) return fail(`Categoría desconocida: “${r.categoria}”`);
      p.categorySlug = c;
    }
    if (r.marca) p.brand = r.marca.slice(0, 60);
    if (r.estado) {
      const s = STATUS[slugify(r.estado)];
      if (!s) return fail(`Estado inválido: “${r.estado}” (borrador, activo, pausado, archivado)`);
      p.status = s;
    }
    if (r.numeros_parte) p.partNumbers = splitList(r.numeros_parte).map((x) => x.toUpperCase());
    if (r.modelos_compatibles) p.compatible = splitList(r.modelos_compatibles);
    if (r.descripcion) p.description = r.descripcion.slice(0, 20000);
    if (r.fotos) {
      const urls = splitList(r.fotos);
      if (urls.some((u) => !/^https:\/\/\S+$/.test(u))) return fail("Las fotos deben ser URLs https separadas por |");
      p.images = urls.slice(0, 12);
    }
    parsed.push(p);
  });

  const existing = new Map(
    (
      await db.variant.findMany({
        where: { sku: { in: parsed.map((p) => p.sku) } },
        include: { inventory: true, product: { include: { category: true, brand: true, images: true, compatible: true } } },
      })
    ).map((v) => [v.sku, v]),
  );

  // Nuevos: título y precio obligatorios
  for (const p of parsed) {
    if (!existing.has(p.sku) && (p.title == null || p.price == null)) {
      issues.push({ row: p.row, sku: p.sku, message: "Producto nuevo: requiere titulo y precio" });
    }
  }
  const valid = parsed.filter((p) => !issues.some((x) => x.row === p.row));

  const preview: NonNullable<ImportReport["preview"]> = [];
  for (const p of valid) {
    const v = existing.get(p.sku);
    if (!v) {
      preview.push({ row: p.row, sku: p.sku, action: "crear", title: p.title!, changes: [`precio ${p.price}`, `existencia ${p.stock ?? 0}`] });
      continue;
    }
    const ch: string[] = [];
    const cmp = (label: string, a: unknown, b: unknown) => {
      if (b !== undefined && String(a ?? "") !== String(b ?? "")) ch.push(`${label}: ${a ?? "—"} → ${b ?? "—"}`);
    };
    cmp("título", v.product.title, p.title);
    cmp("precio", Number(v.price), p.price);
    cmp("precio antes", v.compareAtPrice != null ? Number(v.compareAtPrice) : null, p.compareAtPrice);
    cmp("costo", v.cost != null ? Number(v.cost) : null, p.cost);
    cmp("existencia", v.inventory[0]?.onHand ?? 0, p.stock);
    cmp("categoría", v.product.category?.slug, p.categorySlug);
    cmp("marca", v.product.brand?.name, p.brand);
    cmp("estado", v.product.status, p.status);
    cmp("peso", v.weightG, p.weightG);
    cmp("largo", v.lengthCm != null ? Number(v.lengthCm) : null, p.lengthCm);
    cmp("ancho", v.widthCm != null ? Number(v.widthCm) : null, p.widthCm);
    cmp("alto", v.heightCm != null ? Number(v.heightCm) : null, p.heightCm);
    if (p.partNumbers && p.partNumbers.join("|") !== v.product.partNumbers.join("|")) ch.push("números de parte");
    if (p.compatible && p.compatible.join("|") !== v.product.compatible.map((c) => c.model).join("|")) ch.push("modelos compatibles");
    if (p.description !== undefined && p.description !== (v.product.description ?? "")) ch.push("descripción");
    if (p.images && p.images.join("|") !== v.product.images.map((i) => i.url).join("|")) ch.push(`fotos (${p.images.length})`);
    preview.push({ row: p.row, sku: p.sku, action: ch.length ? "actualizar" : "sin cambios", title: p.title ?? v.product.title, changes: ch });
  }

  const summary = {
    total: records.length,
    created: preview.filter((x) => x.action === "crear").length,
    updated: preview.filter((x) => x.action === "actualizar").length,
    unchanged: preview.filter((x) => x.action === "sin cambios").length,
    stockChanges: preview.filter((x) => x.action === "crear" ? false : x.changes.some((c) => c.startsWith("existencia"))).length,
  };

  if (!apply) return { ...summary, issues, preview: preview.slice(0, 300) };
  if (issues.length) return { ...summary, issues, preview: preview.slice(0, 300), error: "Corrige los errores antes de importar." };

  // ───── Aplicar ─────
  const location = await db.location.findFirstOrThrow();
  const batchId = crypto.randomUUID();
  const brandIds = new Map<string, string>();
  const brandId = async (name?: string) => {
    if (!name) return undefined;
    const slug = slugify(name);
    if (!brandIds.has(slug)) brandIds.set(slug, (await db.brand.upsert({ where: { slug }, update: {}, create: { slug, name } })).id);
    return brandIds.get(slug);
  };
  const catIds = new Map((await db.category.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]));

  const uniqueSlug = async (title: string) => {
    const base = slugify(title) || "producto";
    let slug = base;
    for (let n = 2; await db.product.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${base}-${n}`;
    return slug;
  };

  for (const p of valid) {
    const v = existing.get(p.sku);
    const productData = {
      ...(p.title !== undefined && { title: p.title }),
      ...(p.description !== undefined && { description: p.description }),
      ...(p.status !== undefined && { status: p.status }),
      ...(p.partNumbers !== undefined && { partNumbers: p.partNumbers }),
      ...(p.categorySlug !== undefined && { categoryId: catIds.get(p.categorySlug) }),
      ...(p.brand !== undefined && { brandId: await brandId(p.brand) }),
    };
    const variantData = {
      ...(p.price !== undefined && { price: p.price }),
      ...(p.compareAtPrice !== undefined && { compareAtPrice: p.compareAtPrice }),
      ...(p.cost !== undefined && { cost: p.cost }),
      ...(p.weightG !== undefined && { weightG: p.weightG }),
      ...(p.lengthCm !== undefined && { lengthCm: p.lengthCm }),
      ...(p.widthCm !== undefined && { widthCm: p.widthCm }),
      ...(p.heightCm !== undefined && { heightCm: p.heightCm }),
    };

    if (!v) {
      const stock = p.stock ?? 0;
      await db.product.create({
        data: {
          ...productData,
          title: p.title!,
          slug: await uniqueSlug(p.title!),
          status: p.status ?? "DRAFT",
          origin: "OWN",
          compatible: p.compatible ? { create: p.compatible.map((model) => ({ model })) } : undefined,
          images: p.images ? { create: p.images.map((url, i) => ({ url, sortOrder: i, alt: p.title })) } : undefined,
          variants: {
            create: {
              ...variantData,
              sku: p.sku,
              price: p.price!,
              inventory: { create: { locationId: location.id, onHand: stock } },
              movements: stock
                ? { create: { type: "INITIAL_COUNT", quantity: stock, userId: me.id, refType: "csv", refId: batchId, note: "Importación CSV" } }
                : undefined,
            },
          },
        },
      });
      continue;
    }

    const ops = [];
    if (Object.keys(productData).length) ops.push(db.product.update({ where: { id: v.productId }, data: productData }));
    if (Object.keys(variantData).length) ops.push(db.variant.update({ where: { id: v.id }, data: variantData }));
    if (p.compatible) {
      ops.push(db.compatibleModel.deleteMany({ where: { productId: v.productId } }));
      ops.push(db.compatibleModel.createMany({ data: p.compatible.map((model) => ({ model, productId: v.productId })) }));
    }
    if (p.images && p.images.join("|") !== v.product.images.map((i) => i.url).join("|")) {
      ops.push(db.productImage.deleteMany({ where: { productId: v.productId } }));
      ops.push(db.productImage.createMany({ data: p.images.map((url, i) => ({ url, sortOrder: i, productId: v.productId, alt: v.product.title })) }));
    }
    const lvl = v.inventory[0];
    if (p.stock !== undefined && (lvl?.onHand ?? 0) !== p.stock) {
      const delta = p.stock - (lvl?.onHand ?? 0);
      ops.push(
        lvl
          ? db.inventoryLevel.update({ where: { id: lvl.id }, data: { onHand: p.stock } })
          : db.inventoryLevel.create({ data: { variantId: v.id, locationId: location.id, onHand: p.stock } }),
      );
      ops.push(db.inventoryMovement.create({ data: { variantId: v.id, type: "INITIAL_COUNT", quantity: delta, userId: me.id, refType: "csv", refId: batchId, note: "Importación CSV (conteo)" } }));
    }
    if (ops.length) await db.$transaction(ops);
  }

  await audit(me.id, "catalog.import_csv", "Catalog", batchId, undefined, { file: file.name, ...summary });
  await notifyBackInStockSafe();
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
  return { ...summary, applied: true, issues: [], preview: preview.slice(0, 300) };
}
