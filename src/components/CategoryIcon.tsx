import {
  AirVent,
  Cpu,
  CookingPot,
  Fan,
  Flame,
  Heater,
  Microwave,
  Refrigerator,
  WashingMachine,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { CategoryKey } from "@/modules/catalog/types";

const ICONS: Record<CategoryKey, LucideIcon> = {
  refrigeracion: Refrigerator,
  lavadoras: WashingMachine,
  "estufas-hornos": Flame,
  microondas: Microwave,
  minisplit: AirVent,
  ventiladores: Fan,
  cocina: CookingPot,
  calefaccion: Heater,
  electronica: Cpu,
  insumos: Wrench,
};

export function CategoryIcon({ category, className }: { category: CategoryKey; className?: string }) {
  const Icon = ICONS[category] ?? Wrench;
  return <Icon className={className} aria-hidden strokeWidth={1.5} />;
}
