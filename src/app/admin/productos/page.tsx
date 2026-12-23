import Link from "next/link";
import { FileSpreadsheet, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { ORIGIN_LABEL, PageTitle, Pill, STATUS_LABEL } from "../ui";
import type { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/auth";

type SP = Promise<{ q?: string; origen?: string; estado?: string; categoria?: string }>;

export const metadata = { title: "Productos" };

export default async function AdminProductos({ searchParams }: { searchParams: SP }) {
  await requireStaff();
  const sp = await searchParams;
  const where: Prisma.ProductWhereInput = {};
  if (sp.origen) where.origin = sp.origen as Prisma.ProductWhereInput["origin"];
  if (sp.estado) where.status = sp.estado as Prisma.ProductWhereInput["status"];
  if (sp.categoria) where.category = { slug: sp.categoria };
  if (sp.q) {
    where.OR = [
      { title: { contains: sp.q, mode: "insensitive" } },
      { variants: { some: { sku: { contains: sp.q, mode: "insensitive" } } } },
      { partNumbers: { has: sp.q.toUpperCase() } },
    ];
  }
  const [products, categories] = await Promise.all([
    db.product.findMany({
      where,
      include: { category: true, variants: { include: { inventory: true }, orderBy: { id: "asc" } } },
      orderBy: { updatedAt: "desc" },
      take: 200,
    }),
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const sel = "rounded-lg border border-line bg-white px-3 py-2 text-sm";
  return (
    <>
      <PageTitle title="Productos">
        <Link href="/admin/productos/marcas" className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-surface">
          Marcas por título
        </Link>
        <Link href="/admin/productos/fotos" className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-surface">
          Fotos
        </Link>
        <Link href="/admin/productos/medidas" className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-surface">
          Pesos y medidas
        </Link>
        <Link href="/admin/productos/importar" className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-surface">
          <FileSpreadsheet className="size-4" /> Importar / exportar
        </Link>
        <Link href="/admin/productos/nuevo" className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600">
          <Plus className="size-4" /> Nuevo producto
        </Link>
      </PageTitle>

      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Buscar título, SKU o no. de parte" className={`${sel} min-w-60 flex-1`} />
        <select name="origen" defaultValue={sp.origen ?? ""} className={sel}>
          <option value="">Todos los orígenes</option>
          {Object.entries(ORIGIN_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="estado" defaultValue={sp.estado ?? ""} className={sel}>
          <option value="">Todos los estados</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select name="categoria" defaultValue={sp.categoria ?? ""} className={sel}>
          <option value="">Todas las categorías</option>
          {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <button className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-surface">Filtrar</button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Producto</th>
              <th className="px-4 py-3">Categoría</th>
              <th className="px-4 py-3">Origen</th>
              <th className="px-4 py-3 text-right">Precio</th>
              <th className="px-4 py-3 text-right">Costo</th>
              <th className="px-4 py-3 text-right">Exist.</th>
              <th className="px-4 py-3">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.map((p) => {
              const v = p.variants[0];
              const lvl = v?.inventory[0];
              const avail = p.variants.reduce((n, x) => n + x.inventory.reduce((m, l) => m + l.onHand - l.reserved, 0), 0);
              const st = STATUS_LABEL[p.status];
              return (
                <tr key={p.id} className="hover:bg-surface/60">
                  <td className="px-4 py-2.5 font-mono text-xs">{v?.sku}{p.variants.length > 1 && <span className="block text-muted">+{p.variants.length - 1} var.</span>}</td>
                  <td className="max-w-80 px-4 py-2.5">
                    <Link href={`/admin/productos/${p.id}`} className="line-clamp-2 font-medium hover:text-brand-700 hover:underline">{p.title}</Link>
                  </td>
                  <td className="px-4 py-2.5 text-muted">{p.category?.name ?? "—"}</td>
                  <td className="px-4 py-2.5">{ORIGIN_LABEL[p.origin]}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{v ? formatMXN(Number(v.price)) : "—"}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted">{v?.cost != null ? formatMXN(Number(v.cost)) : "—"}</td>
                  <td className={`px-4 py-2.5 text-right font-semibold tabular-nums ${lvl && avail <= lvl.lowStockThreshold ? "text-alert" : ""}`}>
                    {p.origin === "ALIEXPRESS" ? "Prov." : avail}
                  </td>
                  <td className="px-4 py-2.5"><Pill tone={st.tone}>{st.label}</Pill></td>
                </tr>
              );
            })}
            {products.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-muted">No hay productos con esos filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">{products.length} productos{products.length === 200 ? " (se muestran los primeros 200)" : ""}.</p>
    </>
  );
}
