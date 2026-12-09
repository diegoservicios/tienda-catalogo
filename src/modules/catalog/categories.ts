import type { Category, CategoryKey } from "./types";

export const CATEGORIES: Category[] = [
  {
    slug: "refrigeracion",
    name: "Refrigeración",
    short: "Refrigeradores",
    description: "Motores ventilador, resistencias de deshielo, termostatos, filtros y más.",
    aliases: ["refrigeracion", "refrigeracion lg"],
  },
  {
    slug: "lavadoras",
    name: "Lavadoras",
    short: "Lavadoras",
    description: "Refacciones para lavadoras y secadoras.",
    aliases: ["lavadoras"],
  },
  {
    slug: "estufas-hornos",
    name: "Estufas y hornos",
    short: "Estufas",
    description: "Quemadores, parrillas, módulos de encendido y perillas.",
    aliases: ["estufas", "estufas mabe", "estufas parrillas", "hornos"],
  },
  {
    slug: "microondas",
    name: "Microondas",
    short: "Microondas",
    description: "Magnetrones, micas, capacitores, fusibles y motores de plato.",
    aliases: ["horno microondas", "microondas"],
  },
  {
    slug: "minisplit",
    name: "Minisplit y A/C",
    short: "Minisplit",
    description: "Tuercas, válvulas, capacitores y tarjetas para aire acondicionado.",
    aliases: ["minisplit"],
  },
  {
    slug: "ventiladores",
    name: "Ventiladores",
    short: "Ventiladores",
    description: "Refacciones Lasko, Navia, Mytek, Taurus y más.",
    aliases: ["ventilador lasko", "ventilador man", "ventilador mytek", "ventilador navia", "ventilador varios"],
  },
  {
    slug: "cocina",
    name: "Licuadoras y cocina",
    short: "Cocina",
    description: "Nutribullet, Ninja, Oster, Vitamix, cafeteras y ollas Magefesa.",
    aliases: ["nutribullet", "ninja", "oster", "vitamix", "cafeteras", "magefesa"],
  },
  {
    slug: "calefaccion",
    name: "Calefacción y boilers",
    short: "Boilers",
    description: "Módulos de ignición, actuadores y válvulas para calentadores.",
    aliases: ["calefaccion"],
  },
  {
    slug: "electronica",
    name: "Electrónica",
    short: "Electrónica",
    description: "Módulos IGBT/IPM, circuitos inverter y componentes.",
    aliases: ["chips"],
  },
  {
    slug: "insumos",
    name: "Insumos y herramientas",
    short: "Insumos",
    description: "Pegamentos, consumibles y herramientas para el técnico.",
    aliases: ["pegamento uv"],
  },
];

export function getCategory(slug: string): Category | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

/** Convierte un "sector" de SmartSelling/ML en una categoría de la tienda */
export function categoryFromSector(sector: string): CategoryKey | undefined {
  const s = sector
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
  return CATEGORIES.find((c) => c.aliases.includes(s))?.slug;
}
