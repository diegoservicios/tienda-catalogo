import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/forms";
import { unsubscribeAction } from "@/modules/newsletter/actions";

export const metadata: Metadata = { title: "Darme de baja", robots: { index: false } };

/** La baja se confirma con un botón (no al abrir el enlace) para que los filtros de correo no den de baja por error */
export default async function BajaPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="font-display text-3xl font-bold uppercase">Darme de baja</h1>
      <p className="mt-2 text-muted">Ya no recibirás promociones. Los correos de tus pedidos te seguirán llegando.</p>
      <ActionForm action={unsubscribeAction} className="mt-6 space-y-4">
        <input type="hidden" name="token" value={t ?? ""} />
        <Submit>Confirmar baja</Submit>
      </ActionForm>
    </div>
  );
}
