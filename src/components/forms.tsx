"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
export type FormState = { error?: string; ok?: string } | undefined;


export function Submit({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className={`rounded-lg bg-brand-500 px-5 py-2.5 font-semibold text-white hover:bg-brand-600 disabled:opacity-60 ${className}`}
    >
      {pending ? "Procesando…" : children}
    </button>
  );
}

export function Notice({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">{state.error}</p>;
  if (state.ok) return <p role="status" className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">{state.ok}</p>;
  return null;
}

/** Formulario con server action + mensajes de error/éxito */
export function ActionForm({
  action,
  children,
  className = "space-y-4",
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className}>
      <Notice state={state} />
      {children}
    </form>
  );
}
