"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requireAdmin } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { disconnect } from "./client";
import { startAuth, finishAuth } from "./oauth";
import { fetchListings, importItem, type ImportResult } from "./importer";
import { applyStockPlan, buildStockPlan, summarize, type SyncSummary } from "./stock-sync";

export async function connectMeliAction() {
  await requireAdmin();
  redirect(await startAuth());
}

/** Para cuando la dirección de regreso no es esta tienda (p. ej. trabajando en tu PC): se pega la dirección completa */
export async function pasteCallbackAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  let url: URL;
  try {
    url = new URL(String(fd.get("url") ?? "").trim());
  } catch {
    return { error: "Pega la dirección completa que aparece en la barra del navegador (empieza con https://)." };
  }
  try {
    await finishAuth(url.searchParams.get("code"), url.searchParams.get("state"), me.id);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/admin/mercadolibre");
  return { ok: "¡Cuenta de Mercado Libre conectada!" };
}

export async function disconnectMeliAction() {
  const me = await requireAdmin();
  await disconnect();
  await audit(me.id, "integration.disconnect", "IntegrationAccount", "mercadolibre");
  revalidatePath("/admin/mercadolibre");
}

export async function fetchListingsAction(_: FormState): Promise<FormState> {
  const me = await requireAdmin();
  const job = await db.syncJob.create({ data: { provider: "mercadolibre", type: "fetch_listings", status: "RUNNING" } });
  try {
    const r = await fetchListings();
    await db.syncJob.update({ where: { id: job.id }, data: { status: "DONE", stats: r, finishedAt: new Date() } });
    await audit(me.id, "meli.fetch_listings", "SyncJob", job.id, undefined, r);
    revalidatePath("/admin/mercadolibre");
    return { ok: `Se leyeron ${r.total} publicaciones (${r.nuevas} nuevas en la lista).` };
  } catch (e) {
    await db.syncJob.update({ where: { id: job.id }, data: { status: "ERROR", error: (e as Error).message, finishedAt: new Date() } });
    return { error: (e as Error).message };
  }
}

const batchSchema = z.object({ ids: z.array(z.string().regex(/^[A-Z]{3}\d+$/)).min(1).max(10), useStock: z.boolean() });

/** Importa hasta 10 publicaciones por llamada; el navegador va mandando lotes y mostrando el avance */
export async function importBatchAction(input: { ids: string[]; useStock: boolean }): Promise<{ results: ImportResult[]; error?: string }> {
  const me = await requireAdmin();
  const parsed = batchSchema.safeParse(input);
  if (!parsed.success) return { results: [], error: "Lote inválido" };
  const results: ImportResult[] = [];
  for (const id of parsed.data.ids) results.push(await importItem(id, { useStock: parsed.data.useStock, userId: me.id }));
  await audit(me.id, "meli.import_batch", "MeliItem", parsed.data.ids.join(","), undefined, {
    useStock: parsed.data.useStock,
    results: results.map((r) => `${r.itemId}:${r.status}`),
  });
  return { results };
}

export async function finishImportAction() {
  await requireAdmin();
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
}

// ───────────── Alinear estado y existencia con Mercado Libre ─────────────

/** Vista previa: lee ML y dice qué cambiaría, sin tocar productos */
export async function previewStockSyncAction(): Promise<{ summary?: SyncSummary; error?: string }> {
  await requireAdmin();
  try {
    const { plans, items } = await buildStockPlan();
    return { summary: summarize(plans, items) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Aplica: activa solo lo que está activo y con existencia en ML; Full = 5 piezas; lo demás activo se pausa */
export async function applyStockSyncAction(): Promise<{ summary?: SyncSummary; error?: string }> {
  const me = await requireAdmin();
  const job = await db.syncJob.create({ data: { provider: "mercadolibre", type: "stock_status_sync", status: "RUNNING" } });
  try {
    const { plans, items } = await buildStockPlan();
    const summary = summarize(plans, items);
    await applyStockPlan(plans, me.id, job.id);
    const stats = { ...summary, cambios: summary.cambios.length };
    await db.syncJob.update({ where: { id: job.id }, data: { status: "DONE", stats, finishedAt: new Date() } });
    await audit(me.id, "meli.stock_status_sync", "SyncJob", job.id, undefined, stats);
    revalidatePath("/", "layout");
    revalidatePath("/admin", "layout");
    return { summary };
  } catch (e) {
    await db.syncJob.update({ where: { id: job.id }, data: { status: "ERROR", error: (e as Error).message, finishedAt: new Date() } });
    return { error: (e as Error).message };
  }
}
