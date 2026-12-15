import { Globe2, Truck } from "lucide-react";
import type { Product } from "@/modules/catalog/types";

/**
 * Indica de dónde sale el producto. Nunca promete fecha exacta:
 * la fecha real sale de la cotización de Skydropx (Etapa 9) o del proveedor.
 */
export function DeliveryBadge({ product }: { product: Product }) {
  if (product.origin === "ALIEXPRESS") {
    const [a, b] = product.supplierEtaDays ?? [15, 30];
    return (
      <p className="inline-flex items-center gap-1.5 rounded-md bg-sky-brand-50 px-2 py-1 text-xs font-medium text-sky-brand">
        <Globe2 className="size-3.5" /> Importado · envío internacional {product.aeShippingSeparate === false ? "incluido" : "aparte"} · llega en {a}–{b} días
      </p>
    );
  }
  return (
    <p className="inline-flex items-center gap-1.5 rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700">
      <Truck className="size-3.5" /> Sale de Villahermosa, Tab.
    </p>
  );
}
