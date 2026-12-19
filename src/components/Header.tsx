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
        placeholder="Busca pieza, no. de parte o modelo"
        className="w-full rounded-full border border-line bg-surface py-2.5 pl-5 pr-12 text-base shadow-inner shadow-navy-900/5 placeholder:text-muted focus:border-brand-400 focus:bg-white focus:shadow-[0_0_0_4px_rgb(31_163_74/0.15)] focus:outline-none md:text-sm"
      />
      <button type="submit" aria-label="Buscar" className="absolute inset-y-1 right-1 grid w-11 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-md shadow-brand-700/30 hover:scale-105 hover:shadow-lg">
        <Search className="size-4" />
      </button>
    </form>
  );
}

export async function Header() {
  const [COMPANY, user] = await Promise.all([getCompany(), getCurrentUser()]);
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/85 backdrop-blur-xl transition-[box-shadow,background-color] duration-300">
      {/* Franja de confianza */}
      <div className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-6 px-4 py-1.5 text-xs font-medium sm:justify-between">
          <span className="inline-flex items-center gap-1.5"><Truck className="size-3.5 text-brand-300" /> Envíos a todo México desde Villahermosa, Tabasco</span>
          <span className="hidden items-center gap-1.5 sm:inline-flex"><ShieldCheck className="size-3.5 text-brand-300" /> Pago seguro con Mercado Pago</span>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center gap-1.5 px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
        {/* Menú móvil (sin JS) */}
        <details className="group relative lg:hidden">
          <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-full text-navy-900 hover:bg-surface group-open:bg-surface [&::-webkit-details-marker]:hidden" aria-label="Abrir menú">
            <Menu className="size-6" />
          </summary>
          <nav className="absolute left-0 top-12 z-50 max-h-[75dvh] w-[min(18rem,calc(100vw-1.5rem))] origin-top-left animate-pop overflow-y-auto rounded-2xl bg-white p-2 shadow-2xl shadow-navy-900/20 ring-1 ring-line">
            {CATEGORIES.map((c) => (
              <Link key={c.slug} href={`/productos?categoria=${c.slug}`} className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-brand-50 hover:text-brand-700">
                <CategoryIcon category={c.slug} className="size-5 text-brand-600" />
                {c.name}
              </Link>
            ))}
            <Link href="/catalogo" className="mt-1 flex min-h-11 items-center border-t border-line px-3 py-2.5 font-medium text-navy-900">Catálogo de refacciones</Link>
            <Link href="/contacto" className="mt-1 flex min-h-11 items-center border-t border-line px-3 py-2.5 font-medium text-sky-brand">Contacto</Link>
          </nav>
        </details>

        <Link href="/" className="shrink-0" aria-label={`${COMPANY.name}, inicio`}>
          <Image src="/logo.jpg" alt={COMPANY.name} width={1080} height={460} priority className="h-10 w-auto rounded-md sm:h-14" />
        </Link>

        <SearchBox id="q" className="mx-2 hidden flex-1 md:block" />

        <nav className="ml-auto flex items-center gap-1">
          {user && user.role !== "CUSTOMER" && (
            <Link href="/admin" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 font-medium text-sky-brand hover:bg-surface sm:px-3" aria-label="Panel administrativo">
              <LayoutDashboard className="size-6" />
              <span className="hidden lg:inline">Panel</span>
            </Link>
          )}
          <Link href={user ? "/cuenta" : "/ingresar"} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 font-medium text-navy-900 hover:bg-surface sm:px-3" aria-label={user ? "Mi cuenta" : "Iniciar sesión"}>
            <User className="size-6" />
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
        <ul className="no-scrollbar mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 xl:justify-between">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/productos?categoria=${c.slug}`}
                className="nav-underline group flex items-center gap-1.5 whitespace-nowrap px-2 py-2.5 text-sm font-medium text-navy-900 hover:text-brand-700"
              >
                <CategoryIcon category={c.slug} className="size-4 text-brand-600 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110" />
                {c.short}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/catalogo" className="nav-underline flex items-center whitespace-nowrap px-2 py-2.5 text-sm font-semibold text-sky-brand hover:text-brand-700">
              Catálogo
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
