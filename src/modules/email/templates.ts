/**
 * Plantillas de los correos automáticos (sin base de datos, para poder probarlas).
 * HTML sencillo con estilos en línea: es lo que mejor se ve en Gmail, Outlook y el celular.
 */
export interface Email {
  subject: string;
  html: string;
  text: string;
}

export interface EmailItem {
  title: string;
  qty: number;
  price: number; // precio unitario
}

const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function layout(store: string, title: string, body: string, cta?: { label: string; url: string }) {
  const button = cta
    ? `<p style="margin:24px 0"><a href="${escapeHtml(cta.url)}" style="background:#16a34a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block">${escapeHtml(cta.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<div style="max-width:560px;margin:0 auto;padding:24px">
<p style="font-weight:700;font-size:18px;margin:0 0 16px">${escapeHtml(store)}</p>
<div style="background:#fff;border-radius:16px;padding:24px;border:1px solid #e2e8f0">
<h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(title)}</h1>
${body}${button}
</div>
<p style="font-size:12px;color:#64748b;margin-top:16px">Recibiste este correo por tu compra o solicitud en ${escapeHtml(store)}.</p>
</div></body></html>`;
}

const p = (t: string) => `<p style="margin:0 0 12px;line-height:1.5">${escapeHtml(t)}</p>`;

function itemsTable(items: EmailItem[], totals: { label: string; value: number; strong?: boolean }[]) {
  const rows = items
    .map((i) => `<tr><td style="padding:6px 0">${i.qty} × ${escapeHtml(i.title)}</td><td style="padding:6px 0;text-align:right;white-space:nowrap">${mxn.format(i.price * i.qty)}</td></tr>`)
    .join("");
  const tot = totals
    .map((t) => `<tr><td style="padding:4px 0;${t.strong ? "font-weight:700" : "color:#475569"}">${escapeHtml(t.label)}</td><td style="padding:4px 0;text-align:right;${t.strong ? "font-weight:700" : ""}">${mxn.format(t.value)}</td></tr>`)
    .join("");
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0">${rows}<tr><td colspan="2" style="border-top:1px solid #e2e8f0"></td></tr>${tot}</table>`;
}

const textItems = (items: EmailItem[]) => items.map((i) => `- ${i.qty} × ${i.title}: ${mxn.format(i.price * i.qty)}`).join("\n");

export interface OrderEmailData {
  store: string;
  number: string;
  firstName?: string | null;
  link: string;
  items: EmailItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  tracking?: { number: string; carrier?: string | null }[];
  imported?: boolean;
}

const hello = (n?: string | null) => `Hola${n ? ` ${n}` : ""}:`;

export function orderPaidEmail(o: OrderEmailData): Email {
  const totals = [
    { label: "Productos", value: o.subtotal },
    ...(o.discount > 0 ? [{ label: "Descuento", value: -o.discount }] : []),
    { label: "Envío", value: o.shipping },
    { label: "Total pagado", value: o.total, strong: true },
  ];
  const next = o.imported ? "Pedimos tus piezas importadas al proveedor; te avisamos en cuanto tengan guía." : "Lo estamos preparando y te avisamos por correo en cuanto salga.";
  return {
    subject: `Recibimos tu pago · Pedido ${o.number}`,
    html: layout(o.store, `¡Gracias por tu compra!`, p(hello(o.firstName)) + p(`Recibimos el pago de tu pedido ${o.number}.`) + itemsTable(o.items, totals) + p(next), { label: "Ver mi pedido", url: o.link }),
    text: `${hello(o.firstName)}\n\nRecibimos el pago de tu pedido ${o.number}.\n\n${textItems(o.items)}\nTotal pagado: ${mxn.format(o.total)}\n\n${next}\n\nDetalle: ${o.link}`,
  };
}

