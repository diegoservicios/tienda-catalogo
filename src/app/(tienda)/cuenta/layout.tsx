import Link from "next/link";
import { LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { logoutAction } from "@/modules/auth/actions";

const NAV = [
  { href: "/cuenta", label: "Resumen" },
  { href: "/cuenta/pedidos", label: "Pedidos y envíos" },
  { href: "/cuenta/favoritos", label: "Favoritos" },
  { href: "/cuenta/aparatos", label: "Mis aparatos" },
  { href: "/cuenta/direcciones", label: "Direcciones" },
  { href: "/cuenta/seguridad", label: "Contraseña" },
];

export default async function CuentaLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/cuenta");
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold uppercase">Mi cuenta</h1>
      <p className="text-muted">Hola, {user.name ?? user.email}</p>
      <div className="mt-6 grid gap-8 md:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-lg px-3 py-2 font-medium hover:bg-brand-50 hover:text-brand-700">{n.label}</Link>
          ))}
          <Link href="/contacto" className="whitespace-nowrap rounded-lg px-3 py-2 font-medium hover:bg-brand-50">Solicitar asistencia</Link>
          <form action={logoutAction}>
            <button className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-muted hover:bg-alert-50 hover:text-alert">
              <LogOut className="size-4" /> Cerrar sesión
            </button>
          </form>
        </nav>
        <div>{children}</div>
      </div>
    </div>
  );
}
