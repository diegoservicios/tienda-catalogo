export const ORDER_STATUS: Record<string, { label: string; tone: "brand" | "sky" | "alert" | "muted" | "default" }> = {
  PENDING_PAYMENT: { label: "Pendiente de pago", tone: "sky" },
  PAID: { label: "Pagado · por preparar", tone: "brand" },
  PROCESSING: { label: "En preparación", tone: "brand" },
  PARTIALLY_SHIPPED: { label: "Enviado parcial", tone: "default" },
  SHIPPED: { label: "Enviado", tone: "default" },
  DELIVERED: { label: "Entregado", tone: "muted" },
  COMPLETED: { label: "Completado", tone: "muted" },
  CANCELLED: { label: "Cancelado", tone: "alert" },
  REFUNDED: { label: "Reembolsado", tone: "alert" },
  RETURN_REQUESTED: { label: "Devolución", tone: "alert" },
};
