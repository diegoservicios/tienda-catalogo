import type { Product } from "./types";

/**
 * MUESTRA PROVISIONAL PARA LA ETAPA 3 (diseño).
 * 20 artículos reales copiados de tu inventario en SmartSelling el 9-dic-2026
 * (SKU, título, precio y existencias tal como aparecían ese día).
 * No hay fotos todavía: se importarán de Mercado Libre en la Etapa 7,
 * y entonces este archivo se elimina y el catálogo sale de la base de datos.
 * Las descripciones y los modelos compatibles quedan vacíos a propósito: no se inventan.
 */
export const SEED_PRODUCTS: Omit<Product, "variants" | "id" | "ratingCount" | "ratingAvg">[] = [
  { slug: "relay-302wp-1ah-c-m02-12v-17a-hmic63", sku: "HMIC63", title: "Relay 302WP-1AH-C-M02 12V 17A", category: "microondas", partNumbers: ["302WP-1AH-C-M02"], compatibleModels: [], price: 1490, stock: 1, origin: "MERCADOLIBRE", images: [], featured: true },
  { slug: "modulo-ignicion-calentador-calorex-estu326", sku: "ESTU326", title: "Módulo de ignición para calentador Calorex", brand: "Calorex", category: "calefaccion", partNumbers: [], compatibleModels: [], price: 450, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "capacitor-doble-5-5-uf-cbb61-vent86", sku: "VENT86", title: "Capacitor doble 5 + 5 µF CBB61", category: "ventiladores", partNumbers: ["CBB61"], compatibleModels: [], price: 95, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "capacitor-microondas-0-8-mfd-2100v-ch85", sku: "HMIC24+HMIC39", title: "Capacitor para microondas 0.8 µF 2100 V universal CH85", category: "microondas", partNumbers: ["CH85"], compatibleModels: [], price: 210, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "actuador-valvula-boiler-diafragma-40mm-cale54", sku: "CALE54", title: "Actuador de válvula para boiler, diafragma, vástago 40 mm", category: "calefaccion", partNumbers: [], compatibleModels: [], price: 249, stock: 1, origin: "MERCADOLIBRE", images: [], featured: true },
  { slug: "quemador-doble-anillo-mabe-ovni-222d6383p001", sku: "ESTU490", title: "Quemador doble anillo Mabe Ovni 222D6383P001", brand: "Mabe", category: "estufas-hornos", partNumbers: ["222D6383P001"], compatibleModels: [], price: 599, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "modulo-igbt-ipm-sanken-scm1110mf", sku: "IPM005", title: "Módulo IGBT IPM Sanken SCM1110MF", brand: "Sanken", category: "electronica", partNumbers: ["SCM1110MF", "SCM1110"], compatibleModels: [], price: 499, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "quemador-mabe-jumbo-ovni-222d6297", sku: "ESTU455", title: "Quemador Mabe Jumbo Ovni 222D6297", brand: "Mabe", category: "estufas-hornos", partNumbers: ["222D6297"], compatibleModels: [], price: 298, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "empaque-junta-silicon-olla-magefesa-practika-omf08", sku: "OMF08", title: "Empaque de silicón para olla Magefesa Practika, original", brand: "Magefesa", category: "cocina", partNumbers: [], compatibleModels: [], price: 499, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "motor-plato-giratorio-microondas-21v-ssm-16hr", sku: "HMIC22", title: "Motor de plato giratorio para microondas 21 V SSM-16HR", category: "microondas", partNumbers: ["SSM-16HR"], compatibleModels: [], price: 220, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "kit-5-fusibles-microondas-alto-voltaje-5kv-0-8a", sku: "HMIC39 (5 kit)", title: "Kit 5 fusibles para microondas, alto voltaje 5 kV 0.8 A", category: "microondas", partNumbers: [], compatibleModels: [], price: 99, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "motor-ventilador-refrigerador-lg-inverter-eau63103301", sku: "EUA63103301 / 001201", title: "Motor ventilador para refrigerador LG Inverter EAU63103301", brand: "LG", category: "refrigeracion", partNumbers: ["EAU63103301"], compatibleModels: [], price: 2200, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "resistencia-deshielo-cristal-13-daewoo-samsung-rdw07", sku: "RDW07", title: "Resistencia de deshielo de cristal 13\" Daewoo / Samsung", brand: "Daewoo", category: "refrigeracion", partNumbers: [], compatibleModels: [], price: 369, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "tuerca-macho-1-4-valvula-minisplit-mini015", sku: "MINI015", title: "Tuerca macho 1/4\" para tubería de válvula de minisplit", category: "minisplit", partNumbers: [], compatibleModels: [], price: 199, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "antena-magnetron-2-micas-microondas", sku: "HMIC41 (2 piezas)", title: "Antena de magnetrón con 2 micas para microondas", category: "microondas", partNumbers: [], compatibleModels: [], price: 149, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "carbones-nutribullet-600w-nutri25", sku: "NUTRI25", title: "Carbones para Nutribullet 600 W", brand: "Nutribullet", category: "cocina", partNumbers: [], compatibleModels: [], price: 97, stock: 9, origin: "MERCADOLIBRE", images: [], featured: true },
  { slug: "cuello-soporte-ventilador-navia-pared-vpn-m018", sku: "Vena-0100", title: "Cuello soporte para ventilador de pared Navia VPN-M018", brand: "Navia", category: "ventiladores", partNumbers: ["VPN-M018"], compatibleModels: [], price: 250, stock: 17, origin: "MERCADOLIBRE", images: [], featured: true },
  { slug: "2-bujes-8mm-ventilador-taurus-vent98", sku: "VENT98 (2 kit)", title: "2 bujes 8 mm para ventilador Taurus y otras marcas", brand: "Taurus", category: "ventiladores", partNumbers: [], compatibleModels: [], price: 125, stock: 0, origin: "MERCADOLIBRE", images: [] },
  { slug: "2-placas-mica-sidelite-magnetron-microondas", sku: "HMIC41ML", title: "2 placas de mica Sidelite para magnetrón de microondas", category: "microondas", partNumbers: [], compatibleModels: [], price: 120, stock: 56, origin: "MERCADOLIBRE", images: [], featured: true },
  { slug: "circuito-integrado-inverter-sanken-sim6822m", sku: "IPM003", title: "Circuito integrado inverter Sanken SIM6822M original", brand: "Sanken", category: "electronica", partNumbers: ["SIM6822M"], compatibleModels: [], price: 299, stock: 0, origin: "MERCADOLIBRE", images: [] },
];
