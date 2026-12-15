/**
 * Mensajes ya escritos para avisar al cliente por WhatsApp desde el panel.
 * Tú los envías con un clic (se abre WhatsApp con el texto); no requiere ningún servicio extra.
 */
export interface NotifyOrder {
  number: string;
  status: string;
  firstName?: string | null;
  link: string; // página del pedido
  tracking?: { number: string; carrier?: string | null } | null;
  storeName: string;
  imported?: boolean;
}

const hi = (o: NotifyOrder) => `Hola${o.firstName ? ` ${o.firstName}` : ""}, te escribimos de ${o.storeName}.`;

export function customerMessage(o: NotifyOrder): string | null {
  switch (o.status) {
    case "PENDING_PAYMENT":
      return [hi(o), `Vimos que tu pedido ${o.number} quedó pendiente de pago. Tu pieza sigue apartada por un tiempo limitado.`, `Puedes completar el pago aquí: ${o.link}`, "¿Te ayudamos con algo?"].join("\n");
    case "PAID":
    case "PROCESSING":
      return [
        hi(o),
        `Recibimos el pago de tu pedido ${o.number}. ¡Gracias!`,
        o.imported ? "Ya lo pedimos al proveedor; te avisamos en cuanto tenga guía." : "Lo estamos preparando y te avisamos en cuanto salga.",
        `Detalle: ${o.link}`,
      ].join("\n");
    case "SHIPPED":
    case "PARTIALLY_SHIPPED":
      return [
        hi(o),
        `Tu pedido ${o.number} ${o.status === "PARTIALLY_SHIPPED" ? "ya va en camino (una parte)" : "ya va en camino"}.`,
        o.tracking ? `Guía${o.tracking.carrier ? ` ${o.tracking.carrier}` : ""}: ${o.tracking.number}` : "",
        `Rastréalo aquí: ${o.link}`,
      ]
        .filter(Boolean)
        .join("\n");
    case "DELIVERED":
    case "COMPLETED":
      return [hi(o), `Nos aparece entregado tu pedido ${o.number}. ¿Todo bien con tu pieza?`, `Si nos dejas tu opinión nos ayudas muchísimo: ${o.link}`].join("\n");
    default:
      return null;
  }
}

/** Primer nombre a partir del destinatario ("JUAN pérez" → "Juan") */
export function firstName(full?: string | null): string | null {
  const w = full?.trim().split(/\s+/)[0];
  if (!w) return null;
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}
