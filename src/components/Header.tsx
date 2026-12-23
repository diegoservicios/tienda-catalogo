import Link from "next/link";
import Image from "next/image";
import { LayoutDashboard, Menu, Search, Truck, User, ShieldCheck } from "lucide-react";
import { CATEGORIES } from "@/modules/catalog/categories";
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
        placeholder="Busca pieza, no. de parte o modelo"
        className="w-full rounded-full border border-line bg-white py-2.5 pl-5 pr-12 text-base placeholder:text-muted focus:border-brand-400 focus:shadow-[0_0_0_4px_rgb(31_163_74/0.15)] focus:outline-none md:text-sm"
      />
      <button type="submit" aria-label="Buscar" className="absolute inset-y-1 right-1 grid w-11 place-items-center rounded-full bg-brand-500 text-white hover:bg-brand-600">
        <Search className="size-4" />
      </button>
    </form>
  );
}

export async function Header() {
  const [COMPANY, user] = await Promise.all([getCompany(), getCurrentUser()]);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md transition-[background-color] duration-300">
      {/* Franja de confianza */}
      <div className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-6 px-4 py-2 text-xs tracking-wide text-white/80 sm:justify-between">
          <span className="inline-flex items-center gap-1.5"><Truck aria-hidden className="size-3.5 text-brand-300" /> Envíos a todo México desde Villahermosa, Tabasco</span>
          <span className="hidden items-center gap-1.5 sm:inline-flex"><ShieldCheck aria-hidden className="size-3.5 text-brand-300" /> Pago seguro con Mercado Pago</span>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center gap-1.5 px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
        {/* Menú móvil (sin JS) */}
        <details className="group relative lg:hidden">
          <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-full text-navy-900 hover:bg-surface group-open:bg-surface [&::-webkit-details-marker]:hidden" aria-label="Abrir menú">
            <Menu aria-hidden className="size-6" strokeWidth={1.5} />
          </summary>
          <nav className="absolute left-0 top-12 z-50 max-h-[75dvh] w-[min(18rem,calc(100vw-1.5rem))] origin-top-left animate-pop overflow-y-auto rounded-2xl bg-white p-2 shadow-lg ring-1 ring-line">
            {CATEGORIES.map((c) => (
              <Link key={c.slug} href={`/productos?categoria=${c.slug}`} className="flex min-h-11 items-center rounded-lg px-3 py-2.5 hover:bg-brand-50 hover:text-brand-700">
                {c.name}
              </Link>
            ))}
            <Link href="/catalogo" className="mt-1 flex min-h-11 items-center border-t border-line px-3 py-2.5 font-medium text-navy-900">Catálogo de refacciones</Link>
            <Link href="/contacto" className="mt-1 flex min-h-11 items-center border-t border-line px-3 py-2.5 font-medium text-navy-900">Contacto</Link>
          </nav>
        </details>

        <Link href="/" className="shrink-0" aria-label={`${COMPANY.name}, inicio`}>
          <Image src="/logo.jpg" alt={COMPANY.name} width={1080} height={460} priority className="h-10 w-auto rounded-md sm:h-14" />
        </Link>

        <SearchBox id="q" className="mx-2 hidden flex-1 md:block" />

        <nav className="ml-auto flex items-center gap-1">
          {user && user.role !== "CUSTOMER" && (
            <Link href="/admin" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 font-medium text-navy-900 hover:bg-surface sm:px-3" aria-label="Panel administrativo">
              <LayoutDashboard className="size-6" />
              <span className="hidden lg:inline">Panel</span>
            </Link>
          )}
          <Link href={user ? "/cuenta" : "/ingresar"} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 text-sm text-navy-900 hover:bg-surface sm:px-3" aria-label={user ? "Mi cuenta" : "Iniciar sesión"}>
            <User aria-hidden className="size-5" strokeWidth={1.5} />
            <span className="hidden lg:inline">{user ? (user.name?.split(" ")[0] ?? "Mi cuenta") : "Ingresar"}</span>
          </Link>
          <QuoteButton />
          <CartButton />
        </nav>
      </div>

      <div className="px-3 pb-2.5 md:hidden">
        <SearchBox id="q-movil" />
      </div>

      {/* Categorías escritorio */}
      <nav className="hidden border-t border-line/70 lg:block" aria-label="Categorías">
        <ul className="no-scrollbar mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 xl:justify-between">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/productos?categoria=${c.slug}`}
                className="nav-underline flex items-center whitespace-nowrap py-3 text-[0.8125rem] text-navy-900/80 hover:text-brand-700"
              >
                {c.short}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/catalogo" className="nav-underline flex items-center whitespace-nowrap py-3 text-[0.8125rem] font-semibold text-sky-brand hover:text-brand-700">
              Catálogo
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
