import { describe, expect, it } from "vitest";
import { answerFor, handoffMessage, looksLikePartSearch, matchTopic, type SupportInfo } from "./bot";

const empty: SupportInfo = {
  hours: null,
  address: null,
  shipping: { live: false, flatRate: null, freeOver: null, etaText: null, pickupEnabled: false, pickupInstructions: null },
  policies: { envios: false, devoluciones: false, garantias: false },
};

describe("matchTopic", () => {
  it.each([
    ["¿Cuánto cuesta el envío a Monterrey?", "envios"],
    ["hacen envios a cdmx", "envios"],
    ["puedo pagar en OXXO?", "pagos"],
    ["aceptan tarjeta de credito", "pagos"],
    ["dónde viene mi pedido", "pedido"],
    ["quiero rastrear mi compra", "pedido"],
    ["no sé cuál es el modelo de mi lavadora", "pieza"],
    ["me pueden cotizar varias piezas", "cotizacion"],
    ["la pieza vino defectuosa, tiene garantía?", "devoluciones"],
    ["a qué hora abren", "horario"],
    ["quiero hablar con una persona", "persona"],
  ])("%s → %s", (text, topic) => expect(matchTopic(text)).toBe(topic));

  it("sin palabras conocidas no adivina", () => expect(matchTopic("hola buenas tardes")).toBeNull());
});

describe("looksLikePartSearch", () => {
  it("un número de parte es búsqueda", () => expect(looksLikePartSearch("222D6383P001")).toBe(true));
  it("nombre corto de pieza es búsqueda", () => expect(looksLikePartSearch("quemador mabe")).toBe(true));
  it("una pregunta larga no es búsqueda", () =>
    expect(looksLikePartSearch("hola quisiera saber si ustedes venden cosas para mi casa")).toBe(false));
  it("un saludo no es búsqueda", () => expect(looksLikePartSearch("hola")).toBe(false));
});

describe("answerFor", () => {
  it("pagos menciona tarjeta, OXXO y transferencia por Mercado Pago", () => {
    const a = answerFor("pagos", empty);
    expect(a.text).toMatch(/Mercado Pago/);
    expect(a.text).toMatch(/OXXO/);
  });

  it("envíos sin datos capturados NO inventa precio ni tiempo y ofrece WhatsApp", () => {
    const a = answerFor("envios", empty);
    expect(a.text).toContain("todo México");
    expect(a.text).not.toMatch(/\$\d/);
    expect(a.handoff).toBe(true);
  });

  it("envíos con tarifa fija, envío gratis y tiempo los dice", () => {
    const a = answerFor("envios", {
      ...empty,
      shipping: { ...empty.shipping, flatRate: 150, freeOver: 1500, etaText: "3 a 6 días hábiles" },
    });
    expect(a.text).toContain("$150");
    expect(a.text).toContain("$1,500");
    expect(a.text).toContain("3 a 6 días hábiles");
  });

  it("envíos con cotización en vivo explica que se calcula al pagar", () => {
    expect(answerFor("envios", { ...empty, shipping: { ...empty.shipping, live: true } }).text).toMatch(/código postal/);
  });

  it("devoluciones sin política escrita manda a WhatsApp, con política da el enlace", () => {
    expect(answerFor("devoluciones", empty).handoff).toBe(true);
    const a = answerFor("devoluciones", { ...empty, policies: { ...empty.policies, devoluciones: true, garantias: true } });
    expect(a.links?.map((l) => l.href)).toContain("/politicas/politica-de-devoluciones");
    expect(a.links?.map((l) => l.href)).toContain("/politicas/garantias");
  });

  it("horario solo responde con datos capturados", () => {
    expect(answerFor("horario", empty).handoff).toBe(true);
    expect(answerFor("horario", { ...empty, hours: "Lun a Vie 9 a 18 h" }).text).toContain("Lun a Vie 9 a 18 h");
  });

  it("pedido lleva a Mis pedidos", () =>
    expect(answerFor("pedido", empty).links?.map((l) => l.href)).toContain("/cuenta/pedidos"));
  it("cotización lleva a /cotizacion", () =>
    expect(answerFor("cotizacion", empty).links?.map((l) => l.href)).toContain("/cotizacion"));
  it("persona siempre pasa a WhatsApp", () => expect(answerFor("persona", empty).handoff).toBe(true));
});

describe("handoffMessage", () => {
  it("incluye la pregunta del cliente y la página que ve", () => {
    const m = handoffMessage("¿tienen la bomba?", "https://tienda.mx/producto/bomba");
    expect(m).toContain("¿tienen la bomba?");
    expect(m).toContain("https://tienda.mx/producto/bomba");
  });
  it("sin pregunta da un saludo simple", () => expect(handoffMessage(undefined)).toMatch(/^Hola/));
});
