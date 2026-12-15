/**
 * Elige empaques para un pedido. Sin dependencias del servidor para poder probarlo.
 * Regla: el empaque más chico donde quepan la pieza más grande, el volumen total con holgura
 * y el peso (piezas + empaque vacío). Si nada cabe se reparte en varios empaques grandes;
 * una pieza que no cabe en ningún empaque va sola en un paquete "A la medida".
 */

export interface BoxType {
  id: string;
  name: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  emptyWeightG: number;
  maxWeightG: number;
}

export const DEFAULT_BOXES: BoxType[] = [
  { id: "sobre", name: "Sobre burbuja", lengthCm: 25, widthCm: 18, heightCm: 3, emptyWeightG: 20, maxWeightG: 1000 },
  { id: "chica", name: "Caja chica", lengthCm: 20, widthCm: 15, heightCm: 10, emptyWeightG: 120, maxWeightG: 3000 },
  { id: "mediana", name: "Caja mediana", lengthCm: 30, widthCm: 25, heightCm: 15, emptyWeightG: 250, maxWeightG: 8000 },
  { id: "grande", name: "Caja grande", lengthCm: 40, widthCm: 30, heightCm: 25, emptyWeightG: 450, maxWeightG: 20000 },
];

export interface PackItem {
  title: string;
  qty: number;
  weightG: number;
  dims: [number, number, number] | null; // cm, en cualquier orden
}

export interface PlannedParcel {
  box: string;
  length: number;
  width: number;
  height: number;
  weightKg: number;
}

interface Unit { dims: number[] | null; vol: number; w: number }

/** cm³ por gramo cuando la pieza no tiene medidas (piezas metálicas y electrónicas pequeñas) */
const CM3_PER_G = 1.5;
const CUSTOM_PADDING_CM = 4;
const CUSTOM_EMPTY_G = 300;

const sortDesc = (d: number[]) => [...d].sort((a, b) => b - a);
const boxDims = (b: BoxType) => sortDesc([b.lengthCm, b.widthCm, b.heightCm]);
const boxVol = (b: BoxType) => b.lengthCm * b.widthCm * b.heightCm;

function fits(b: BoxType, units: Unit[], fill: number) {
  const bd = boxDims(b);
  let vol = 0;
  let w = b.emptyWeightG;
  for (const u of units) {
    if (u.dims && u.dims.some((d, i) => d > bd[i])) return false;
    vol += u.vol;
    w += u.w;
  }
  return vol * fill <= boxVol(b) && w <= b.maxWeightG;
}

const kg = (g: number) => Math.max(1, Math.ceil(g / 100) / 10);

function toParcel(b: BoxType, units: Unit[]): PlannedParcel {
  const [l, w, h] = boxDims(b);
  return { box: b.name, length: Math.ceil(l), width: Math.ceil(w), height: Math.ceil(h), weightKg: kg(b.emptyWeightG + units.reduce((n, u) => n + u.w, 0)) };
}

export function planParcels(items: PackItem[], boxes: BoxType[], fill = 1.25): PlannedParcel[] {
  const sorted = [...boxes].filter((b) => b.lengthCm > 0 && b.widthCm > 0 && b.heightCm > 0 && b.maxWeightG > 0).sort((a, b) => boxVol(a) - boxVol(b));
  if (!sorted.length) throw new Error("No hay empaques configurados en Configuración → Paquetería.");

  const units: Unit[] = [];
  for (const it of items) {
    const dims = it.dims && it.dims.every((d) => d > 0) ? sortDesc(it.dims) : null;
    const vol = dims ? dims[0] * dims[1] * dims[2] : it.weightG * CM3_PER_G;
    for (let i = 0; i < it.qty; i++) units.push({ dims, vol, w: it.weightG });
  }
  units.sort((a, b) => b.vol - a.vol);

  const smallest = (group: Unit[]) => sorted.find((b) => fits(b, group, fill));

  const all = smallest(units);
  if (all) return [toParcel(all, units)];

  // Repartir: primero lo que no cabe en ningún empaque, luego llenado "primero que quepa" en el empaque más grande
  const largest = sorted[sorted.length - 1];
  const out: PlannedParcel[] = [];
  const groups: Unit[][] = [];
  for (const u of units) {
    if (!fits(largest, [u], fill)) {
      const d = (u.dims ?? [Math.cbrt(u.vol), Math.cbrt(u.vol), Math.cbrt(u.vol)]).map((x) => Math.ceil(x + CUSTOM_PADDING_CM));
      out.push({ box: "A la medida", length: d[0], width: d[1], height: d[2], weightKg: kg(u.w + CUSTOM_EMPTY_G) });
      continue;
    }
    const g = groups.find((grp) => fits(largest, [...grp, u], fill));
    if (g) g.push(u);
    else groups.push([u]);
  }
  for (const g of groups) out.push(toParcel(smallest(g) ?? largest, g));
  return out;
}
