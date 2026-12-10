/**
 * Asistente de soporte con respuestas fijas (sin inteligencia artificial).
 * Solo contesta con datos reales de la configuración; lo que falte lo pasa a WhatsApp.
 */
import { formatMXN } from "@/lib/format";

export type TopicId = "envios" | "pagos" | "pedido" | "pieza" | "cotizacion" | "devoluciones" | "horario" | "persona";

export const TOPICS: { id: TopicId; label: string }[] = [
  { id: "pieza", label: "¿Cómo encuentro mi pieza?" },
  { id: "envios", label: "Envíos" },
  { id: "pagos", label: "Formas de pago" },
  { id: "pedido", label: "Estado de mi pedido" },
  { id: "cotizacion", label: "Cotización" },
  { id: "devoluciones", label: "Devoluciones y garantía" },
  { id: "horario", label: "Horario y ubicación" },
  { id: "persona", label: "Hablar con una persona" },
];

export interface SupportInfo {
  hours: string | null;
  address: string | null;
  shipping: {
    /** Cotización en vivo con paqueterías al pagar */
    live: boolean;
    flatRate: number | null;
    freeOver: number | null;
    etaText: string | null;
    pickupEnabled: boolean;
    pickupInstructions: string | null;
  };
  /** ¿Hay texto escrito en cada política? */
  policies: { envios: boolean; devoluciones: boolean; garantias: boolean };
}

export interface BotAnswer {
  text: string;
  links?: { label: string; href: string }[];
  /** Mostrar el botón para seguir por WhatsApp */
  handoff?: boolean;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Palabras (o raíces) por tema; se cuentan coincidencias y gana el tema con más */
const KEYWORDS: Record<TopicId, string[]> = {
  envios: ["envio", "envia", "enviar", "paqueteria", "flete", "domicilio", "cuanto tarda", "tiempo de entrega", "mandan a", "llega a"],
  pagos: ["pago", "pagar", "tarjeta", "oxxo", "transferencia", "spei", "mercado pago", "credito", "debito", "efectivo", "deposito", "meses"],
  pedido: ["pedido", "orden", "rastre", "mi compra", "compre", "no ha llegado", "no me llega", "donde viene", "numero de guia", "estado de"],
  pieza: ["modelo", "numero de parte", "compatible", "etiqueta", "no encuentro", "identificar", "sirve para", "le queda", "cual pieza", "que pieza"],
  cotizacion: ["cotiz", "presupuesto", "mayoreo", "varias piezas"],
  devoluciones: ["devol", "garant", "reembolso", "defect", "falla", "fallo", "cambio", "regresar"],
  horario: ["horario", "hora", "abren", "cierran", "direccion", "ubicacion", "donde estan", "donde se ubican", "sucursal", "tienda fisica", "recoger"],
  persona: ["persona", "humano", "asesor", "hablar con", "atencion", "whatsapp", "llamar", "agente"],
};

export function matchTopic(text: string): TopicId | null {
  const t = norm(text);
  let best: TopicId | null = null;
  let bestHits = 0;
  for (const { id } of TOPICS) {
    const hits = KEYWORDS[id].filter((k) => t.includes(k)).length;
    if (hits > bestHits) {
      best = id;
      bestHits = hits;
    }
  }
  return best;
}

const GREETINGS = new Set(["hola", "buenas", "buenos", "dias", "tardes", "noches", "gracias", "ok", "si", "no", "oye", "hey"]);

/** ¿Parece que escribió una pieza o un número de parte (y no una pregunta)? */
export function looksLikePartSearch(text: string): boolean {
  const words = norm(text).replace(/[¿?¡!.,]/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 5) return false;
  if (words.some((w) => w.length >= 4 && /\d/.test(w))) return true;
  return words.some((w) => w.length >= 3 && !GREETINGS.has(w));
}

export function answerFor(topic: TopicId, info: SupportInfo): BotAnswer {
  switch (topic) {
    case "pagos":
      return {
        text: "Pagas en línea con Mercado Pago: tarjeta de crédito o débito, OXXO o transferencia (SPEI). Apartamos tu mercancía mientras completas el pago.",
      };

    case "envios": {
      const s = info.shipping;
      const parts = ["Enviamos a todo México desde Villahermosa, Tabasco."];
      if (s.live) parts.push("Al pagar comparas paqueterías y precios para tu código postal.");
      if (s.flatRate != null) parts.push(`El envío estándar cuesta ${formatMXN(s.flatRate)}.`);
      if (s.freeOver != null) parts.push(`Envío gratis en compras desde ${formatMXN(s.freeOver)}.`);
      if (s.etaText) parts.push(`Tiempo de entrega: ${s.etaText}.`);
      if (s.pickupEnabled) parts.push(`También puedes recoger en tienda${s.pickupInstructions ? `: ${s.pickupInstructions}` : "."}`);
      const known = s.live || s.flatRate != null || s.etaText;
      if (!known) parts.push("Para el costo y tiempo a tu ciudad, pregúntanos por WhatsApp con tu código postal.");
      return {
        text: parts.join(" "),
        links: info.policies.envios ? [{ label: "Política de envíos", href: "/politicas/politica-de-envios" }] : undefined,
        handoff: !known,
      };
    }

    case "pedido":
      return {
        text: "Si compraste con tu cuenta, en «Mis pedidos» ves el estado y la guía de rastreo. Si no la encuentras, mándanos tu número de pedido por WhatsApp.",
        links: [{ label: "Mis pedidos", href: "/cuenta/pedidos" }],
        handoff: true,
      };

    case "pieza":
      return {
        text: "Lo más seguro es buscar con el número de parte impreso en la pieza o con el modelo de la etiqueta de tu aparato. Escríbelo aquí y te muestro lo que tenemos. Si no lo encuentras, mándanos una foto por WhatsApp.",
        links: [
          { label: "Buscar por aparato", href: "/#finder-title" },
          { label: "Enviar foto por WhatsApp", href: "/contacto#buscar-pieza" },
        ],
      };

    case "cotizacion":
      return {
        text: "Agrega las piezas con el botón «Cotizar» (sirve aunque estén agotadas), llena tus datos y nos envías la lista por WhatsApp. Te confirmamos precio, existencia y envío.",
        links: [{ label: "Ir a mi cotización", href: "/cotizacion" }],
      };

    case "devoluciones": {
      const links = [
        info.policies.devoluciones && { label: "Política de devoluciones", href: "/politicas/politica-de-devoluciones" },
        info.policies.garantias && { label: "Garantías", href: "/politicas/garantias" },
      ].filter((l): l is { label: string; href: string } => !!l);
      return links.length
        ? { text: "Aquí están nuestras condiciones. Si tu caso es especial, escríbenos por WhatsApp con tu número de pedido.", links, handoff: true }
        : { text: "Cada caso lo revisamos directamente. Escríbenos por WhatsApp con tu número de pedido y una foto de la pieza.", handoff: true };
    }

    case "horario": {
      const parts = [info.hours && `Horario: ${info.hours}.`, info.address && `Dirección: ${info.address}.`].filter(Boolean);
      return parts.length
        ? { text: parts.join(" ") }
        : { text: "Atendemos por WhatsApp; escríbenos y te respondemos lo antes posible.", handoff: true };
    }

    case "persona":
      return { text: "Con gusto. Te paso con una persona por WhatsApp.", handoff: true };
  }
}

export function handoffMessage(question: string | undefined, pageUrl?: string): string {
  return [
    question ? `Hola, tengo una pregunta: ${question}` : "Hola, necesito ayuda con una refacción.",
    pageUrl && `Estoy viendo: ${pageUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
}
