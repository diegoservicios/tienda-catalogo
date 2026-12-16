import Link from "next/link";
import { AlertTriangle, CheckCircle2, CircleDashed } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { getAliExpressSettings } from "@/lib/settings";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { aeConfig, getAccount } from "@/modules/aliexpress/client";
import { applyAeMarginAction, applyAeRepriceAction, connectAeAction, refetchAeImagesAction, disconnectAeAction, pasteAeCallbackAction, saveAeSettingsAction, syncAeAction } from "@/modules/aliexpress/actions";
import { aeProductsWithoutImages, marginPlan, repricePlan } from "@/modules/aliexpress/importer";
import { Card, PageTitle, Pill } from "../ui";
import { AeImporter } from "./AeImporter";

export const metadata = { title: "AliExpress" };

const STATUS_ES: Record<string, string> = { ACTIVE: "Activo", DRAFT: "Borrador", PAUSED: "Pausado", ARCHIVED: "Archivado" };

export default async function AliExpressPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const cfg = aeConfig();
  const [account, settings, categories, listings, lastSync] = await Promise.all([
    getAccount(),
    getAliExpressSettings(),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
    db.externalListing.findMany({
      where: { channel: "ALIEXPRESS" },
      include: { variant: { include: { product: { select: { id: true, title: true, status: true } }, supplierOffers: true } } },
      orderBy: { variant: { product: { title: "asc" } } },
    }),
    db.syncJob.findFirst({ where: { provider: "aliexpress", type: "sync" }, orderBy: { startedAt: "desc" } }),
  ]);
  const connected = account?.status === "CONNECTED";
  const missing = ["ALIEXPRESS_APP_KEY", "ALIEXPRESS_APP_SECRET", "ALIEXPRESS_REDIRECT_URI"].filter((k) => !process.env[k]);
  const [reprice, noImages, marginRows] = await Promise.all([repricePlan(), aeProductsWithoutImages(), marginPlan()]);
  const changes = ((lastSync?.stats as { cambios?: unknown } | null)?.cambios ?? []) as { product: string; sku: string; change: string }[];
  const step = (done: boolean, n: number, text: React.ReactNode) => (
    <li className="flex gap-3">
      {done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-600" /> : <CircleDashed className="mt-0.5 size-5 shrink-0 text-muted" />}
      <div className="flex-1"><span className="font-semibold">Paso {n}.</span> {text}</div>
    </li>
  );

  return (
    <>
      <PageTitle title="AliExpress" />
      <p className="-mt-4 mb-6 max-w-3xl text-sm text-muted">
        Vende productos de AliExpress sin tenerlos en tu almacén. Usa la API oficial de dropshipping: importas por enlace, la tienda
        revisa existencia y costo, y cuando un cliente paga tú creas el pedido en AliExpress con un clic (lo pagas en tu cuenta de AliExpress).
      </p>
      {sp.ok && <p className="mb-4 rounded-lg bg-brand-50 px-4 py-2 text-sm text-brand-700">¡Cuenta de AliExpress conectada!</p>}
      {sp.error && <p className="mb-4 rounded-lg bg-alert-50 px-4 py-2 text-sm text-alert">{sp.error}</p>}

      <Card className="mb-6">
        <ol className="space-y-4 text-sm">
          {step(
            !missing.length,
            1,
            missing.length ? (
              <>Agrega en <code>.env.local</code>: {missing.map((m) => <code key={m} className="mr-1 rounded bg-surface px-1">{m}</code>)} y reinicia la tienda. Guía en el README.</>
            ) : (
              <>Credenciales cargadas. Dirección de regreso: <code className="break-all rounded bg-surface px-1">{cfg?.redirectUri}</code></>
            ),
          )}
          {step(
            connected,
            2,
            connected ? (
              <span className="inline-flex flex-wrap items-center gap-3">
                Conectado (cuenta {account!.externalAccountId})
                <form action={disconnectAeAction}><button className="text-xs text-alert underline">Desconectar</button></form>
              </span>
            ) : (
              <div className="space-y-3">
                {account?.status === "EXPIRED" && <p className="flex gap-2 text-alert"><AlertTriangle className="size-4" /> La autorización venció; vuelve a conectar.</p>}
                <form action={connectAeAction}>
                  <button disabled={!!missing.length} className="rounded-lg bg-[#E62E04] px-4 py-2 font-semibold text-white hover:brightness-95 disabled:opacity-50">
                    Conectar con AliExpress
                  </button>
                </form>
                <details className="rounded-lg bg-surface p-3">
                  <summary className="cursor-pointer font-medium">¿Después de autorizar llegaste a otra página? Pega aquí la dirección</summary>
                  <p className="mt-2 text-xs text-muted">Copia la dirección completa de la barra (contiene <code>?code=</code>) y pégala <strong>antes de 3 minutos</strong>.</p>
                  <ActionForm action={pasteAeCallbackAction} className="mt-2 flex flex-wrap gap-2">
                    <input name="url" required className={`${inputCls} !mt-0 min-w-72 flex-1`} placeholder="https://…?code=…&state=…" autoComplete="off" />
                    <Submit>Conectar</Submit>
                  </ActionForm>
                </details>
              </div>
            ),
          )}
          {step(
            settings.marginPercent != null,
            3,
            <div>
              <p>Reglas de precio. Precio de venta = producto × (1 + margen); el envío que marca AliExpress se cobra aparte en el checkout más el recargo de envío (p. ej. envío de $200 con 5 % = $210). Ese precio ya incluye IVA, comisión de Mercado Pago y tu ganancia: elige el margen con eso en mente.</p>
              <ActionForm action={saveAeSettingsAction} className="mt-2 flex flex-wrap items-end gap-3">
                <label className="text-sm font-medium">Margen sobre costo (%)
                  <input name="marginPercent" type="number" step="0.1" min="0" required defaultValue={settings.marginPercent ?? ""} className={`${inputCls} w-32`} />
                </label>
                <label className="text-sm font-medium">Recargo sobre el envío (%)
                  <input name="shippingMarkupPercent" type="number" step="0.1" min="0" required defaultValue={settings.shippingMarkupPercent} className={`${inputCls} w-32`} />
                </label>
                <label className="text-sm font-medium">Pausar si el costo sube más de (%)
                  <input name="maxIncreasePercent" type="number" step="0.1" min="0" required defaultValue={settings.maxIncreasePercent} className={`${inputCls} w-32`} />
                </label>
                <label className="flex w-full items-center gap-2 text-sm font-medium">
                  <input type="checkbox" name="autoReprice" defaultChecked={settings.autoReprice} className="accent-brand-500" />
                  Ajustar el precio automáticamente cuando AliExpress cambie el costo (mantiene tu margen; si está apagado, el producto se pausa cuando el costo sube más que el tope)
                </label>
                <Submit>Guardar</Submit>
              </ActionForm>
            </div>,
          )}
          {step(listings.length > 0, 4, <>Importa productos (abajo). Entran como borrador: revísalos en <Link href="/admin/productos?origen=ALIEXPRESS" className="text-sky-brand underline">Productos</Link> y actívalos.</>)}
        </ol>
      </Card>

      {connected && (
        <Card title="Importar producto por enlace" className="mb-6">
          <AeImporter categories={categories} marginSet={settings.marginPercent != null} />
        </Card>
      )}

      {connected && noImages.length > 0 && (
        <Card title={`Productos sin fotos (${noImages.length})`} className="mb-6">
          <p className="mb-3 text-sm text-muted">
            Estos productos se importaron sin fotos. Se vuelven a pedir a AliExpress y se enlazan directo desde sus servidores
            (si AliExpress cambia o borra una foto, tendrás que volver a traerla o subirla a mano).
          </p>
          <ul className="mb-3 max-h-40 overflow-y-auto text-sm">
            {noImages.slice(0, 50).map((p) => <li key={p.id}><Link href={`/admin/productos/${p.id}`} className="hover:underline">{p.title}</Link></li>)}
          </ul>
          <ActionForm action={refetchAeImagesAction} className="flex items-center gap-2">
            <Submit className="!py-1.5 text-sm">Traer fotos de AliExpress</Submit>
          </ActionForm>
        </Card>
      )}

      {reprice.length > 0 && (
        <Card title={`Quitar el envío del precio (${reprice.length})`} className="mb-6">
          <p className="mb-3 text-sm text-muted">
            Estos productos se importaron con el envío dentro del precio. Ahora el envío internacional se cobra aparte en el checkout,
            así que su precio debe bajar a producto × (1 + margen). Revisa y confirma.
          </p>
          <div className="mb-3 max-h-72 overflow-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-1">Producto</th><th className="text-right">Precio actual</th><th className="text-right">Precio nuevo</th><th className="text-right">Envío AE (costo)</th></tr></thead>
              <tbody className="divide-y divide-line">
                {reprice.map((r) => (
                  <tr key={r.variantId}>
                    <td className="py-1">{r.title} <span className="font-mono text-xs text-muted">{r.sku}</span></td>
                    <td className="text-right tabular-nums">{formatMXN(r.price)}</td>
                    <td className="text-right font-semibold tabular-nums">{formatMXN(r.newPrice)}</td>
                    <td className="text-right tabular-nums text-muted">{formatMXN(r.shippingCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ActionForm action={applyAeRepriceAction} className="flex flex-wrap items-center gap-3">
            {reprice.map((r) => <input key={r.variantId} type="hidden" name={`p_${r.variantId}`} value={r.newPrice} />)}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirm" className="accent-brand-500" /> Confirmo el cambio de {reprice.length} precio(s)</label>
            <Submit>Actualizar precios</Submit>
          </ActionForm>
        </Card>
      )}

      {marginRows.length > 0 && (
        <Card title={`Aplicar el margen a productos ya importados (${marginRows.length})`} className="mb-6">
          <p className="mb-3 text-sm text-muted">
            Estos productos no tienen el margen actual de Reglas de precio ({settings.marginPercent} %). Precio nuevo = costo de AliExpress ×
            (1 + margen), redondeado al peso. El envío se sigue cobrando aparte en el checkout. Revisa y confirma.
          </p>
          <div className="mb-3 max-h-72 overflow-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-1">Producto</th><th className="text-right">Costo AE</th><th className="text-right">Precio actual</th><th className="text-right">Precio nuevo</th></tr></thead>
              <tbody className="divide-y divide-line">
                {marginRows.map((r) => (
                  <tr key={r.variantId}>
                    <td className="py-1">{r.title} <span className="font-mono text-xs text-muted">{r.sku}</span></td>
                    <td className="text-right tabular-nums text-muted">{formatMXN(r.cost)}</td>
                    <td className="text-right tabular-nums">{formatMXN(r.price)}</td>
                    <td className="text-right font-semibold tabular-nums">{formatMXN(r.newPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ActionForm action={applyAeMarginAction} className="flex flex-wrap items-center gap-3">
            {marginRows.map((r) => <input key={r.variantId} type="hidden" name={`p_${r.variantId}`} value={r.newPrice} />)}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirm" className="accent-brand-500" /> Confirmo el cambio de {marginRows.length} precio(s)</label>
            <Submit>Aplicar margen</Submit>
          </ActionForm>
        </Card>
      )}

      <Card title={`Productos de AliExpress (${new Set(listings.map((l) => l.variant.productId)).size})`}>
        <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
          {connected && (
            <ActionForm action={syncAeAction} className="flex items-center gap-2">
              <Submit className="!py-1.5 text-sm">Revisar existencia y costos ahora</Submit>
            </ActionForm>
          )}
          {lastSync?.finishedAt && <span className="text-muted">Última revisión: {lastSync.finishedAt.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</span>}
        </div>
        {changes.length > 0 && (
          <ul className="mb-3 max-h-48 overflow-y-auto rounded-lg bg-surface p-3 text-xs">
            {changes.map((c, i) => <li key={i}><strong>{c.sku}</strong> · {c.change}</li>)}
          </ul>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-muted">
              <tr><th className="py-2">Producto</th><th>SKU</th><th>Estado</th><th className="text-right">Existencia AE</th><th className="text-right">Costo</th><th className="text-right">Precio</th><th className="text-right">Margen</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {listings.map((l) => {
                const cost = Number(l.variant.cost ?? 0), price = Number(l.variant.price);
                const margin = cost ? ((price - cost) / cost) * 100 : null;
                return (
                  <tr key={l.id}>
                    <td className="py-2"><Link href={`/admin/productos/${l.variant.product.id}`} className="hover:underline">{l.variant.product.title}</Link>{l.variant.title && <span className="block text-xs text-muted">{l.variant.title}</span>}</td>
                    <td className="font-mono text-xs"><a href={l.url ?? "#"} target="_blank" rel="noopener noreferrer" className="text-sky-brand hover:underline">{l.variant.sku}</a></td>
                    <td><Pill tone={l.variant.product.status === "ACTIVE" ? "brand" : l.variant.product.status === "PAUSED" ? "alert" : "muted"}>{STATUS_ES[l.variant.product.status]}</Pill></td>
                    <td className={`text-right tabular-nums ${!l.lastStock ? "text-alert" : ""}`}>{l.lastStock ?? "—"}</td>
                    <td className="text-right tabular-nums">{formatMXN(cost)}</td>
                    <td className="text-right tabular-nums">{formatMXN(price)}</td>
                    <td className={`text-right tabular-nums ${margin != null && margin < 15 ? "text-alert" : ""}`}>{margin != null ? `${margin.toFixed(0)}%` : "—"}</td>
                  </tr>
                );
              })}
              {!listings.length && <tr><td colSpan={7} className="py-8 text-center text-muted">Aún no hay productos de AliExpress.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
