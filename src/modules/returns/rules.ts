/** Reglas de devoluciones y garantías (sin base de datos, para poder probarlas) */

export const RETURN_REASONS = ["no-le-queda", "llego-danada", "no-funciona", "pieza-equivocada", "ya-no-la-necesito", "otro"] as const;

export const RETURN_REASON_ES: Record<string, string> = {
  "no-le-queda": "No le queda a mi aparato",
  "llego-danada": "Llegó dañada",
  "no-funciona": "No funciona / falló",
  "pieza-equivocada": "Me llegó otra pieza",
  "ya-no-la-necesito": "Ya no la necesito",
  otro: "Otro motivo",
};

export const OPEN_RETURN = ["REQUESTED", "APPROVED", "RECEIVED"];

/** Días desde el pago para pedir devolución o garantía */
export const RETURN_WINDOW_DAYS = 90;

export function canRequestReturn(o: { status: string; paidAt: Date | null; openReturns: number }, now = new Date()): { ok: true } | { ok: false; error: string } {
  if (!["DELIVERED", "COMPLETED", "SHIPPED"].includes(o.status)) return { ok: false, error: "Puedes solicitarla cuando tu pedido haya sido enviado o entregado." };
  if (o.openReturns > 0) return { ok: false, error: "Ya tienes una solicitud abierta para este pedido. Te avisamos por correo cuando cambie." };
  if (o.paidAt && now.getTime() - o.paidAt.getTime() > RETURN_WINDOW_DAYS * 86_400_000) {
    return { ok: false, error: `Pasaron más de ${RETURN_WINDOW_DAYS} días desde tu compra. Escríbenos y lo revisamos.` };
  }
  return { ok: true };
}
