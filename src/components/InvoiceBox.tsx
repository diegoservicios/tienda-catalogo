import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { requestInvoiceAction, retryInvoiceAction } from "@/modules/invoices/actions";
import { CFDI_USES, TAX_REGIMES } from "@/modules/sales/rules";

interface Inv { status: string; rfc: string; invoiceUrl: string | null; adminNote: string | null }

/** Solicitud de factura en el pedido del cliente */
export function InvoiceBox({ orderId, email, invoice }: { orderId: string; email: string; invoice: Inv | null }) {
  if (invoice?.status === "ISSUED") {
    return (
      <section className="mt-6 rounded-2xl border border-line p-5 text-sm">
        <h2 className="font-semibold">Factura</h2>
        <p className="mt-1">Emitida para el RFC {invoice.rfc}.{invoice.adminNote ? ` ${invoice.adminNote}` : ""}</p>
        {invoice.invoiceUrl && <a href={invoice.invoiceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold text-sky-brand underline">Descargar factura</a>}
      </section>
    );
  }
  if (invoice?.status === "REQUESTED") {
    return (
      <section className="mt-6 rounded-2xl border border-line p-5 text-sm">
        <h2 className="font-semibold">Factura</h2>
        <p className="mt-1">Recibimos tu solicitud para el RFC {invoice.rfc}. Te la mandamos por correo en cuanto la emitamos.</p>
      </section>
    );
  }
  if (invoice?.status === "REJECTED") {
    return (
      <section className="mt-6 rounded-2xl border border-alert/30 p-5 text-sm">
        <h2 className="font-semibold">Factura: revisa tus datos</h2>
        <p className="mt-1">{invoice.adminNote}</p>
        <ActionForm action={retryInvoiceAction} className="mt-3">
          <input type="hidden" name="orderId" value={orderId} />
          <Submit>Corregir mis datos</Submit>
        </ActionForm>
      </section>
    );
  }
  return (
    <details className="mt-6 rounded-2xl border border-line p-5 text-sm">
      <summary className="cursor-pointer font-semibold">¿Necesitas factura? Solicítala aquí</summary>
      <p className="mt-2 text-muted">Escribe tus datos tal como aparecen en tu Constancia de Situación Fiscal.</p>
      <ActionForm action={requestInvoiceAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="orderId" value={orderId} />
        <label className="block font-medium">RFC
          <input name="rfc" required maxLength={13} autoComplete="off" className={`${inputCls} uppercase`} />
        </label>
        <label className="block font-medium">Código postal fiscal
          <input name="postalCode" required inputMode="numeric" maxLength={5} className={inputCls} />
        </label>
        <label className="block font-medium sm:col-span-2">Nombre o razón social (sin “S.A. de C.V.”)
          <input name="legalName" required maxLength={254} className={`${inputCls} uppercase`} />
        </label>
        <label className="block font-medium">Régimen fiscal
          <select name="taxRegime" required defaultValue="" className={inputCls}>
            <option value="" disabled>Elige…</option>
            {Object.entries(TAX_REGIMES).map(([k, v]) => <option key={k} value={k}>{k} – {v}</option>)}
          </select>
        </label>
        <label className="block font-medium">Uso del CFDI
          <select name="cfdiUse" required defaultValue="G03" className={inputCls}>
            {Object.entries(CFDI_USES).map(([k, v]) => <option key={k} value={k}>{k} – {v}</option>)}
          </select>
        </label>
        <label className="block font-medium sm:col-span-2">Correo para recibir la factura
          <input name="email" type="email" defaultValue={email} className={inputCls} />
        </label>
        <div className="sm:col-span-2"><Submit>Solicitar factura</Submit></div>
      </ActionForm>
    </details>
  );
}
