import type { Metadata } from "next";

export const metadata: Metadata = { title: "Carrito", robots: { index: false } };

export default function CarritoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
