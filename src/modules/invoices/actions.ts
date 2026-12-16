"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit, requireStaff, requireUser } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { getCompany } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import { adminEmail } from "@/modules/email/notify";
import { sendOnce } from "@/modules/email/send";
import { invoiceIssuedEmail, invoiceRequestedEmail } from "@/modules/email/templates";
import { EMAIL_RE, normalizeEmail, validateInvoice } from "@/modules/sales/rules";

const PAID = ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED"];
const WINDOW_DAYS = 30;

/** El cliente pide factura de su pedido pagado (una por pedido) */
export async function requestInvoiceAction(_: FormState, fd: FormData): Promise<FormState> {
  const orderId = String(fd.get("orderId") ?? "");
  const me = await requireUser(`/pedido/${orderId}`);
  const order = await db.order.findFirst({ where: { id: orderId, userId: me.id }, include: { invoice: true } });
  if (!order) return { error: "Pedido no encontrado." };
  if (!PAID.includes(order.status)) return { error: "Sólo se puede facturar un pedido pagado." };
  if (order.invoice) return { error: "Ya solicitaste la factura de este pedido." };
  if (order.paidAt && Date.now() - order.paidAt.getTime() > WINDOW_DAYS * 86_400_000) {
    return { error: `La factura se solicita dentro de los ${WINDOW_DAYS} días siguientes al pago. Escríbenos para revisarlo.` };
  }
  const data = {
    rfc: String(fd.get("rfc") ?? "").trim().toUpperCase(),
    legalName: String(fd.get("legalName") ?? "").trim().toUpperCase().slice(0, 254),
    taxRegime: String(fd.get("taxRegime") ?? ""),
    postalCode: String(fd.get("postalCode") ?? "").trim(),
    cfdiUse: String(fd.get("cfdiUse") ?? ""),
  };
  const err = validateInvoice(data);
  if (err) return { error: err };
  const email = normalizeEmail(String(fd.get("email") ?? "") || order.email);
  if (!EMAIL_RE.test(email)) return { error: "Revisa el correo donde quieres recibir la factura." };
  const inv = await db.invoiceRequest.create({ data: { ...data, email, orderId: order.id } });
  await audit(me.id, "invoice.request", "InvoiceRequest", inv.id);
  const to = await adminEmail();
  const company = await getCompany();
  await sendOnce("invoice-requested", inv.id, to, () =>
    invoiceRequestedEmail({ store: company.name, number: order.number, rfc: data.rfc, legalName: data.legalName, url: `${siteUrl()}/admin/facturas` }),
  ).catch(() => false);
  revalidatePath(`/pedido/${order.id}`);
  return { ok: "Recibimos tus datos. Te mandamos la factura por correo en cuanto la emitamos." };
}

/** El dueño marca la factura como emitida (la timbra en el SAT o su sistema de facturación) */
export async function issueInvoiceAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const id = String(fd.get("id") ?? "");
  const url = String(fd.get("invoiceUrl") ?? "").trim() || null;
  const note = String(fd.get("adminNote") ?? "").trim().slice(0, 500) || null;
  if (url && !/^https:\/\//.test(url)) return { error: "El enlace de la factura debe empezar con https://" };
  const inv = await db.invoiceRequest.findUnique({ where: { id }, include: { order: { select: { id: true, number: true } } } });
  if (!inv) return { error: "Solicitud no encontrada." };
  await db.invoiceRequest.update({ where: { id }, data: { status: "ISSUED", invoiceUrl: url, adminNote: note, issuedAt: new Date() } });
  await audit(me.id, "invoice.issue", "InvoiceRequest", id);
  const company = await getCompany();
  await sendOnce("invoice-issued", id, inv.email, () =>
    invoiceIssuedEmail({ store: company.name, number: inv.order.number, url, note, link: `${siteUrl()}/pedido/${inv.order.id}` }),
  ).catch(() => false);
  revalidatePath("/admin/facturas");
  return { ok: "Factura marcada como emitida y avisada al cliente." };
}

export async function rejectInvoiceAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const id = String(fd.get("id") ?? "");
  const note = String(fd.get("adminNote") ?? "").trim().slice(0, 500);
  if (!note) return { error: "Escribe el motivo para que el cliente lo vea en su pedido." };
  await db.invoiceRequest.update({ where: { id }, data: { status: "REJECTED", adminNote: note } });
  await audit(me.id, "invoice.reject", "InvoiceRequest", id);
  revalidatePath("/admin/facturas");
  return { ok: "Solicitud marcada como no procede." };
}

/** El cliente corrige sus datos después de que se rechazó la solicitud */
export async function retryInvoiceAction(_: FormState, fd: FormData): Promise<FormState> {
  const orderId = String(fd.get("orderId") ?? "");
  const me = await requireUser(`/pedido/${orderId}`);
  const inv = await db.invoiceRequest.findFirst({ where: { orderId, order: { userId: me.id }, status: "REJECTED" } });
  if (!inv) return { error: "No hay una solicitud por corregir." };
  await db.invoiceRequest.delete({ where: { id: inv.id } });
  revalidatePath(`/pedido/${orderId}`);
  return { ok: "Corrige tus datos y vuelve a enviarlos." };
}