export function orderShippedEmail(o: OrderEmailData, partial = false): Email {
  const guides = (o.tracking ?? []).map((t) => `${t.carrier ? `${t.carrier}: ` : ""}${t.number}`);
  const head = partial ? `Una parte de tu pedido ${o.number} ya va en camino.` : `Tu pedido ${o.number} ya va en camino.`;
  return {
    subject: `Tu pedido ${o.number} va en camino`,
    html: layout(o.store, "Tu pedido va en camino", p(hello(o.firstName)) + p(head) + (guides.length ? p(`Guía${guides.length > 1 ? "s" : ""}: ${guides.join(" · ")}`) : "") + p("Puedes ver el rastreo en la página de tu pedido."), { label: "Rastrear mi pedido", url: o.link }),
    text: `${hello(o.firstName)}\n\n${head}\n${guides.length ? `Guía: ${guides.join(", ")}\n` : ""}\nRastreo: ${o.link}`,
  };
}

export function orderDeliveredEmail(o: OrderEmailData, reviewUrl: string): Email {
  return {
    subject: `¿Cómo te fue con tu pedido ${o.number}?`,
    html: layout(o.store, "Tu pedido fue entregado", p(hello(o.firstName)) + p(`Nos aparece entregado tu pedido ${o.number}. ¿Todo bien con tu pieza?`) + p("Si nos dejas tu opinión ayudas a otros clientes a elegir la pieza correcta."), { label: "Dejar mi reseña", url: reviewUrl }),
    text: `${hello(o.firstName)}\n\nNos aparece entregado tu pedido ${o.number}. ¿Todo bien con tu pieza?\nDeja tu reseña: ${reviewUrl}`,
  };
}

export function paymentReminderEmail(o: OrderEmailData, until: Date | null): Email {
  const when = until ? ` hasta las ${until.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" })}` : "";
  return {
    subject: `Tu pedido ${o.number} está esperando tu pago`,
    html: layout(o.store, "Te faltó completar el pago", p(hello(o.firstName)) + p(`Tu pedido ${o.number} quedó pendiente de pago. Tus piezas siguen apartadas${when}.`) + itemsTable(o.items, [{ label: "Total", value: o.total, strong: true }]) + p("Puedes pagar con tarjeta, OXXO o transferencia SPEI."), { label: "Completar mi pago", url: o.link }),
    text: `${hello(o.firstName)}\n\nTu pedido ${o.number} quedó pendiente de pago. Tus piezas siguen apartadas${when}.\nTotal: ${mxn.format(o.total)}\n\nCompleta tu pago: ${o.link}`,
  };
}

export function backInStockEmail(d: { store: string; title: string; url: string; price: number }): Email {
  return {
    subject: `Ya hay existencia: ${d.title}`,
    html: layout(d.store, "¡Ya llegó la pieza que esperabas!", p(`${d.title} ya está disponible por ${mxn.format(d.price)}.`) + p("Las piezas se apartan al pagar, así que te recomendamos no esperar mucho."), { label: "Comprar ahora", url: d.url }),
    text: `${d.title} ya está disponible por ${mxn.format(d.price)}.\nCómprala aquí: ${d.url}`,
  };
}

export function lowStockEmail(d: { store: string; rows: { title: string; sku: string; available: number }[]; url: string }): Email {
  const list = d.rows.map((r) => `<li>${escapeHtml(r.title)} (${escapeHtml(r.sku)}): <strong>${r.available}</strong> disponibles</li>`).join("");
  return {
    subject: `Existencia baja: ${d.rows.length} pieza${d.rows.length === 1 ? "" : "s"} por resurtir`,
    html: layout(d.store, "Piezas por resurtir", p("Después de las últimas ventas, estas piezas quedaron en existencia baja:") + `<ul style="line-height:1.6;padding-left:18px">${list}</ul>`, { label: "Ver inventario", url: d.url }),
    text: `Piezas en existencia baja:\n${d.rows.map((r) => `- ${r.title} (${r.sku}): ${r.available}`).join("\n")}\n\n${d.url}`,
  };
}

export const RETURN_STATUS_ES: Record<string, string> = {
  REQUESTED: "Solicitada",
  APPROVED: "Aprobada",
  REJECTED: "No procede",
  RECEIVED: "Recibida en almacén",
  REFUNDED: "Reembolsada",
};

