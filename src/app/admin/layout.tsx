import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import {
  Boxes,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  FileText,
  Mail,
  Package,
  PlugZap,
  Settings,
  Download,
  Globe2,
  Star,
  BarChart3,
  TicketPercent,
  Undo2,
  BookOpen,
  Receipt,
  Newspaper,
} from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { logoutAction } from "@/modules/auth/actions";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: { default: "Panel", template: "%s · Panel" }, robots: { index: false } };

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/productos", label: "Productos", icon: Package },
  { href: "/admin/inventario", label: "Inventario", icon: Boxes },
  { href: "/admin/ventas", label: "Ventas y reportes", icon: BarChart3 },
  { href: "/admin/pedidos", label: "Pedidos", icon: ClipboardList },
  { href: "/admin/devoluciones", label: "Devoluciones", icon: Undo2, badge: "returns" },
  { href: "/admin/cupones", label: "Cupones", icon: TicketPercent },
  { href: "/admin/facturas", label: "Facturas", icon: Receipt, badge: "invoices" },
  { href: "/admin/boletin", label: "Boletín", icon: Newspaper },
  { href: "/admin/cotizaciones", label: "Cotizaciones", icon: FileText, badge: "quotes" },
  { href: "/admin/mensajes", label: "Mensajes", icon: Mail, badge: "messages" },
  { href: "/admin/resenas", label: "Reseñas", icon: Star },
  { href: "/admin/guias", label: "Guías", icon: BookOpen },
  { href: "/admin/catalogo", label: "Catálogo PDF", icon: BookOpen },
  { href: "/admin/mercadolibre", label: "Mercado Libre", icon: Download },
  { href: "/admin/aliexpress", label: "AliExpress", icon: Globe2 },
  { href: "/admin/integraciones", label: "Integraciones", icon: PlugZap },
  { href: "/admin/configuracion", label: "Configuración", icon: Settings },
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const [newMessages, newQuotes, openReturns, newInvoices] = await Promise.all([
    db.contactMessage.count({ where: { status: "NEW" } }),
    db.quoteRequest.count({ where: { status: "NEW" } }),
    db.return.count({ where: { status: "REQUESTED" } }),
    db.invoiceRequest.count({ where: { status: "REQUESTED" } }),
  ]);
  const badges = { messages: newMessages, quotes: newQuotes, returns: openReturns, invoices: newInvoices };

  return (
    <div className="flex min-h-dvh bg-surface">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-white md:flex">
        <Link href="/admin" className="border-b border-line p-4">
          <Image src="/logo.jpg" alt="Servicios Especializados" width={1080} height={460} className="h-10 w-auto" />
        </Link>
        <nav className="flex-1 space-y-0.5 p-3 text-sm">
          {NAV.map(({ href, label, icon: Icon, ...rest }) => (
            <Link key={href} href={href} className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-ink hover:bg-brand-50 hover:text-brand-700">
              <Icon className="size-4" />
              <span className="flex-1">{label}</span>
              {"badge" in rest && badges[rest.badge] > 0 && (
                <span className="rounded-full bg-alert px-1.5 text-xs font-bold text-white">{badges[rest.badge]}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="space-y-1 border-t border-line p-3 text-sm">
          <Link href="/" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2 text-muted hover:bg-surface">
            <ExternalLink className="size-4" /> Ver tienda
          </Link>
          <p className="truncate px-3 text-xs text-muted" title={user.email}>{user.email} · {user.role}</p>
          <form action={logoutAction}>
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-muted hover:bg-alert-50 hover:text-alert">
              <LogOut className="size-4" /> Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Navegación móvil */}
        <nav className="flex gap-1 overflow-x-auto border-b border-line bg-white p-2 text-sm md:hidden">
          {NAV.map(({ href, label }) => (
            <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-1.5 font-medium hover:bg-brand-50">{label}</Link>
          ))}
        </nav>
        <div className="mx-auto max-w-6xl p-4 md:p-8">{children}</div>
      </div>
    </div>
  );
}
