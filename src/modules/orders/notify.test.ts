import { describe, expect, it } from "vitest";
import { customerMessage, firstName } from "./notify";

const base = { number: "SE-1001", link: "https://t.mx/pedido/abc", storeName: "Servicios Especializados", firstName: "Ana" };

describe("customerMessage", () => {
  it("pendiente de pago: recordatorio con liga para pagar", () => {
    const m = customerMessage({ ...base, status: "PENDING_PAYMENT" })!;
    expect(m).toContain("Hola Ana");
    expect(m).toContain("pendiente de pago");
    expect(m).toContain("https://t.mx/pedido/abc");
  });
  it("enviado: incluye la guía si hay", () => {
    expect(customerMessage({ ...base, status: "SHIPPED", tracking: { number: "123", carrier: "DHL" } })).toContain("Guía DHL: 123");
    expect(customerMessage({ ...base, status: "SHIPPED" })).not.toContain("Guía");
  });
  it("importado pagado: avisa que se pidió al proveedor", () => {
    expect(customerMessage({ ...base, status: "PAID", imported: true })).toContain("proveedor");
  });
  it("cancelado: no hay mensaje", () => expect(customerMessage({ ...base, status: "CANCELLED" })).toBeNull());
});

describe("firstName", () => {
  it("toma el primer nombre con mayúscula inicial", () => expect(firstName("JUAN pérez")).toBe("Juan"));
  it("vacío → null", () => expect(firstName("  ")).toBeNull());
});
