import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { issueInvoiceAction, rejectInvoiceAction } from "@/modules/invoices/actions";
import { CFDI_USES, TAX_REGIMES } from "@/modules/sales/rules";
import { Card, PageTitle, Pill } from "../ui";

export const metadata = { title: "Facturas" };

const STATUS = { REQUESTED: { label: "Por emitir", tone: "alert" }, ISSUED: { label: "Emitida", tone: "brand" }, REJECTED: { label: "No procede", tone: "muted" } } as const;

export default async function FacturasPage() {
  await requireStaff();
  const invoices = await db.invoiceRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { order: { select: { id: true, number: true, total: true, paidAt: true } } },
  });
  const open = invoices.filter((i) => i.status === "REQUESTED");
  const rest = invoices.filter((i) => i.status !== "REQUESTED");

  return (
    <>
      <PageTitle title="Facturas" />
      <p className="-mt-4 mb-6 max-w-3xl text-sm text-muted">
        Los clientes piden factura desde su pedido (hasta 30 días después de pagar). Tímbrala en el portal del SAT o en tu sistema de facturación con estos
        datos y luego márcala como emitida: el cliente recibe un correo con el enlace que pongas.
      </p>

      <Card title={`Por emitir (${open.length})`} className="mb-6">
        {open.length === 0 && <p className="text-sm text-muted">No hay solicitudes pendientes.</p>}
        <ul className="divide-y divide-line">
          {open.map((i) => (
            <li key={i.id} className="space-y-3 py-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/admin/pedidos/${i.order.id}`} className="font-mono font-semibold text-sky-brand hover:underline">{i.order.number}</Link>
                <span className="tabular-nums">{formatMXN(Number(i.order.total))} · pagado {i.order.paidAt?.toLocaleDateString("es-MX", { dateStyle: "medium" }) ?? "—"}</span>
              </div>
              <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                <div><dt className="inline text-muted">RFC: </dt><dd className="inline select-all font-mono font-semibold">{i.rfc}</dd></div>
                <div><dt className="inline text-muted">Razón social: </dt><dd className="inline select-all font-semibold">{i.legalName}</dd></div>
                <div><dt className="inline text-muted">Régimen: </dt><dd className="inline">{i.taxRegime} – {TAX_REGIMES[i.taxRegime] ?? ""}</dd></div>
                <div><dt className="inline text-muted">C.P. fiscal: </dt><dd className="inline font-mono">{i.postalCode}</dd></div>
                <div><dt className="inline text-muted">Uso CFDI: </dt><dd className="inline">{i.cfdiUse} – {CFDI_USES[i.cfdiUse] ?? ""}</dd></div>
                <div><dt className="inline text-muted">Correo: </dt><dd className="inline">{i.email}</dd></div>
              </dl>
              <div className="grid gap-3 lg:grid-cols-2">
                <ActionForm action={issueInvoiceAction} className="space-y-2 rounded-xl bg-surface p-3">
                  <input type="hidden" name="id" value={i.id} />
                  <label className="block font-medium">Enlace a la factura (PDF/XML, opcional)
                    <input name="invoiceUrl" type="url" placeholder="https://…" className={inputCls} />
                  </label>
                  <label className="block font-medium">Nota para el cliente (opcional)
                    <input name="adminNote" maxLength={500} className={inputCls} />
                  </label>
                  <Submit className="!py-1.5 text-sm">Marcar como emitida</Submit>
                </ActionForm>
                <ActionForm action={rejectInvoiceAction} className="space-y-2 rounded-xl bg-surface p-3">
                  <input type="hidden" name="id" value={i.id} />
                  <label className="block font-medium">Motivo (lo ve el cliente; podrá corregir sus datos)
                    <input name="adminNote" required maxLength={500} placeholder="El RFC no coincide con la razón social en el SAT." className={inputCls} />
                  </label>
                  <Submit className="!py-1.5 text-sm">No procede</Submit>
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Historial">
        {rest.length === 0 && <p className="text-sm text-muted">Todavía no hay facturas emitidas.</p>}
        <ul className="divide-y divide-line">
          {rest.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span>
                <Link href={`/admin/pedidos/${i.order.id}`} className="font-mono font-semibold text-sky-brand hover:underline">{i.order.number}</Link>
                <span className="ml-2 font-mono">{i.rfc}</span> <span className="text-muted">{i.legalName}</span>
              </span>
              <span className="flex items-center gap-2">
                {i.invoiceUrl && <a href={i.invoiceUrl} target="_blank" rel="noopener noreferrer" className="text-sky-brand hover:underline">Ver</a>}
                <Pill tone={STATUS[i.status].tone}>{STATUS[i.status].label}</Pill>
                <span className="text-xs text-muted">{(i.issuedAt ?? i.createdAt).toLocaleDateString("es-MX", { dateStyle: "medium" })}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
