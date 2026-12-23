import { Globe2, PackageX } from "lucide-react";
import type { Product } from "@/modules/catalog/types";
import { deliveryInfo } from "@/modules/catalog/delivery";

/**
 * Etiqueta de entrega: verde "Envío inmediato" (inventario propio) o ámbar "Sobre pedido"
 * con fechas estimadas (importados). La fecha exacta del propio la da la paquetería al pagar.
 */
export function DeliveryBadge({ product, size = "sm" }: { product: Product; size?: "sm" | "lg" }) {
  const d = deliveryInfo(product);
  const lg = size === "lg";
  if (d.kind === "on-order") {
    return (
      <div className={`flex items-start gap-2 rounded-xl bg-amber-50 text-amber-900 ring-1 ring-amber-200 ${lg ? "p-3 text-sm" : "px-2 py-1 text-xs"}`}>
        <Globe2 className={`${lg ? "size-5" : "size-3.5"} mt-0.5 shrink-0 text-amber-600`} />
        <p>
          <strong className="font-semibold">Sobre pedido</strong>{lg ? " · " : <br />}{d.detail}
          {lg && (
            <span className="mt-0.5 block text-amber-800/90">
              Producto importado. Envío internacional {d.shippingIncluded ? "incluido en el precio" : "se calcula al pagar"}.
            </span>
          )}
        </p>
      </div>
    );
  }
  if (d.kind === "sold-out") {
    return (
      <p className={`inline-flex items-center gap-1.5 rounded-xl bg-surface font-medium text-muted ${lg ? "p-3 text-sm" : "px-2 py-1 text-xs"}`}>
        <PackageX className={lg ? "size-5" : "size-3.5"} /> Agotado · {d.detail.toLowerCase()}
      </p>
    );
  }
  if (!lg) {
    // Tarjetas: dos renglones cortos para que no se amontone en columnas angostas
    return (
      <p className="text-xs text-brand-800">
        <span className="flex items-center gap-1.5 font-medium"><span aria-hidden className="size-1.5 rounded-full bg-brand-500" /> Envío inmediato</span>
        <span className="block pl-3 text-muted">{d.detail}</span>
      </p>
    );
  }
  return (
    <p className="inline-flex items-center gap-2 text-sm text-ink">
      <span aria-hidden className="size-2 rounded-full bg-brand-500" /> <strong className="font-medium">Envío inmediato</strong> <span className="text-muted">· {d.detail}</span>
    </p>
  );
}
