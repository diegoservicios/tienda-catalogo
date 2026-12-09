/** Estados de envío en español (panel y cuenta del cliente) */
export const TRACK_ES: Record<string, string> = {
  QUOTED: "Por generar guía",
  CREATING: "Generando guía",
  LABEL_PENDING: "Guía en proceso",
  LABEL_CREATED: "Guía lista, por recolectar",
  IN_TRANSIT: "En camino",
  EXCEPTION: "Incidencia con la paquetería",
  RETURNING: "En devolución",
  DELIVERED: "Entregado",
  CANCELLED: "Guía cancelada",
  ERROR: "Error al generar guía",
  SHIPPED: "Enviado",
};

/** Lo que ve el cliente (sin detalles internos) */
export const TRACK_CUSTOMER: Record<string, string> = {
  QUOTED: "En preparación",
  CREATING: "En preparación",
  LABEL_PENDING: "En preparación",
  LABEL_CREATED: "Listo para recolección",
  IN_TRANSIT: "En camino",
  EXCEPTION: "En camino (con incidencia)",
  RETURNING: "En devolución",
  DELIVERED: "Entregado",
  CANCELLED: "En preparación",
  ERROR: "En preparación",
  SHIPPED: "Enviado",
};
