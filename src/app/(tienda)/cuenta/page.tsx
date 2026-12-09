import Link from "next/link";
import type { Metadata } from "next";
import { MapPin, Package, Truck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function CuentaPage() {
  const me = await requireUser("/cuenta");
  const [orders, shipments, addresses] = await Promise.all([
    db.order.count({ where: { userId: me.id } }),
    db.shipment.count({ where: { fulfillment: { order: { userId: me.id } }, trackingNumber: { not: null }, status: { notIn: ["DELIVERED", "CANCELLED"] } } }),
    db.address.count({ where: { userId: me.id } }),
  ]);
  const cards = [
    { href: "/cuenta/pedidos", icon: Package, t: "Pedidos", v: orders, d: "Compras realizadas" },
    { href: "/cuenta/pedidos", icon: Truck, t: "Envíos en camino", v: shipments, d: "Paquetes con rastreo" },
    { href: "/cuenta/direcciones", icon: MapPin, t: "Direcciones", v: addresses, d: "Domicilios guardados" },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {cards.map(({ href, icon: Icon, t, v, d }) => (
        <Link key={t} href={href} className="rounded-2xl border border-line p-5 transition hover:border-brand-500 hover:shadow-md">
          <Icon className="size-7 text-brand-600" />
          <p className="mt-3 text-3xl font-bold tabular-nums">{v}</p>
          <p className="font-semibold">{t}</p>
          <p className="text-sm text-muted">{d}</p>
        </Link>
      ))}
    </div>
  );
}
