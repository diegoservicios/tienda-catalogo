import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getShipping } from "@/lib/settings";
import { mpConfigured } from "@/modules/payments/mercadopago";
import { skydropxReady } from "@/modules/shipping/service";
import { CheckoutForm } from "./CheckoutForm";

export const metadata: Metadata = { title: "Pagar", robots: { index: false } };

export default async function CheckoutPage() {
  const me = await requireUser("/checkout");
  const [addresses, shipping, sky] = await Promise.all([
    db.address.findMany({ where: { userId: me.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }),
    getShipping(),
    skydropxReady(),
  ]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="font-display text-4xl font-bold uppercase">Finalizar compra</h1>
      <CheckoutForm
        paymentsReady={mpConfigured()}
        skydropx={sky}
        addresses={addresses.map((a) => ({
          id: a.id,
          label: `${a.recipient} · ${a.street} ${a.extNumber}${a.intNumber ? ` int. ${a.intNumber}` : ""}, ${a.neighborhood}, C.P. ${a.postalCode}, ${a.city}, ${a.state}`,
        }))}
        shipping={{
          flatRate: shipping.flatRate,
          freeOver: shipping.freeOver,
          etaText: shipping.etaText,
          pickupEnabled: shipping.pickupEnabled,
          pickupInstructions: shipping.pickupInstructions,
          reservationMinutes: shipping.reservationMinutes,
        }}
      />
    </div>
  );
}
