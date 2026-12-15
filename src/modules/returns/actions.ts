"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requireStaff, requireUser } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { notifyBackInStockSafe, sendReturnUpdate } from "@/modules/email/notify";
import { canRequestReturn, OPEN_RETURN, RETURN_REASONS } from "./rules";

const requestSchema = z.object({
  orderId: z.string().min(1).max(40),
  kind: z.enum(["RETURN", "WARRANTY"]),
  reason: z.enum(RETURN_REASONS),
  details: z.string().trim().max(1500).optional(),
});

/** Cliente: solicita devolución o garantía de piezas de un pedido entregado */
export async function requestReturnAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsedId = z.string().min(1).max(40).safeParse(fd.get("orderId"));
  const me = await requireUser(parsedId.success ? `/pedido/${parsedId.data}/devolucion` : "/cuenta/pedidos");
  const parsed = requestSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Elige el tipo de solicitud y el motivo." };
  const d = parsed.data;
  const o = await db.order.findFirst({
    where: { id: d.orderId, userId: me.id },
    include: { items: { include: { returnItems: { include: { ret: { select: { status: true } } } } } }, returns: { select: { status: true } } },
  });
  if (!o) return { error: "Pedido no encontrado." };
  const check = canRequestReturn({ status: o.status, paidAt: o.paidAt, openReturns: o.returns.filter((r) => OPEN_RETURN.includes(r.status)).length });
  if (!check.ok) return { error: check.error };

  const lines: { orderItemId: string; quantity: number }[] = [];
  for (const i of o.items) {
    const q = Number(fd.get(`qty_${i.id}`) ?? 0);
    if (!Number.isInteger(q) || q <= 0) continue;
    const already = i.returnItems.filter((r) => r.ret.status !== "REJECTED").reduce((n, r) => n + r.quantity, 0);
    if (q > i.quantity - already) return { error: `De “${i.titleSnapshot}” puedes devolver hasta ${i.quantity - already} pieza(s).` };
    lines.push({ orderItemId: i.id, quantity: q });
  }
  if (!lines.length) return { error: "Indica cuántas piezas quieres devolver." };

  const r = await db.return.create({
    data: { orderId: o.id, kind: d.kind, reason: d.reason, details: d.details || null, items: { create: lines.map((l) => ({ ...l, restock: d.kind === "RETURN" })) } },
  });
  await audit(me.id, "return.request", "Return", r.id, undefined, { orderId: o.id, kind: d.kind, reason: d.reason });
  await sendReturnUpdate(r.id).catch(() => null);
  revalidatePath(`/pedido/${o.id}`);
  redirect(`/pedido/${o.id}?devolucion=1`);
}

const updateSchema = z.object({
  returnId: z.string().min(1).max(40),
  to: z.enum(["APPROVED", "REJECTED", "RECEIVED", "REFUNDED"]),
  note: z.string().trim().max(1000).optional(),
  refundAmount: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().min(0).max(1_000_000).nullable()).optional(),
});

const NEXT: Record<string, string[]> = { REQUESTED: ["APPROVED", "REJECTED"], APPROVED: ["RECEIVED", "REFUNDED", "REJECTED"], RECEIVED: ["REFUNDED"] };

/** Panel: aprobar / rechazar / recibir (regresa piezas al inventario) / marcar reembolsada */
export async function updateReturnAction(fd: FormData) {
  const me = await requireStaff();
  const parsed = updateSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return;
  const { returnId, to, note, refundAmount } = parsed.data;
  const r = await db.return.findUniqueOrThrow({ where: { id: returnId }, include: { items: { include: { orderItem: true } }, order: { select: { id: true, number: true } } } });
  if (!NEXT[r.status]?.includes(to)) return;

  await db.$transaction(async (tx) => {
    const moved = await tx.return.updateMany({ where: { id: r.id, status: r.status }, data: { status: to, adminNote: note || r.adminNote, ...(to === "REFUNDED" ? { refundAmount: refundAmount ?? null } : {}) } });
    if (!moved.count) return;
    // Al recibir la devolución, las piezas propias en buen estado regresan al inventario (una sola vez por renglón)
    if (to === "RECEIVED") {
      for (const it of r.items) {
        const restock = fd.get(`restock_${it.id}`) === "on";
        await tx.returnItem.update({ where: { id: it.id }, data: { restock } });
        if (!restock || it.orderItem.origin === "ALIEXPRESS") continue;
        const lvl = await tx.inventoryLevel.findFirst({ where: { variantId: it.orderItem.variantId } });
        if (!lvl) continue;
        await tx.inventoryLevel.update({ where: { id: lvl.id }, data: { onHand: { increment: it.quantity } } });
        await tx.inventoryMovement.create({
          data: { variantId: it.orderItem.variantId, type: "RETURN", quantity: it.quantity, userId: me.id, refType: "return", refId: it.id, note: `Devolución del pedido ${r.order.number}` },
        });
      }
    }
  });
  await audit(me.id, "return.status", "Return", r.id, { status: r.status }, { status: to, note, refundAmount });
  await sendReturnUpdate(r.id).catch(() => null);
  if (to === "RECEIVED") await notifyBackInStockSafe();
  revalidatePath(`/admin/pedidos/${r.order.id}`);
  revalidatePath("/admin/devoluciones");
}