export function returnUpdateEmail(d: { store: string; number: string; status: string; note?: string | null; link: string; kind: string }): Email {
  const what = d.kind === "WARRANTY" ? "garantía" : "devolución";
  const st = RETURN_STATUS_ES[d.status] ?? d.status;
  return {
    subject: `Tu solicitud de ${what} · Pedido ${d.number}: ${st}`,
    html: layout(d.store, `Solicitud de ${what}: ${st}`, p(`Actualizamos tu solicitud de ${what} del pedido ${d.number}. Estado: ${st}.`) + (d.note ? p(d.note) : ""), { label: "Ver mi pedido", url: d.link }),
    text: `Tu solicitud de ${what} del pedido ${d.number}: ${st}.\n${d.note ?? ""}\n${d.link}`,
  };
}

export function abandonedCartEmail(d: { store: string; firstName?: string | null; items: EmailItem[]; subtotal: number; link: string; coupon?: { code: string; label: string } | null }): Email {
  const coupon = d.coupon ? p(`Usa el cupón ${d.coupon.code} (${d.coupon.label}) al pagar.`) : "";
  return {
    subject: "Dejaste piezas en tu carrito",
    html: layout(d.store, "Tus piezas te esperan", p(hello(d.firstName)) + p("Guardamos tu carrito para que termines tu compra cuando quieras:") + itemsTable(d.items, [{ label: "Subtotal", value: d.subtotal, strong: true }]) + coupon + p("La existencia puede cambiar; las piezas se apartan hasta que pagas."), { label: "Terminar mi compra", url: d.link }),
    text: `${hello(d.firstName)}\n\nDejaste piezas en tu carrito:\n${textItems(d.items)}\nSubtotal: ${mxn.format(d.subtotal)}\n${d.coupon ? `Cupón: ${d.coupon.code} (${d.coupon.label})\n` : ""}\nTermina tu compra: ${d.link}`,
  };
}

export function invoiceRequestedEmail(d: { store: string; number: string; rfc: string; legalName: string; url: string }): Email {
  return {
    subject: `Solicitud de factura · Pedido ${d.number}`,
    html: layout(d.store, "Nueva solicitud de factura", p(`El cliente del pedido ${d.number} pidió factura.`) + p(`RFC: ${d.rfc} · ${d.legalName}`), { label: "Ver solicitudes", url: d.url }),
    text: `Pedido ${d.number}: solicitud de factura de ${d.rfc} (${d.legalName}).\n${d.url}`,
  };
}

export function invoiceIssuedEmail(d: { store: string; number: string; url: string | null; note?: string | null; link: string }): Email {
  return {
    subject: `Tu factura del pedido ${d.number}`,
    html: layout(d.store, "Tu factura está lista", p(`Ya emitimos la factura de tu pedido ${d.number}.`) + (d.note ? p(d.note) : "") + (d.url ? "" : p("Te llegará también por correo desde el SAT o nuestro sistema de facturación.")), d.url ? { label: "Descargar factura", url: d.url } : { label: "Ver mi pedido", url: d.link }),
    text: `Ya emitimos la factura de tu pedido ${d.number}.\n${d.note ?? ""}\n${d.url ?? d.link}`,
  };
}

export function campaignEmail(d: { store: string; subject: string; body: string; cta?: { label: string; url: string } | null; unsubscribeUrl: string }): Email {
  const paragraphs = d.body.split(/\n{2,}/).map((t) => p(t.trim())).join("");
  const html = layout(d.store, d.subject, paragraphs, d.cta ?? undefined).replace(
    "</div></body></html>",
    `<p style="font-size:12px;color:#64748b;text-align:center">¿Ya no quieres recibir promociones? <a href="${escapeHtml(d.unsubscribeUrl)}" style="color:#64748b">Darme de baja</a></p></div></body></html>`,
  );
  return {
    subject: d.subject,
    html,
    text: `${d.body}\n${d.cta ? `\n${d.cta.label}: ${d.cta.url}\n` : ""}\nDarte de baja: ${d.unsubscribeUrl}`,
  };
}
