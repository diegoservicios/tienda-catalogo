import { describe, expect, it } from "vitest";
import { backInStockEmail, escapeHtml, orderPaidEmail, orderShippedEmail, paymentReminderEmail } from "./templates";

const order = {
  store: "Servicios Especializados",
  number: "SE-261215-ABC123",
  firstName: "Ana",
  link: "https://t.mx/pedido/1",
  items: [{ title: "Bomba de desagüe <x>", qty: 2, price: 250 }],
  subtotal: 500,
  discount: 50,
  shipping: 120,
  total: 570,
};

describe("correos de pedido", () => {
  it("pago recibido: artículos, descuento, total y liga", () => {
    const e = orderPaidEmail(order);
    expect(e.subject).toContain("SE-261215-ABC123");
    expect(e.html).toContain("Hola Ana");
    expect(e.html).toContain("Descuento");
    expect(e.html).toContain("https://t.mx/pedido/1");
    expect(e.html).not.toContain("<x>"); // el texto se escapa
    expect(e.text).toContain("Total pagado");
  });
  it("sin descuento no muestra el renglón", () => {
    expect(orderPaidEmail({ ...order, discount: 0 }).html).not.toContain("Descuento");
  });
  it("envío con guía y envío parcial", () => {
    const e = orderShippedEmail({ ...order, tracking: [{ number: "123", carrier: "FedEx" }] }, true);
    expect(e.html).toContain("FedEx: 123");
    expect(e.text).toContain("Una parte");
  });
  it("recordatorio de pago", () => {
    expect(paymentReminderEmail(order, null).subject).toContain("esperando tu pago");
  });
  it("aviso de existencia", () => {
    const e = backInStockEmail({ store: "X", title: "Resistencia", url: "https://t.mx/p", price: 199 });
    expect(e.subject).toBe("Ya hay existencia: Resistencia");
    expect(e.html).toContain("https://t.mx/p");
  });
  it("escapa HTML", () => {
    expect(escapeHtml(`<a href="x">'&`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  });
});

describe("correos de ventas", () => {
  it("boletín: escapa el texto e incluye el enlace para darse de baja", async () => {
    const { campaignEmail } = await import("./templates");
    const e = campaignEmail({ store: "Tienda", subject: "Ofertas <hoy>", body: "Hola\n\nSegundo párrafo", cta: null, unsubscribeUrl: "https://x.mx/boletin/baja?t=abc" });
    expect(e.html).toContain("Ofertas &lt;hoy&gt;");
    expect(e.html).toContain("https://x.mx/boletin/baja?t=abc");
    expect(e.text).toContain("Darte de baja: https://x.mx/boletin/baja?t=abc");
  });
  it("carrito abandonado: lista piezas y cupón", async () => {
    const { abandonedCartEmail } = await import("./templates");
    const e = abandonedCartEmail({ store: "Tienda", firstName: "Ana", items: [{ title: "Bomba", qty: 2, price: 100 }], subtotal: 200, link: "https://x.mx/carrito", coupon: { code: "REGRESA10", label: "10 %" } });
    expect(e.text).toContain("Hola Ana");
    expect(e.text).toContain("REGRESA10");
    expect(e.html).toContain("https://x.mx/carrito");
  });
});
