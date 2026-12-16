"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { timeLeft } from "@/modules/sales/rules";

/** "Oferta termina en 2 d 5 h" — se actualiza cada minuto */
export function OfferCountdown({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null; // evita diferencias entre servidor y navegador
  const left = timeLeft(new Date(endsAt), now);
  if (!left) return <p className="mt-2 text-sm font-medium text-muted">La oferta terminó.</p>;
  return (
    <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-alert-50 px-2 py-1 text-sm font-semibold text-alert">
      <Timer className="size-4" /> Oferta termina en {left}
    </p>
  );
}
