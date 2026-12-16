import { getSalesSettings, getShipping } from "@/lib/settings";
import { CartView } from "./CartView";

export default async function CarritoPage() {
  const [shipping, sales] = await Promise.all([getShipping(), getSalesSettings()]);
  return <CartView freeOver={shipping.freeOver} msi={{ msiMonths: sales.msiMonths, msiMinAmount: sales.msiMinAmount }} />;
}
