"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Globe2, Loader2, MapPin, RefreshCw, Store, TicketPercent, Truck, X } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { MercadoPagoButton, type PaymentResult } from "@/components/payments/MercadoPagoButton";
import { formatMXN, ivaIncluido } from "@/lib/format";
import { checkCouponAction, checkoutAction } from "@/modules/orders/actions";
import { TrustBadges } from "@/components/TrustBadges";
import { aeShippingAction, quoteShippingAction } from "@/modules/shipping/actions";

type Method = "skydropx" | "flat" | "pickup";
type Rate = { id: string; carrier: string; service: string; days: number | null; price: number };
type Quote = { none: true } | { quoteId: string; rates: Rate[] };

interface Props {
  paymentsReady: boolean;
  skydropx: boolean; // cotización en vivo con paqueterías
  addresses: { id: string; label: string }[];
  shipping: { flatRate: number | null; freeOver: number | null; etaText: string | null; pickupEnabled: boolean; pickupInstructions: string | null; reservationMinutes: number };
}

const days = (d: number | null) => (d == null ? "" : d <= 1 ? "1 día hábil" : `${d} días hábiles`);

export function CheckoutForm({ paymentsReady, skydropx, addresses, shipping }: Props) {
  const { lines, subtotal, ready, forgetSaved } = useCart();
  const home: Method | null = skydropx ? "skydropx" : shipping.flatRate != null ? "flat" : null;
  const [method, setMethod] = useState<Method>(home ?? "pickup");
  const [addressId, setAddressId] = useState<string | null>(addresses[0]?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [rateId, setRateId] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  // Una llave por intento: si el cliente da doble clic no se crean dos pedidos
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const cartKey = JSON.stringify(lines.map((l) => [l.sku, l.qty]));
  const hasOwn = lines.some((l) => l.origin !== "ALIEXPRESS");
  const hasAe = lines.some((l) => l.origin === "ALIEXPRESS");
  const ownSubtotal = lines.filter((l) => l.origin !== "ALIEXPRESS").reduce((n, l) => n + l.price * l.qty, 0);
  const [ae, setAe] = useState<{ price: number; days: string } | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  // Si cambia el carrito, el descuento se vuelve a calcular
  useEffect(() => {
    if (!coupon) return;
    let alive = true;
    checkCouponAction({ code: coupon.code, lines: lines.map((l) => ({ sku: l.sku, qty: l.qty })) }).then((r) => {
      if (!alive) return;
      if (r.discount != null && r.code) setCoupon({ code: r.code, discount: r.discount });
      else {
        setCoupon(null);
        setCouponError(r.error ?? "El cupón ya no aplica.");
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey]);

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    setCouponError(null);
    const r = await checkCouponAction({ code: couponInput, lines: lines.map((l) => ({ sku: l.sku, qty: l.qty })) }).catch(() => ({ error: "No se pudo revisar el cupón." }) as const);
    setCheckingCoupon(false);
    if ("discount" in r && r.discount != null && r.code) {
      setCoupon({ code: r.code, discount: r.discount });
      setCouponInput("");
    } else setCouponError(r.error ?? "Cupón no válido.");
  }
  const [aeError, setAeError] = useState<string | null>(null);

  // Envío internacional de AliExpress: no depende de la dirección
  useEffect(() => {
    if (!ready || !hasAe) return setAe(null);
    let alive = true;
    setAe(null);
    setAeError(null);
    aeShippingAction(lines.map((l) => ({ sku: l.sku, qty: l.qty })))
      .then((r) => alive && ("error" in r ? setAeError(r.error) : setAe(r)))
      .catch(() => alive && setAeError("No se pudo calcular el envío internacional."));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, ready, hasAe]);

  // Cotiza cada vez que cambia la dirección o el carrito. El precio se guarda en el servidor.
  useEffect(() => {
    if (method !== "skydropx" || !addressId || !ready || !lines.length) return;
    let alive = true;
    setQuote(null);
    setRateId(null);
    setQuoteError(null);
    setQuoting(true);
    const t = setTimeout(async () => {
      const r = await quoteShippingAction({ addressId, lines: lines.map((l) => ({ sku: l.sku, qty: l.qty })) }).catch(() => ({ error: "No se pudo cotizar. Intenta de nuevo." }) as const);
      if (!alive) return;
      setQuoting(false);
      if ("error" in r && r.error) return setQuoteError(r.error);
      if ("none" in r && r.none) return setQuote({ none: true });
      if ("quoteId" in r && r.quoteId && r.rates) {
        setQuote({ quoteId: r.quoteId, rates: r.rates });
        setRateId(r.rates[0]?.id ?? null);
      }
    }, 350);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method, addressId, cartKey, ready, nonce]);

  const selected = quote && "rates" in quote ? quote.rates.find((r) => r.id === rateId) ?? null : null;
  // Envío de lo que sale de nuestro almacén (Skydropx / tarifa fija / recoger)
  const shippingCost = useMemo<number | null>(() => {
    if (method === "pickup") return shipping.pickupEnabled ? 0 : null; // sin ninguna forma de entrega: "Por definir"
    if (!hasOwn) return 0;
    if (method === "flat") return shipping.freeOver != null && ownSubtotal >= shipping.freeOver ? 0 : shipping.flatRate ?? null;
    if (quote && "none" in quote) return 0;
    return selected?.price ?? null;
  }, [method, shipping, ownSubtotal, hasOwn, quote, selected]);
  const aeCost = hasAe ? ae?.price ?? null : 0;
  const discount = coupon?.discount ?? 0;
  const total = subtotal - discount + (shippingCost ?? 0) + (aeCost ?? 0);

  if (!ready) return <p className="mt-8 text-muted">Cargando…</p>;
  if (!lines.length) {
    return (
      <div className="mt-8 rounded-2xl border border-dashed border-line p-10 text-center">
        <p>Tu carrito está vacío.</p>
        <Link href="/productos" className="mt-3 inline-block font-semibold text-sky-brand underline">Ver productos</Link>
      </div>
    );
  }

  const needsAddress = method !== "pickup";
  const blocked = !paymentsReady || (!home && !shipping.pickupEnabled) || (needsAddress && !addressId) || shippingCost == null || aeCost == null || quoting;

  // Crea el pedido y la preferencia en el servidor; el botón de Mercado Pago abre el pago con ella
  async function createPayment(): Promise<PaymentResult> {
    setError(null);
    return checkoutAction({
      lines: lines.map((l) => ({ sku: l.sku, qty: l.qty })),
      addressId: needsAddress ? addressId : null,
      shippingMethod: method,
      quoteId: method === "skydropx" && quote && "quoteId" in quote ? quote.quoteId : null,
      rateId: method === "skydropx" ? rateId : null,
      idempotencyKey,
      couponCode: coupon?.code ?? null,
    });
  }

  const option = (value: Method, icon: React.ReactNode, title: string, detail: string, price: string, disabled = false) => (
    <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${method === value ? "border-brand-500 bg-brand-50" : "border-line"} ${disabled ? "cursor-not-allowed opacity-50" : ""}`}>
      <input type="radio" name="method" className="mt-1 accent-brand-500" checked={method === value} disabled={disabled} onChange={() => setMethod(value)} />
      <span className="flex-1">
        <span className="flex items-center gap-2 font-semibold">{icon}{title}</span>
        <span className="block text-sm text-muted">{detail}</span>
      </span>
      <span className="font-semibold tabular-nums">{price}</span>
    </label>
  );

  const homeDetail =
    home === "skydropx"
      ? `Paqueterías nacionales con rastreo${shipping.freeOver != null ? ` · la opción más económica es gratis desde ${formatMXN(shipping.freeOver)}` : ""}`
      : home === "flat"
        ? `${shipping.etaText ?? "Paquetería nacional"}${shipping.freeOver != null ? ` · gratis desde ${formatMXN(shipping.freeOver)}` : ""}`
        : "Por ahora no disponible en línea. Escríbenos para cotizar.";
  const homePrice = !home ? "—" : method === home && shippingCost != null ? (shippingCost === 0 ? "Gratis" : formatMXN(shippingCost)) : home === "skydropx" ? "Según destino" : "";

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <section className="rounded-2xl border border-line p-5">
          <h2 className="mb-3 font-semibold">1. Entrega</h2>
          <div className="space-y-3">
            {option(home ?? "flat", <Truck className="size-4 text-sky-brand" />, "Envío a domicilio", homeDetail, homePrice, !home)}
            {shipping.pickupEnabled && option("pickup", <Store className="size-4 text-sky-brand" />, "Recoger en tienda", shipping.pickupInstructions ?? "Te avisamos cuando esté listo.", "Gratis")}
          </div>
        </section>

        {needsAddress && home && (
          <section className="rounded-2xl border border-line p-5">
            <h2 className="mb-3 font-semibold">2. Dirección de envío</h2>
            {addresses.length ? (
              <div className="space-y-2">
                {addresses.map((a) => (
                  <label key={a.id} className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${addressId === a.id ? "border-brand-500 bg-brand-50" : "border-line"}`}>
                    <input type="radio" name="address" className="mt-0.5 accent-brand-500" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                    <MapPin className="size-4 shrink-0 text-muted" /> {a.label}
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">Aún no tienes direcciones guardadas.</p>
            )}
            <Link href="/cuenta/direcciones?next=/checkout" className="mt-3 inline-block text-sm font-semibold text-sky-brand underline">+ Agregar dirección</Link>
          </section>
        )}

        {hasAe && (
          <section className="rounded-2xl border border-line p-5" aria-live="polite">
            <h2 className="mb-1 flex items-center gap-2 font-semibold"><Globe2 className="size-4 text-sky-brand" /> Envío internacional (AliExpress)</h2>
            <p className="text-sm text-muted">
              Estas piezas llegan directo del proveedor{method === "pickup" ? " a nuestra tienda" : " a tu domicilio"} en un paquete aparte, con su propio rastreo.
            </p>
            {aeError ? (
              <p className="mt-2 rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">{aeError}</p>
            ) : (
              <p className="mt-2 flex justify-between text-sm">
                <span>Llega en {ae ? ae.days : "…"}</span>
                <strong className="tabular-nums">{ae ? (ae.price ? formatMXN(ae.price) : "Gratis") : "Calculando…"}</strong>
              </p>
            )}
          </section>
        )}

        {method === "skydropx" && addressId && hasOwn && (
          <section className="rounded-2xl border border-line p-5" aria-live="polite">
            <h2 className="mb-3 font-semibold">3. Paquetería</h2>
            {quoting && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Cotizando con las paqueterías…</p>}
            {quoteError && (
              <div className="rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">
                {quoteError}{" "}
                <button type="button" onClick={() => setNonce((n) => n + 1)} className="inline-flex items-center gap-1 font-semibold underline"><RefreshCw className="size-3" /> Reintentar</button>
              </div>
            )}
            {quote && "none" in quote && <p className="text-sm">Todo tu pedido viene de AliExpress: no hay paquete desde nuestro almacén.</p>}
            {quote && "rates" in quote && (
              <div className="space-y-2">
                {quote.rates.map((r) => (
                  <label key={r.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${rateId === r.id ? "border-brand-500 bg-brand-50" : "border-line"}`}>
                    <input type="radio" name="rate" className="accent-brand-500" checked={rateId === r.id} onChange={() => setRateId(r.id)} />
                    <span className="flex-1"><strong>{r.carrier}</strong> {r.service}<span className="block text-muted">{days(r.days)}</span></span>
                    <span className="font-semibold tabular-nums">{r.price === 0 ? "Gratis" : formatMXN(r.price)}</span>
                  </label>
                ))}
                <p className="text-xs text-muted">Los días son estimados de la paquetería a partir de que entregamos tu paquete.</p>
              </div>
            )}
          </section>
        )}
      </div>

      <aside className="h-fit space-y-4 rounded-2xl border border-line p-5 lg:sticky lg:top-40">
        <h2 className="font-display text-2xl font-bold uppercase">Tu pedido</h2>
        <ul className="divide-y divide-line text-sm">
          {lines.map((l) => (
            <li key={l.sku} className="flex justify-between gap-3 py-2">
              <span>{l.qty} × {l.title}</span>
              <span className="tabular-nums">{formatMXN(l.price * l.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-2 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatMXN(subtotal)}</dd></div>
          {coupon && (
            <div className="flex justify-between text-brand-700">
              <dt className="flex items-center gap-1">
                Cupón {coupon.code}
                <button type="button" onClick={() => setCoupon(null)} aria-label="Quitar cupón" className="rounded p-0.5 hover:bg-brand-50"><X className="size-3.5" /></button>
              </dt>
              <dd className="tabular-nums">−{formatMXN(coupon.discount)}</dd>
            </div>
          )}
          {hasOwn && <div className="flex justify-between"><dt>Envío{hasAe ? " desde almacén" : ""}</dt><dd className="tabular-nums">{shippingCost == null ? "Por definir" : shippingCost ? formatMXN(shippingCost) : "Gratis"}</dd></div>}
          {hasAe && <div className="flex justify-between"><dt>Envío internacional</dt><dd className="tabular-nums">{aeCost == null ? "Calculando…" : aeCost ? formatMXN(aeCost) : "Incluido"}</dd></div>}
          <div className="flex justify-between text-muted"><dt>IVA incluido</dt><dd className="tabular-nums">{formatMXN(ivaIncluido(total))}</dd></div>
          <div className="flex justify-between border-t border-line pt-3 text-lg font-bold"><dt>Total</dt><dd className="tabular-nums">{formatMXN(total)}</dd></div>
        </dl>
        {!coupon && (
          <form onSubmit={applyCoupon} className="space-y-1">
            <label htmlFor="coupon" className="flex items-center gap-1.5 text-sm font-semibold"><TicketPercent className="size-4 text-sky-brand" /> ¿Tienes un cupón?</label>
            <div className="flex gap-2">
              <input
                id="coupon"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="CÓDIGO"
                autoComplete="off"
                maxLength={40}
                className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm uppercase focus:border-brand-500 focus:outline-none"
              />
              <button disabled={checkingCoupon || !couponInput.trim()} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold hover:bg-surface disabled:opacity-50">
                {checkingCoupon ? "…" : "Aplicar"}
              </button>
            </div>
            {couponError && <p role="alert" className="text-xs text-alert">{couponError}</p>}
          </form>
        )}
        {error && <p role="alert" className="rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">{error}</p>}
        {!paymentsReady && <p className="rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">Los pagos en línea aún no están activos.</p>}
        {/* El pedido ya guarda los artículos: al salir a pagar se borra el carrito guardado */}
        <MercadoPagoButton createPayment={createPayment} onLeaving={forgetSaved} onError={setError} disabled={blocked} />
        <p className="text-center text-xs text-muted">
          Te llevamos a Mercado Pago para pagar con tarjeta, OXXO o SPEI. Apartamos tu mercancía {shipping.reservationMinutes} minutos mientras pagas.
          El precio y la existencia se confirman al crear el pedido.
        </p>
        <TrustBadges compact />
      </aside>
    </div>
  );
}
