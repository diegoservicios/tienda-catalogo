"use client";

import { useState } from "react";
import { initMercadoPago, Wallet } from "@mercadopago/sdk-react";
import { Loader2, Lock } from "lucide-react";

/**
 * Botón de pago de Mercado Pago (Checkout Pro · Wallet Brick).
 *
 * El botón se muestra de inmediato; al tocarlo llama a `createPayment`, que crea el pedido y la
 * preferencia EN EL SERVIDOR (precios, existencias y envío se recalculan allá) y devuelve el
 * `preferenceId`. Con eso Mercado Pago abre su checkout. La tienda nunca ve datos de tarjeta.
 *
 * Sin `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY`, o si el botón de Mercado Pago no carga, se usa el botón
 * propio que redirige a la misma página de pago (`url`), para que la tienda nunca se quede sin cobrar.
 */

export type PaymentResult = { url?: string; preferenceId?: string; error?: string };

interface Props {
  createPayment: () => Promise<PaymentResult>;
  /** Se llama justo antes de que el cliente salga a Mercado Pago */
  onLeaving?: () => void;
  onError: (message: string) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}

const PUBLIC_KEY = (process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY ?? "").trim();
let initialized = false;

function ensureInit() {
  if (initialized || !PUBLIC_KEY) return;
  initMercadoPago(PUBLIC_KEY, { locale: "es-MX" });
  initialized = true;
}

export function MercadoPagoButton({ createPayment, onLeaving, onError, disabled, label = "Pagar con Mercado Pago", className }: Props) {
  const [walletFailed, setWalletFailed] = useState(false);
  const [walletReady, setWalletReady] = useState(false);
  const [busy, setBusy] = useState(false);

  // Botón propio: redirige a la página de pago de Mercado Pago (flujo anterior)
  if (!PUBLIC_KEY || walletFailed) {
    async function go() {
      setBusy(true);
      const r = await createPayment().catch(() => ({ error: "No se pudo continuar." }) as PaymentResult);
      if (r.url) {
        onLeaving?.();
        window.location.href = r.url;
        return;
      }
      onError(r.error ?? "No se pudo continuar.");
      setBusy(false);
    }
    return (
      <button
        type="button"
        onClick={go}
        disabled={busy || disabled}
        className={className ?? "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 py-3.5 font-semibold text-white hover:bg-brand-600 disabled:opacity-50"}
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />} {label}
      </button>
    );
  }

  ensureInit();

  return (
    // inert: mientras falten datos (dirección, paquetería…) el botón no responde
    <div inert={disabled} aria-disabled={disabled} className={disabled ? "pointer-events-none opacity-50" : undefined}>
      {!walletReady && (
        <p className="flex items-center justify-center gap-2 py-3 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" /> Cargando Mercado Pago…
        </p>
      )}
      <Wallet
        locale="es-MX"
        customization={{ theme: "default", valueProp: "security_safety" }}
        onSubmit={async () => {
          const r = await createPayment().catch(() => ({ error: "No se pudo continuar." }) as PaymentResult);
          if (r.preferenceId) {
            onLeaving?.();
            return r.preferenceId;
          }
          const msg = r.error ?? "No se pudo continuar.";
          onError(msg);
          throw new Error(msg);
        }}
        onReady={() => setWalletReady(true)}
        onError={(e) => {
          // Error del botón (p. ej. Public Key inválida): se usa el botón propio
          console.error("[mercadopago wallet]", e);
          setWalletFailed(true);
        }}
      />
    </div>
  );
}
