import Link from "next/link";
import { BadgeCheck, Lock, RotateCcw, Truck } from "lucide-react";

/**
 * Sellos de confianza (pago seguro, envíos, garantía, piezas vendidas).
 * Sin datos del servidor para poder usarse también dentro de componentes de cliente.
 */
export function TrustBadges({ compact = false, sold }: { compact?: boolean; sold?: number }) {
  const items = [
    { icon: Lock, title: "Pago 100 % seguro", detail: "Procesado por Mercado Pago. No guardamos tu tarjeta." },
    { icon: Truck, title: "Envío a todo México", detail: "Con número de guía para rastrear tu paquete." },
    { icon: RotateCcw, title: "Garantía y devoluciones", detail: "Solicítala desde tu cuenta.", href: "/politicas/garantias" },
    ...(sold && sold > 0 ? [{ icon: BadgeCheck, title: `${sold.toLocaleString("es-MX")} pieza${sold === 1 ? "" : "s"} vendida${sold === 1 ? "" : "s"}`, detail: "Clientes que ya compraron esta refacción." }] : []),
  ];
  return (
    <ul className={compact ? "grid grid-cols-2 gap-2 text-xs" : "grid gap-3 text-sm sm:grid-cols-2"}>
      {items.map(({ icon: Icon, title, detail, href }) => (
        <li key={title} className={`flex gap-2 rounded-xl bg-white/70 ring-1 ring-line ${compact ? "p-2" : "p-3"}`}>
          <Icon className={`${compact ? "size-4" : "size-5"} shrink-0 text-brand-600`} aria-hidden />
          <span>
            <strong className="block leading-tight">{href ? <Link href={href} className="hover:underline">{title}</Link> : title}</strong>
            {!compact && <span className="text-muted">{detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
