import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="font-display text-7xl font-extrabold text-brand-500">404</p>
      <h1 className="mt-2 text-2xl font-bold">No encontramos esta página</h1>
      <p className="mt-2 text-muted">Busca tu refacción por número de parte o modelo.</p>
      <Link href="/productos" className="mt-6 inline-block rounded-lg bg-brand-500 px-6 py-3 font-semibold text-white hover:bg-brand-600">Ver productos</Link>
    </div>
  );
}
