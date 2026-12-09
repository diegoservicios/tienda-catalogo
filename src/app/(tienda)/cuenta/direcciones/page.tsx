import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { addAddressAction, deleteAddressAction, listEstados, setDefaultAddressAction } from "@/modules/account/actions";

export const metadata: Metadata = { title: "Mis direcciones" };

export default async function Direcciones({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const me = await requireUser("/cuenta/direcciones");
  const { next } = await searchParams;
  const [addresses, estados] = await Promise.all([
    db.address.findMany({ where: { userId: me.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }),
    listEstados(),
  ]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {next === "/checkout" && addresses.length > 0 && (
        <Link href="/checkout" className="rounded-lg bg-brand-500 px-4 py-3 text-center font-semibold text-white hover:bg-brand-600 lg:col-span-2">
          ← Volver a finalizar mi compra
        </Link>
      )}
      <section className="space-y-3">
        <h2 className="font-semibold">Direcciones guardadas</h2>
        {addresses.length === 0 && <p className="text-sm text-muted">Aún no tienes direcciones.</p>}
        {addresses.map((a) => (
          <div key={a.id} className={`rounded-xl border p-4 text-sm ${a.isDefault ? "border-brand-500" : "border-line"}`}>
            <p className="font-semibold">{a.recipient} {a.isDefault && <span className="text-xs text-brand-700">(principal)</span>}</p>
            <p>{a.street} {a.extNumber}{a.intNumber ? ` int. ${a.intNumber}` : ""}, {a.neighborhood}</p>
            <p>C.P. {a.postalCode}, {a.city}, {a.state}</p>
            <p className="text-muted">Tel. {a.phone}{a.references ? ` · ${a.references}` : ""}</p>
            <div className="mt-2 flex gap-3">
              {!a.isDefault && (
                <form action={setDefaultAddressAction}><input type="hidden" name="id" value={a.id} /><button className="text-sky-brand hover:underline">Hacer principal</button></form>
              )}
              <form action={deleteAddressAction}><input type="hidden" name="id" value={a.id} /><button className="text-alert hover:underline">Eliminar</button></form>
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line p-5">
        <h2 className="mb-3 font-semibold">Agregar dirección</h2>
        <ActionForm action={addAddressAction}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Quién recibe<input name="recipient" required className={inputCls} /></label>
            <label className="text-sm font-medium">Teléfono<input name="phone" type="tel" required className={inputCls} /></label>
            <label className="text-sm font-medium sm:col-span-2">Calle<input name="street" required className={inputCls} /></label>
            <label className="text-sm font-medium">No. exterior<input name="extNumber" required className={inputCls} /></label>
            <label className="text-sm font-medium">No. interior<input name="intNumber" className={inputCls} /></label>
            <label className="text-sm font-medium">Colonia<input name="neighborhood" required className={inputCls} /></label>
            <label className="text-sm font-medium">Código postal<input name="postalCode" required inputMode="numeric" maxLength={5} className={inputCls} /></label>
            <label className="text-sm font-medium">Ciudad / municipio<input name="city" required className={inputCls} /></label>
            <label className="text-sm font-medium">Estado
              <select name="state" required defaultValue="" className={inputCls}>
                <option value="" disabled>Selecciona…</option>
                {estados.map((e) => <option key={e}>{e}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium sm:col-span-2">Referencias<input name="references" className={inputCls} placeholder="Entre calles, color de fachada…" /></label>
          </div>
          <Submit className="w-full">Guardar dirección</Submit>
        </ActionForm>
      </section>
    </div>
  );
}
