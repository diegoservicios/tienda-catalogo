import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SupportChat } from "@/components/support/SupportChat";
import { MotionEffects } from "@/components/MotionEffects";
import { Analytics } from "@/components/Analytics";
import { getCompany, getPolicy, getShipping } from "@/lib/settings";
import { skydropxReady } from "@/modules/shipping/quote";
import type { SupportInfo } from "@/modules/support/bot";

export default async function TiendaLayout({ children }: { children: React.ReactNode }) {
  const [company, shipping, live, envios, devoluciones, garantias] = await Promise.all([
    getCompany(),
    getShipping(),
    skydropxReady().catch(() => false),
    getPolicy("politica-de-envios"),
    getPolicy("politica-de-devoluciones"),
    getPolicy("garantias"),
  ]);
  const info: SupportInfo = {
    hours: company.hours,
    address: company.address,
    shipping: {
      live,
      flatRate: shipping.flatRate,
      freeOver: shipping.freeOver,
      etaText: shipping.etaText,
      pickupEnabled: shipping.pickupEnabled,
      pickupInstructions: shipping.pickupInstructions,
    },
    policies: { envios: !!envios?.trim(), devoluciones: !!devoluciones?.trim(), garantias: !!garantias?.trim() },
  };
  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <SupportChat info={info} whatsapp={company.whatsapp} />
      <MotionEffects />
      <Analytics />
    </>
  );
}
