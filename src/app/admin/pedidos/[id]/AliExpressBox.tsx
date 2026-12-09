import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { formatMXN } from "@/lib/format";
import { linkAeOrderAction, placeAeOrderAction, refreshAeOrderAction } from "@/modules/aliexpress/actions";

interface Props {
  fulfillmentId: string;
  paid: boolean;
  connected: boolean;
  estimatedCost: number;
  supplierOrder: { externalOrderId: string | null; status: string; lastError: string | null; needsManualAction: boolean } | null;
}

const STATUS_ES: Record<string, string> = {
  PLACING: "Creando pedido…",
  PLACED_UNPAID: "Creado en AliExpress · falta pagarlo",
  PLACED_MANUAL: "Registrado a mano",
  ERROR: "Error al crear",
  PLACE_ORDER_SUCCESS: "Creado · falta pagarlo",
  WAIT_SELLER_SEND_GOODS: "Pagado · el vendedor lo prepara",
  SELLER_PART_SEND_GOODS: "Enviado parcialmente",
  WAIT_BUYER_ACCEPT_GOODS: "En camino",
  FUND_PROCESSING: "Procesando pago",
  FINISH: "Terminado",
  IN_CANCEL: "Cancelándose",
};

/** Surtido de un paquete de AliExpress desde el detalle del pedido */
export function AliExpressBox({ fulfillmentId, paid, connected, estimatedCost, supplierOrder: so }: Props) {
  if (!paid) return <p className="mt-3 text-sm text-muted">Cuando el cliente pague, aquí podrás crear el pedido en AliExpress.</p>;
  const hidden = <input type="hidden" name="fulfillmentId" value={fulfillmentId} />;
  return (
    <div className="mt-3 space-y-3 rounded-lg border border-line p-3 text-sm">
      <p className="font-semibold">Pedido al proveedor (AliExpress)</p>
      {so?.externalOrderId ? (
        <>
          <p>
            No. AliExpress: <span className="font-mono">{so.externalOrderId}</span> · {so.status.split(",").map((s) => STATUS_ES[s] ?? s).join(", ")}
          </p>
          {so.needsManualAction && (
            <p className="rounded bg-alert-50 px-2 py-1 text-alert">
              Paga este pedido en tu cuenta de AliExpress (app o web → Mis pedidos → Pendientes de pago). La tienda no paga sola.
            </p>
          )}
          {connected && (
            <ActionForm action={refreshAeOrderAction}>
              {hidden}
              <Submit className="!py-1.5 text-sm">Consultar estado y rastreo</Submit>
            </ActionForm>
          )}
        </>
      ) : (
        <>
          {so?.lastError && <p className="rounded bg-alert-50 px-2 py-1 text-alert">Último intento: {so.lastError}</p>}
          {connected ? (
            <ActionForm action={placeAeOrderAction} className="space-y-2">
              {hidden}
              <label className="flex items-start gap-2">
                <input type="checkbox" name="confirm" className="mt-1 accent-brand-500" />
                <span>
                  Confirmo crear la compra en AliExpress con la dirección del cliente (costo estimado {formatMXN(estimatedCost)}). Quedará pendiente de pago en mi cuenta.
                </span>
              </label>
              <Submit className="!py-1.5 text-sm">Crear pedido en AliExpress</Submit>
            </ActionForm>
          ) : (
            <p className="text-muted">AliExpress no está conectado: haz la compra a mano en AliExpress y registra aquí su número.</p>
          )}
          <details>
            <summary className="cursor-pointer text-sky-brand">¿Ya lo compraste a mano? Registrar número de pedido</summary>
            <ActionForm action={linkAeOrderAction} className="mt-2 flex flex-wrap gap-2">
              {hidden}
              <input name="aeOrderId" required inputMode="numeric" placeholder="Número de pedido de AliExpress" className={`${inputCls} !mt-0 w-64`} />
              <Submit className="!py-1.5 text-sm">Registrar</Submit>
            </ActionForm>
          </details>
        </>
      )}
    </div>
  );
}
