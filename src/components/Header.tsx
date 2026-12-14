import Link from "next/link";
import Image from "next/image";
import { LayoutDashboard, Menu, Search, Truck, User, ShieldCheck } from "lucide-react";
import { CATEGORIES } from "@/modules/catalog/categories";
import { CategoryIcon } from "./CategoryIcon";
import { CartButton } from "./cart/CartButton";
import { QuoteButton } from "./quote/QuoteButton";
import { getCompany } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth";

function SearchBox({ className = "" }: { className?: string }) {
  return (
    <form action="/productos" role="search" className={`relative ${className}`}>
      <label htmlFor="q" className="sr-only">Buscar refacciones</label>
      <input
        id="q"
        name="q"
        type="search"
        placeholder="Busca por pieza, número de parte o modelo (ej. 222D6383P001)"
        className="w-full rounded-lg border border-line bg-surface py-2.5 pl-4 pr-12 text-sm placeholder:text-muted focus:border-navy-400 focus:bg-white focus:shadow-[0_0_0_4px_rgb(52_99_165/0.12)] focus:outline-none"
      />
      <button type="submit" aria-label="Buscar" className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-md bg-brand-500 text-white shadow-sm hover:bg-brand-600 hover:shadow-md">
        <Search className="size-4" />
      </button>
    </form>
  );
}

export async function Header() {
  const [COMPANY, user] = await Promise.all([getCompany(), getCurrentUser()]);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md transition-shadow duration-300">
      {/* Franja de confianza */}
      <div className="bg-gradient-to-r from-navy-950 via-navy-800 to-navy-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-6 px-4 py-1.5 text-xs font-medium sm:justify-between">
          <span className="inline-flex items-center gap-1.5"><Truck className="size-3.5 text-brand-300" /> Envíos a todo México desde Villahermosa, Tabasco</span>
          <span className="hidden items-center gap-1.5 sm:inline-flex"><ShieldCheck className="size-3.5 text-brand-300" /> Pago seguro con Mercado Pago</span>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        {/* Menú móvil (sin JS) */}
        <details className="group relative lg:hidden">
          <summary className="list-none rounded-lg p-2 text-navy-900 hover:bg-navy-50" aria-label="Abrir menú">
            <Menu className="size-6" />
          </summary>
          <nav className="absolute left-0 top-12 z-50 w-72 origin-top-left animate-fade-up rounded-xl border border-line bg-white p-2 shadow-2xl shadow-navy-900/15">
            {CATEGORIES.map((c) => (
              <Link key={c.slug} href={`/productos?categoria=${c.slug}`} className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-navy-50 hover:text-navy-800">
                <CategoryIcon category={c.slug} className="size-5 text-brand-600" />
                {c.name}
              </Link>
            ))}
            <Link href="/contacto" className="mt-1 block border-t border-line px-3 py-2.5 font-medium text-sky-brand">Contacto</Link>
          </nav>
        </details>

        <Link href="/" className="shrink-0" aria-label={`${COMPANY.name}, inicio`}>
          <Image src="/logo.jpg" alt={COMPANY.name} width={1080} height={460} priority className="h-11 w-auto sm:h-14" />
        </Link>

        <SearchBox className="mx-2 hidden flex-1 md:block" />

        <nav className="ml-auto flex items-center gap-1">
          {user && user.role !== "CUSTOMER" && (
            <Link href="/admin" className="inline-flex items-center gap-2 rounded-lg px-3 py-2 font-medium text-sky-brand hover:bg-sky-brand-50" aria-label="Panel administrativo">
              <LayoutDashboard className="size-6" />
              <span className="hidden lg:inline">Panel</span>
            </Link>
          )}
          <Link href={user ? "/cuenta" : "/ingresar"} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 font-medium text-navy-900 hover:bg-navy-50" aria-label={user ? "Mi cuenta" : "Iniciar sesión"}>
            <User className="size-6" />
            <span className="hidden lg:inline">{user ? (user.name?.split(" ")[0] ?? "Mi cuenta") : "Ingresar"}</span>
          </Link>
          <QuoteButton />
          <CartButton />
        </nav>
      </div>

      <div className="px-4 pb-3 md:hidden">
        <SearchBox />
      </div>

      {/* Categorías escritorio */}
      <nav className="hidden border-t border-line bg-white/60 lg:block" aria-label="Categorías">
        <ul className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 xl:justify-between">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/productos?categoria=${c.slug}`}
                className="group flex items-center gap-1.5 border-b-2 border-transparent px-2 py-2.5 text-sm font-medium text-navy-900 hover:border-navy-500 hover:text-navy-600"
              >
                <CategoryIcon category={c.slug} className="size-4 text-brand-600 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110" />
                {c.short}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
