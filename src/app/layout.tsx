import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/cart/CartProvider";
import { QuoteProvider } from "@/components/quote/QuoteProvider";
import { DEFAULT_COMPANY } from "@/lib/settings-defaults";
import { siteUrl } from "@/lib/site";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const barlow = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-barlow",
  display: "swap",
});

// La tienda lee precios, inventario y ajustes de la base de datos en cada visita:
// sin esto "next build" intentaría consultar la BD al compilar (falla en Vercel).
export const dynamic = "force-dynamic";

const NAME = DEFAULT_COMPANY.name;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  openGraph: { type: "website", locale: "es_MX", siteName: NAME, images: ["/logo.jpg"] },
  title: { default: `${NAME} | Refacciones para electrodomésticos`, template: `%s | ${NAME}` },
  description: `Refacciones para ${DEFAULT_COMPANY.tagline.toLowerCase()}. Busca por número de parte o modelo y recibe en todo México.`,
};

export const viewport: Viewport = { themeColor: "#0e2241" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" data-scroll-behavior="smooth" className={`${inter.variable} ${barlow.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <CartProvider>
          <QuoteProvider>{children}</QuoteProvider>
        </CartProvider>
      </body>
    </html>
  );
}
