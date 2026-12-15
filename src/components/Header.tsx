import Link from "next/link";
import Image from "next/image";
import { LayoutDashboard, Menu, Search, Truck, User, ShieldCheck } from "lucide-react";
import { CATEGORIES } from "@/modules/catalog/categories";
import { CategoryIcon } from "./CategoryIcon";
import { SearchSuggest } from "./SearchSuggest";
import { CartButton } from "./cart/CartButton";
import { QuoteButton } from "./quote/QuoteButton";
import { getCompany } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth";

function SearchBox({ className = "", id }: { className?: string; id: string }) {
  return (
    <form action="/productos" role="search" className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">Buscar refacciones</label>
      <SearchSuggest
        id={id}
        placeholder="Busca por pieza, número de parte o modelo (ej. 222D6383P001)"
        className="w-full rounded-full border border-white/70 bg-white/55 py-2.5 pl-5 pr-12 text-sm shadow-inner shadow-navy-900/5 backdrop-blur-xl placeholder:text-muted focus:border-cyan-pop/60 focus:bg-white/90 focus:shadow-[0_0_0_4px_rgb(34_195_238/0.18)] focus:outline-none"
      />
      <button type="submit" aria-label="Buscar" className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-md shadow-brand-700/30 hover:scale-105 hover:shadow-lg">
        <Search className="size-4" />
      </button>
    </form>
  );
}

export async function Header() {
  const [COMPANY, user] = await Promise.all([getCompany(), getCurrentUser()]);
  return (
    <header className="sticky top-0 z-40 border-b border-white/60 bg-white/70 backdrop-blur-2xl backdrop-saturate-200 transition-[box-shadow,background-color] duration-300">
      {/* Franja de confianza */}
      <div className="bg-gradient-to-r from-navy-950 via-navy-700 to-navy-950 bg-[length:200%_100%] text-white animate-gradient">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-6 px-4 py-1.5 text-xs font-medium sm:justify-between">
          <span className="inline-flex items-center gap-1.5"><Truck className="size-3.5 text-brand-300" /> Envíos a todo México desde Villahermosa, Tabasco</span>
          <span className="hidden items-center gap-1.5 sm:inline-flex"><ShieldCheck className="size-3.5 text-brand-300" /> Pago seguro con Mercado Pago</span>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        {/* Menú móvil (sin JS) */}
        <details className="group relative lg:hidden">
          <summary className="list-none rounded-full p-2 text-navy-900 hover:bg-white/70 group-open:rotate-90 group-open:bg-white/80" aria-label="Abrir menú">
            <Menu className="size-6" />
          </summary>
          <nav className="glass-strong absolute left-0 top-12 z-50 w-72 origin-top-left animate-pop rounded-2xl p-2">
            {CATEGORIES.map((c) => (
              <Link key={c.slug} href={`/productos?categoria=${c.slug}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:translate-x-1 hover:bg-white/80 hover:text-navy-800">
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

        <SearchBox id="q" className="mx-2 hidden flex-1 md:block" />

        <nav className="ml-auto flex items-center gap-1">
          {user && user.role !== "CUSTOMER" && (
            <Link href="/admin" className="inline-flex items-center gap-2 rounded-full px-3 py-2 font-medium text-sky-brand hover:bg-white/80 hover:shadow-sm" aria-label="Panel administrativo">
              <LayoutDashboard className="size-6" />
              <span className="hidden lg:inline">Panel</span>
            </Link>
          )}
          <Link href={user ? "/cuenta" : "/ingresar"} className="inline-flex items-center gap-2 rounded-full px-3 py-2 font-medium text-navy-900 hover:bg-white/80 hover:shadow-sm" aria-label={user ? "Mi cuenta" : "Iniciar sesión"}>
            <User className="size-6" />
            <span className="hidden lg:inline">{user ? (user.name?.split(" ")[0] ?? "Mi cuenta") : "Ingresar"}</span>
          </Link>
          <QuoteButton />
          <CartButton />
        </nav>
      </div>

      <div className="px-4 pb-3 md:hidden">
        <SearchBox id="q-movil" />
      </div>

      {/* Categorías escritorio */}
      <nav className="hidden border-t border-white/60 bg-white/30 lg:block" aria-label="Categorías">
        <ul className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 xl:justify-between">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/productos?categoria=${c.slug}`}
                className="nav-underline group flex items-center gap-1.5 px-2 py-2.5 text-sm font-medium text-navy-900 hover:text-navy-600"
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
