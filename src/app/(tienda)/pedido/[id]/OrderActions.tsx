"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { payAgainAction, verifyMyPaymentAction } from "@/modules/orders/actions";

export function OrderActions({ orderId, canPay }: { orderId: string; canPay: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-5 flex flex-wrap justify-center gap-3">
      {canPay && (
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await payAgainAction(orderId);
              if (r.url) window.location.href = r.url;
              else setError(r.error ?? "Error");
            })
          }
          className="rounded-lg bg-brand-500 px-5 py-2.5 font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
        >
          Pagar ahora
        </button>
      )}
      <button disabled={pending} onClick={() => start(() => verifyMyPaymentAction(orderId))} className="inline-flex items-center gap-2 rounded-lg border border-line px-5 py-2.5 font-semibold hover:bg-surface disabled:opacity-50">
        {pending && <Loader2 className="size-4 animate-spin" />} Ya pagué, verificar
      </button>
      {error && <p role="alert" className="w-full text-sm text-alert">{error}</p>}
    </div>
  );
}
