import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { adjustStockAction } from "@/modules/admin/actions";
import { endOfferAction, startOfferAction } from "@/modules/sales/actions";
import { formatMXN } from "@/lib/format";
import { Card, PageTitle } from "../../ui";
import { ProductForm } from "../ProductForm";
import { ImageManager } from "./ImageManager";
import { Variants } from "./Variants";
import { requireStaff } from "@/lib/auth";

const MOVE_LABEL: Record<string, string> = {
  SALE_WEB: "Venta web",
  RETURN: "Devolución",
  ADJUSTMENT: "Ajuste",
  RESTOCK: "Entrada",
  INITIAL_COUNT: "Conteo",
};

export default async function EditarProducto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  await requireStaff();
  const { id } = await params;
  const { ok } = await searchParams;
  const [p, categories] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        category: true,
        brand: true,
        images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
        compatible: true,
        variants: { orderBy: { id: "asc" }, include: { inventory: true } },
      },
    }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
  ]);
  if (!p) notFound();
  const v = p.variants[0];
  const lvl = v?.inventory[0];
  const variantIds = p.variants.map((x) => x.id);
  const movements = await db.inventoryMovement.findMany({
    where: { variantId: { in: variantIds } },
    include: { variant: { select: { sku: true } } },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const stockOf = (x: (typeof p.variants)[number]) => x.inventory.reduce((n, l) => n + l.onHand - l.reserved, 0);

  return (
    <>
      <Link href="/admin/productos" className="text-sm text-muted hover:underline">← Productos</Link>
      <PageTitle title="Editar producto">
        {p.status === "ACTIVE" && (
          <Link href={`/producto/${p.slug}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-medium text-sky-brand hover:underline">
            Ver en tienda <ExternalLink className="size-4" />
          </Link>
        )}
      </PageTitle>
      {ok && <p className="mb-4 rounded-lg bg-brand-50 px-4 py-2 text-sm text-brand-700">Cambios guardados.</p>}

      <div className="mb-6">
        <ImageManager productId={p.id} images={p.images.map((i) => ({ id: i.id, url: i.url }))} />
      </div>

      <ProductForm
        categories={categories}
        v={{
          id: p.id,
          title: p.title,
          slug: p.slug,
          description: p.description,
          categorySlug: p.category?.slug,
          brand: p.brand?.name,
          origin: p.origin,
          status: p.status,
          featured: p.featured,
          inCatalog: p.inCatalog,
          sku: v?.sku,
          price: v ? Number(v.price) : undefined,
          compareAtPrice: v?.compareAtPrice ? Number(v.compareAtPrice) : null,
          cost: v?.cost != null ? Number(v.cost) : null,
          weightG: v?.weightG,
          lengthCm: v?.lengthCm ? Number(v.lengthCm) : null,
          widthCm: v?.widthCm ? Number(v.widthCm) : null,
          heightCm: v?.heightCm ? Number(v.heightCm) : null,
          lowStockThreshold: lvl?.lowStockThreshold,
          partNumbers: p.partNumbers,
          compatible: p.compatible.map((c) => c.model),
        }}
      />

      <div className="mt-6">
        <Variants
          productId={p.id}
          variants={p.variants.map((x) => ({
            id: x.id,
            sku: x.sku,
            title: x.title,
            price: Number(x.price),
            cost: x.cost != null ? Number(x.cost) : null,
            isActive: x.isActive,
            stock: stockOf(x),
          }))}
        />
      </div>

      {v && (
        <div className="mt-6">
          <Card title="Oferta por tiempo limitado">
            {p.variants.some((x) => x.offerEndsAt) ? (
              <ActionForm action={endOfferAction} className="space-y-3">
                <input type="hidden" name="productId" value={p.id} />
                <p className="text-sm">
                  Oferta activa hasta el{" "}
                  <strong>{p.variants.find((x) => x.offerEndsAt)!.offerEndsAt!.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" })}</strong>
                  {" "}· Precio de oferta {formatMXN(Number(v.price))} (normal {formatMXN(Number(v.regularPrice ?? v.price))}). Al terminar, el precio regresa solo.
                </p>
                <p className="text-xs text-muted">Mientras dure la oferta no cambies el precio en el formulario de arriba: al terminar se restaura el precio normal guardado.</p>
                <Submit>Terminar oferta ahora</Submit>
              </ActionForm>
            ) : (
              <ActionForm action={startOfferAction} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="productId" value={p.id} />
                <label className="text-sm font-medium">Descuento (%)
                  <input name="percent" type="number" min="1" max="89" step="1" required className={`${inputCls} w-28`} />
                </label>
                <label className="text-sm font-medium">Termina (hora de México)
                  <input name="endsAt" type="datetime-local" required className={inputCls} />
                </label>
                <Submit>Empezar oferta</Submit>
                <p className="w-full text-xs text-muted">Se aplica a todas las opciones del producto. La tienda muestra el precio normal tachado y un contador. Al vencer, el precio regresa solo.</p>
              </ActionForm>
            )}
          </Card>
        </div>
      )}

      {v && p.origin !== "ALIEXPRESS" && (
        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
          <Card title="Historial de inventario">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted">
                <tr><th className="py-2">Fecha</th>{p.variants.length > 1 && <th>SKU</th>}<th>Tipo</th><th className="text-right">Cant.</th><th className="pl-4">Nota</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 text-muted">{m.createdAt.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</td>
                    {p.variants.length > 1 && <td className="font-mono text-xs">{m.variant.sku}</td>}
                    <td>{MOVE_LABEL[m.type] ?? m.type}</td>
                    <td className={`text-right font-semibold tabular-nums ${m.quantity < 0 ? "text-alert" : "text-brand-700"}`}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
                    <td className="truncate pl-4 text-muted">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card title="Ajustar existencia">
            <ActionForm action={adjustStockAction}>
              {p.variants.length > 1 ? (
                <label className="block text-sm font-medium">Variante
                  <select name="variantId" className={inputCls}>
                    {p.variants.map((x) => <option key={x.id} value={x.id}>{x.title ?? x.sku} · {stockOf(x)} pzas</option>)}
                  </select>
                </label>
              ) : (
                <>
                  <input type="hidden" name="variantId" value={v.id} />
                  <p className="text-sm">Existencia actual: <strong>{lvl?.onHand ?? 0} pzas</strong>{lvl?.reserved ? ` (${lvl.reserved} apartadas)` : ""}</p>
                </>
              )}
              <label className="block text-sm font-medium">Movimiento
                <select name="type" className={inputCls} defaultValue="RESTOCK">
                  <option value="RESTOCK">Entrada de mercancía (+)</option>
                  <option value="ADJUSTMENT">Ajuste (+/−)</option>
                  <option value="RETURN">Devolución de cliente (+)</option>
                  <option value="INITIAL_COUNT">Conteo físico (fija el total)</option>
                </select>
              </label>
              <label className="block text-sm font-medium">Cantidad
                <input name="quantity" type="number" required className={inputCls} placeholder="Ej. 5 o -2" />
              </label>
              <label className="block text-sm font-medium">Nota
                <input name="note" className={inputCls} placeholder="Motivo del ajuste" />
              </label>
              <Submit className="w-full">Registrar</Submit>
            </ActionForm>
          </Card>
        </div>
      )}
    </>
  );
}
