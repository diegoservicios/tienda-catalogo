"use client";

import Link from "next/link";
import { Globe2, Lock, Minus, Plus, ShoppingCart, Trash2, Truck } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { formatMXN, ivaIncluido } from "@/lib/format";

export default function CarritoPage() {
  const { lines, subtotal, setQty, remove, ready } = useCart();

  if (!ready) return <div className="mx-auto max-w-7xl px-4 py-16 text-muted">Cargando carrito…</div>;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <ShoppingCart className="mx-auto size-14 text-brand-500" />
        <h1 className="mt-4 font-display text-3xl font-bold uppercase">Tu carrito está vacío</h1>
        <p className="mt-2 text-muted">Busca tu refacción por número de parte o por tipo de aparato.</p>
        <Link href="/productos" className="mt-6 inline-block rounded-lg bg-brand-500 px-6 py-3 font-semibold text-white hover:bg-brand-600">Ver productos</Link>
      </div>
    );
  }

  // Agrupación por origen: anticipa al cliente cuántos paquetes recibirá
  const local = lines.filter((l) => l.origin !== "ALIEXPRESS");
  const imported = lines.filter((l) => l.origin === "ALIEXPRESS");
  const groups = [
    { key: "local", title: "Sale de nuestro almacén en Villahermosa, Tab.", icon: Truck, items: local },
    { key: "imported", title: "Importado: se envía directo desde el proveedor", icon: Globe2, items: imported },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="font-display text-4xl font-bold uppercase">Carrito</h1>
      {groups.length > 1 && (
        <p className="mt-2 rounded-lg bg-sky-brand-50 px-4 py-2 text-sm text-sky-brand">
          Tu compra llegará en {groups.length} paquetes, cada uno con su propio número de rastreo.
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {groups.map(({ key, title, icon: Icon, items }) => (
            <section key={key} className="rounded-2xl border border-line">
              <h2 className="flex items-center gap-2 border-b border-line bg-surface px-4 py-3 text-sm font-semibold">
                <Icon className="size-4 text-brand-600" /> {title}
              </h2>
              <ul className="divide-y divide-line">
                {items.map((l) => (
                  <li key={l.sku} className="flex flex-wrap items-center gap-4 p-4">
                    <div className="min-w-0 flex-1">
                      <Link href={`/producto/${l.slug}`} className="font-semibold hover:text-brand-700">{l.title}</Link>
                      <p className="text-xs text-muted">SKU {l.sku} · {formatMXN(l.price)} c/u</p>
                    </div>
                    <div className="inline-flex items-center rounded-lg border border-line">
                      <button className="p-2 hover:bg-surface" onClick={() => setQty(l.sku, l.qty - 1)} aria-label="Menos"><Minus className="size-4" /></button>
                      <span className="w-8 text-center tabular-nums">{l.qty}</span>
                      <button className="p-2 hover:bg-surface disabled:opacity-40" disabled={l.qty >= l.maxQty} onClick={() => setQty(l.sku, l.qty + 1)} aria-label="Más"><Plus className="size-4" /></button>
                    </div>
                    <span className="w-24 text-right font-bold tabular-nums">{formatMXN(l.price * l.qty)}</span>
                    <button onClick={() => remove(l.sku)} className="rounded-lg p-2 text-muted hover:bg-alert-50 hover:text-alert" aria-label={`Quitar ${l.title}`}>
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-line p-5 lg:sticky lg:top-40">
          <h2 className="font-display text-2xl font-bold uppercase">Resumen</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatMXN(subtotal)}</dd></div>
            <div className="flex justify-between text-muted"><dt>IVA incluido</dt><dd className="tabular-nums">{formatMXN(ivaIncluido(subtotal))}</dd></div>
            <div className="flex justify-between text-muted"><dt>Envío</dt><dd>Se elige en el siguiente paso</dd></div>
            <div className="flex justify-between border-t border-line pt-3 text-lg font-bold"><dt>Subtotal</dt><dd className="tabular-nums">{formatMXN(subtotal)}</dd></div>
          </dl>
          <Link
            href="/checkout"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 py-3.5 font-semibold text-white hover:bg-brand-600"
          >
            <Lock className="size-4" /> Continuar al pago
          </Link>
          <p className="text-center text-xs text-muted">Pago seguro con Mercado Pago: tarjeta, OXXO o transferencia.</p>
        </aside>
      </div>
    </div>
  );
}
