import { ActionForm, Submit } from "@/components/forms";
import { formatMXN } from "@/lib/format";
import { cancelLabelAction, createLabelAction, refreshShipmentAction } from "@/modules/shipping/actions";
import { TRACK_ES } from "@/modules/shipping/labels";

interface Shipment {
  id: string;
  provider: string;
  status: string;
  service: string | null;
  trackingNumber: string | null;
  labelUrl: string | null;
  cost: unknown;
  price: unknown;
  error: string | null;
  events: { id: string; description: string | null; location: string | null; occurredAt: Date }[];
}

interface Props {
  fulfillmentId: string;
  paid: boolean;
  configured: boolean;
  shipments: Shipment[];
}

/** Guía de paquetería (Skydropx) para un paquete del almacén */
export function SkydropxBox({ fulfillmentId, paid, configured, shipments }: Props) {
  const sh = shipments.filter((s) => s.provider === "skydropx").at(-1) ?? null;
  const canCreate = paid && configured && (!sh || ["QUOTED", "ERROR", "CANCELLED"].includes(sh.status));
  if (!sh && !configured) return null;

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-line p-3 text-sm">
      <p className="font-semibold">Guía de paquetería (Skydropx)</p>
      {sh && (
        <div className="space-y-1">
          <p>
            {sh.service ?? "Servicio por elegir"} · <strong>{TRACK_ES[sh.status] ?? sh.status}</strong>
          </p>
          <p className="text-muted">
            {sh.price != null && `Cobrado al cliente ${formatMXN(Number(sh.price))}`}
            {sh.cost != null && ` · costo Skydropx ${formatMXN(Number(sh.cost))}`}
          </p>
          {sh.trackingNumber && <p>Guía: <span className="font-mono">{sh.trackingNumber}</span></p>}
          {sh.error && <p className="rounded bg-alert-50 px-2 py-1 text-alert">{sh.error}</p>}
          {sh.labelUrl && sh.status !== "CANCELLED" && (
            <a href={sh.labelUrl} target="_blank" rel="noopener noreferrer" className="inline-block font-semibold text-sky-brand underline">
              Descargar etiqueta (PDF)
            </a>
          )}
          {sh.events.length > 0 && (
            <ol className="mt-2 space-y-1 border-l-2 border-line pl-3 text-xs">
              {sh.events.slice(0, 6).map((e) => (
                <li key={e.id}>
                  <span className="text-muted">{e.occurredAt.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</span> · {e.description}
                  {e.location && ` (${e.location})`}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {!paid && <p className="text-muted">Cuando el cliente pague podrás generar la guía.</p>}
      {paid && !configured && <p className="text-muted">Configura Skydropx (credenciales y remitente) para generar guías desde aquí.</p>}

      {canCreate && (
        <ActionForm action={createLabelAction} className="space-y-2">
          <input type="hidden" name="fulfillmentId" value={fulfillmentId} />
          <label className="flex items-start gap-2">
            <input type="checkbox" name="confirm" className="mt-1 accent-brand-500" />
            <span>
              Confirmo generar la guía{sh?.service ? ` con ${sh.service}` : " con la paquetería más económica"}. Se cobra de mis créditos de Skydropx
              {sh?.status === "QUOTED" ? " (si la tarifa del cliente venció, se vuelve a cotizar el mismo servicio)." : "."}
            </span>
          </label>
          <Submit className="!py-1.5 text-sm">Generar guía</Submit>
        </ActionForm>
      )}

      {sh && sh.status !== "QUOTED" && sh.status !== "CANCELLED" && sh.status !== "ERROR" && (
        <div className="flex flex-wrap gap-2">
          <ActionForm action={refreshShipmentAction}>
            <input type="hidden" name="shipmentId" value={sh.id} />
            <Submit className="!py-1.5 text-sm">Actualizar rastreo</Submit>
          </ActionForm>
          {["LABEL_PENDING", "LABEL_CREATED"].includes(sh.status) && (
            <ActionForm action={cancelLabelAction} className="flex items-center gap-2">
              <input type="hidden" name="shipmentId" value={sh.id} />
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="confirm" className="accent-brand-500" /> confirmar</label>
              <Submit className="!bg-white !py-1.5 text-sm !text-alert ring-1 ring-line">Cancelar guía</Submit>
            </ActionForm>
          )}
        </div>
      )}
    </div>
  );
}
