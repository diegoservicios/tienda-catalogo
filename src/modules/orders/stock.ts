import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/** Existencias de los pedidos: apartar al crear, descontar al pagar, liberar si no se paga. */

type Tx = Prisma.TransactionClient;

async function releaseInTx(tx: Tx, orderId: string) {
  const claimed = await tx.order.updateMany({ where: { id: orderId, stockReleasedAt: null, stockCommittedAt: null }, data: { stockReleasedAt: new Date() } });
  if (!claimed.count) return false;
  const items = await tx.orderItem.findMany({ where: { orderId, origin: { not: "ALIEXPRESS" } } });
  for (const i of items) {
    await tx.$executeRaw`UPDATE "InventoryLevel" SET "reserved" = GREATEST(0, "reserved" - ${i.quantity}), "updatedAt" = now() WHERE "variantId" = ${i.variantId}`;
  }
  return true;
}

export async function releaseOrderStock(orderId: string, note: string) {
  await db.$transaction(async (tx) => {
    if (await releaseInTx(tx, orderId)) {
      await tx.order.update({ where: { id: orderId }, data: { status: "CANCELLED", notes: note } });
      await tx.fulfillmentOrder.updateMany({ where: { orderId }, data: { status: "CANCELLED" } });
    }
  });
}

/** Pago aprobado: convierte el apartado en venta (una sola vez gracias a stockCommittedAt + índice único del movimiento) */
export async function commitStock(orderId: string) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    const claimed = await tx.order.updateMany({ where: { id: orderId, stockCommittedAt: null }, data: { stockCommittedAt: new Date() } });
    if (!claimed.count) return { shortage: [] as string[] };
    const wasReleased = !!o.stockReleasedAt;
    const shortage: string[] = [];
    for (const i of o.items) {
      if (i.origin === "ALIEXPRESS") continue;
      const n = wasReleased
        ? await tx.$executeRaw`UPDATE "InventoryLevel" SET "onHand" = "onHand" - ${i.quantity}, "updatedAt" = now() WHERE "variantId" = ${i.variantId} AND "onHand" - "reserved" >= ${i.quantity}`
        : await tx.$executeRaw`UPDATE "InventoryLevel" SET "onHand" = "onHand" - ${i.quantity}, "reserved" = GREATEST(0, "reserved" - ${i.quantity}), "updatedAt" = now() WHERE "variantId" = ${i.variantId}`;
      if (!n) { shortage.push(i.skuSnapshot); continue; }
      await tx.inventoryMovement.create({
        data: { variantId: i.variantId, type: "SALE_WEB", quantity: -i.quantity, refType: "order", refId: o.id, note: `Pedido ${o.number}` },
      });
    }
    return { shortage };
  });
}

