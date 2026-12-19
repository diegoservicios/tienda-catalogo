import Link from "next/link";
import { CheckCircle2, CircleDashed, ExternalLink, AlertTriangle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { getAccount, meliConfig, meliGet } from "@/modules/mercadolibre/client";
import { connectMeliAction, disconnectMeliAction, fetchListingsAction, pasteCallbackAction } from "@/modules/mercadolibre/actions";
import { Card, PageTitle } from "../ui";
import { ImportPanel, type Row } from "./ImportPanel";
import { StockSyncPanel } from "./StockSyncPanel";

export const metadata = { title: "Mercado Libre" };
export const maxDuration = 300; // leer todas las publicaciones puede tardar

export default async function MercadoLibrePage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const cfg = meliConfig();
  const account = await getAccount();
  let nickname: string | null = null;
  let apiError: string | null = null;
  if (account) {
    try {
      nickname = (await meliGet<{ nickname: string }>("/users/me")).nickname;
    } catch (e) {
      apiError = (e as Error).message;
    }
  }

  const items = await db.meliItem.findMany({ orderBy: [{ importedAt: { sort: "asc", nulls: "first" } }, { title: "asc" }] });
  const skus = items.map((i) => i.sku).filter((s): s is string => !!s);
  const inStore = new Set((await db.variant.findMany({ where: { sku: { in: skus } }, select: { sku: true } })).map((v) => v.sku));
  const rows: Row[] = items.map((i) => ({
    itemId: i.itemId,
    title: i.title,
    sku: i.sku,
    price: Number(i.price),
    available: i.available,
    status: i.status,
    permalink: i.permalink,
    thumbnail: i.thumbnail,
    pictures: i.pictures,
    variations: i.variations,
    productId: i.productId,
    error: i.error,
    inStore: !!i.sku && inStore.has(i.sku),
    isFull: (i.data as { shipping?: { logistic_type?: string } })?.shipping?.logistic_type === "fulfillment",
  }));
  const lastFetch = await db.syncJob.findFirst({ where: { provider: "mercadolibre", type: "fetch_listings", status: "DONE" }, orderBy: { startedAt: "desc" } });

  const missing = ["MELI_CLIENT_ID", "MELI_CLIENT_SECRET", "MELI_REDIRECT_URI"].filter((k) => !process.env[k]);
  const step = (done: boolean, n: number, text: React.ReactNode) => (
    <li className="flex gap-3">
      {done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-600" /> : <CircleDashed className="mt-0.5 size-5 shrink-0 text-muted" />}
      <div><span className="font-semibold">Paso {n}.</span> {text}</div>
    </li>
  );

  return (
    <>
      <PageTitle title="Mercado Libre" />
      <p className="-mt-4 mb-6 max-w-3xl text-sm text-muted">
        Trae fotos, títulos, descripciones, marca y números de parte de tus publicaciones. <strong>Solo lectura:</strong> no cambia nada
        en Mercado Libre y no sincroniza existencias ni ventas. Los productos nuevos entran como <em>borrador</em> para que los revises.
      </p>
      {sp.ok && <p className="mb-4 rounded-lg bg-brand-50 px-4 py-2 text-sm text-brand-700">¡Cuenta de Mercado Libre conectada!</p>}
      {sp.error && <p className="mb-4 rounded-lg bg-alert-50 px-4 py-2 text-sm text-alert">{sp.error}</p>}

      <Card className="mb-6">
        <ol className="space-y-4 text-sm">
          {step(
            !missing.length,
            1,
            missing.length ? (
              <>Agrega en <code>.env.local</code> (o en Vercel): {missing.map((m) => <code key={m} className="mr-1 rounded bg-surface px-1">{m}</code>)} y reinicia la tienda.</>
            ) : (
              <>Credenciales cargadas. Dirección de regreso registrada: <code className="break-all rounded bg-surface px-1">{cfg?.redirectUri}</code></>
            ),
          )}
          {step(
            !!nickname,
            2,
            nickname ? (
              <span className="inline-flex flex-wrap items-center gap-3">
                Conectado como <strong>{nickname}</strong>
                <form action={disconnectMeliAction}><button className="text-xs text-alert underline">Desconectar</button></form>
              </span>
            ) : (
              <div className="space-y-3">
                <p>Autoriza a la tienda a <em>leer</em> tus publicaciones. Debes entrar con la cuenta principal (no colaborador).</p>
                {apiError && <p className="flex gap-2 text-alert"><AlertTriangle className="size-4 shrink-0" /> {apiError}</p>}
                <form action={connectMeliAction}>
                  <button disabled={!!missing.length} className="rounded-lg bg-[#FFE600] px-4 py-2 font-semibold text-ink hover:brightness-95 disabled:opacity-50">
                    Conectar con Mercado Libre
                  </button>
                </form>
                <details className="rounded-lg bg-surface p-3">
                  <summary className="cursor-pointer font-medium">¿Después de autorizar llegaste a otra página? Pega aquí la dirección</summary>
                  <p className="mt-2 text-xs text-muted">
                    Mientras la tienda no esté publicada, Mercado Libre te regresa a la dirección registrada. Copia la dirección completa de la
                    barra del navegador (contiene <code>?code=</code>) y pégala aquí antes de 10 minutos.
                  </p>
                  <ActionForm action={pasteCallbackAction} className="mt-2 flex flex-wrap gap-2">
                    <input name="url" required className={`${inputCls} !mt-0 min-w-72 flex-1`} placeholder="https://…?code=TG-…&state=…" autoComplete="off" />
                    <Submit>Conectar</Submit>
                  </ActionForm>
                </details>
              </div>
            ),
          )}
          {step(
            items.length > 0,
            3,
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Lee tus publicaciones{lastFetch ? <> (última lectura: {lastFetch.startedAt.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}, {items.length} en lista)</> : null}.
              </span>
              {nickname && (
                <ActionForm action={fetchListingsAction} className="flex items-center gap-2">
                  <Submit className="!py-1.5 text-sm">{items.length ? "Volver a leer" : "Leer publicaciones"}</Submit>
                </ActionForm>
              )}
            </div>,
          )}
          {step(rows.some((r) => r.productId), 4, <>Elige cuáles importar (abajo). Después revísalos en <Link href="/admin/productos?estado=DRAFT" className="text-sky-brand underline">Productos → borradores</Link> y actívalos.</>)}
        </ol>
      </Card>

      {nickname && <StockSyncPanel />}
      {rows.length > 0 && <ImportPanel rows={rows} connected={!!nickname} />}
      {!cfg && (
        <p className="mt-4 text-xs text-muted">
          <ExternalLink className="mr-1 inline size-3" />
          Crea la aplicación en developers.mercadolibre.com.mx → Mis aplicaciones. La guía paso a paso está en el README del proyecto.
        </p>
      )}
    </>
  );
}
