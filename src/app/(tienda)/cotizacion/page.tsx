import type { Metadata } from "next";
import { getCompany } from "@/lib/settings";
import { QuoteForm } from "./QuoteForm";

export const metadata: Metadata = { title: "Cotización" };

export default async function CotizacionPage() {
  const company = await getCompany();
  return <QuoteForm hasWhatsapp={!!company.whatsapp} />;
}
