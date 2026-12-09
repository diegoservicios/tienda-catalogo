/**
 * "Busca por tu aparato": parámetros del buscador guiado (tipo, marca, modelo, número de parte, año)
 * y el mensaje de WhatsApp para cuando no se encuentra la pieza.
 */
type Params = Record<string, string | string[] | undefined>;

export interface DeviceSearch {
  category?: string;
  brand?: string;
  model?: string;
  part?: string;
  year?: string;
}

const MAX_LEN = 60;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const clean = (v: string | string[] | undefined) => {
  const s = one(v)?.trim().replace(/\s+/g, " ").slice(0, MAX_LEN);
  return s ? s : undefined;
};

function validYear(v: string | undefined): string | undefined {
  if (!v || !/^\d{4}$/.test(v)) return undefined;
  const y = Number(v);
  return y >= 1970 && y <= new Date().getFullYear() + 1 ? v : undefined;
}

export function parseFinder(sp: Params): { q?: string; category?: string; device?: DeviceSearch } {
  const q = clean(sp.q);
  const category = clean(sp.categoria);
  if (q) return { q, category };

  const device: DeviceSearch = {
    category,
    brand: clean(sp.aparato),
    model: clean(sp.modelo),
    part: clean(sp.parte),
    year: validYear(clean(sp.anio)),
  };
  const codes = [device.part, device.model].filter(Boolean).join(" ");
  const isDevice = Object.values(device).some(Boolean);
  if (!isDevice) return { category };
  // Con modelo o número de parte se busca en todo el catálogo: la pieza puede estar en otra categoría
  return { q: codes || undefined, category: codes ? undefined : category, device };
}

export function searchHelpMessage(d: {
  applianceName?: string;
  brand?: string;
  model?: string;
  part?: string;
  year?: string;
  query?: string;
  piece?: string;
  name?: string;
}): string {
  const appliance = [d.applianceName, d.brand].filter(Boolean).join(" ");
  return [
    "Hola, busco una refacción y no la encontré en la tienda.",
    appliance && `Aparato: ${appliance}`,
    d.model && `Modelo: ${d.model}`,
    d.year && `Año: ${d.year}`,
    d.part && `Número de parte: ${d.part}`,
    d.query && `Busqué: ${d.query}`,
    d.piece && `Pieza que busco: ${d.piece}`,
    d.name && `Nombre: ${d.name}`,
    "Te mando foto de la etiqueta del aparato o de la pieza.",
  ]
    .filter(Boolean)
    .join("\n");
}
