import { formatMXN } from "@/lib/format";
import { RETURN_STATUS_ES } from "@/modules/email/templates";
import { updateReturnAction } from "@/modules/returns/actions";
import { RETURN_REASON_ES } from "@/modules/returns/rules";
import { Card, Pill } from "../../ui";

const btn = "rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold hover:bg-surface";
export const RETURN_TONE: Record<string, "brand" | "sky" | "alert" | "muted"> = { REQUESTED: "sky", APPROVED: "brand", REJECTED: "muted", RECEIVED: "brand", REFUNDED: "alert" };

interface Ret {
  id: string;
  status: string;
  kind: string;
  reason: string;
  details: string | null;
  adminNote: string | null;
  refundAmount: unknown;
  createdAt: Date;
  items: { id: string; quantity: number; restock: boolean; orderItem: { titleSnapshot: string; skuSnapshot: string; origin: string; unitPrice: unknown } }[];
}

/** Devoluciones y garantías de un pedido, con sus acciones (aprobar, rechazar, recibir, reembolsar) */
export function ReturnsBox({ returns }: { returns: Ret[] }) {
  if (!returns.length) return null;
  return (
    <Card title="Devoluciones y garantías">
      <div className="space-y-4">
        {returns.map((r) => {
          const value = r.items.reduce((n, i) => n + Number(i.orderItem.unitPrice) * i.quantity, 0);
          return (
            <div key={r.id} className="rounded-xl border border-line p-3 text-sm">
              <p className="flex flex-wrap items-center gap-2">
                <strong>{r.kind === "WARRANTY" ? "Garantía" : "Devolución"}</strong>
                <Pill tone={RETURN_TONE[r.status] ?? "muted"}>{RETURN_STATUS_ES[r.status] ?? r.status}</Pill>
                <span className="text-muted">{r.createdAt.toLocaleDateString("es-MX", { dateStyle: "medium" })}</span>
              </p>
              <p className="mt-1">Motivo: {RETURN_REASON_ES[r.reason] ?? r.reason}</p>
              {r.details && <p className="mt-1 whitespace-pre-line text-muted">“{r.details}”</p>}
              <ul className="mt-2 list-disc pl-5">
                {r.items.map((i) => <li key={i.id}>{i.quantity} × {i.orderItem.titleSnapshot} <span className="text-muted">({i.orderItem.skuSnapshot})</span></li>)}
              </ul>
              {r.adminNote && <p className="mt-2 rounded-lg bg-surface px-2 py-1">Respuesta: {r.adminNote}</p>}
              {r.status === "REFUNDED" && r.refundAmount != null && <p className="mt-1 font-semibold">Reembolsado: {formatMXN(Number(r.refundAmount))}</p>}

              {r.status === "REQUESTED" && (
                <form action={updateReturnAction} className="mt-3 space-y-2">
                  <input type="hidden" name="returnId" value={r.id} />
                  <textarea name="note" rows={2} maxLength={1000} placeholder="Respuesta para el cliente (cómo enviar la pieza, dirección, etc.)" className="w-full rounded-lg border border-line px-2 py-1" />
                  <div className="flex gap-2">
                    <button name="to" value="APPROVED" className={`${btn} text-brand-700`}>Aprobar</button>
                    <button name="to" value="REJECTED" className={`${btn} text-alert`}>No procede</button>
                  </div>
                </form>
              )}
              {r.status === "APPROVED" && (
                <form action={updateReturnAction} className="mt-3 space-y-2">
                  <input type="hidden" name="returnId" value={r.id} />
                  <p className="font-medium">Al recibir la pieza, ¿regresa al inventario?</p>
                  {r.items.map((i) => (
                    <label key={i.id} className="flex items-center gap-2">
                      <input type="checkbox" name={`restock_${i.id}`} defaultChecked={i.restock && i.orderItem.origin !== "ALIEXPRESS"} disabled={i.orderItem.origin === "ALIEXPRESS"} className="accent-brand-500" />
                      {i.orderItem.titleSnapshot}{i.orderItem.origin === "ALIEXPRESS" && " (importada: no entra a tu inventario)"}
                    </label>
                  ))}
                  <button name="to" value="RECEIVED" className={btn}>Marcar como recibida</button>
                </form>
              )}
              {(r.status === "APPROVED" || r.status === "RECEIVED") && (
                <form action={updateReturnAction} className="mt-3 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="returnId" value={r.id} />
                  <label className="flex items-center gap-1">$
                    <input name="refundAmount" type="number" step="0.01" min="0" defaultValue={r.kind === "RETURN" ? value.toFixed(2) : "0"} className="w-28 rounded-lg border border-line px-2 py-1" />
                  </label>
                  <button name="to" value="REFUNDED" className={btn}>{r.kind === "WARRANTY" ? "Cerrar (cambio entregado)" : "Marcar reembolsada"}</button>
                  <span className="w-full text-xs text-muted">El reembolso de dinero se hace en Mercado Pago (Actividad → el pago → Devolver dinero). Aquí solo se registra.</span>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
