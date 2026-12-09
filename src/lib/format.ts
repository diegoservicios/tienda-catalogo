const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export const formatMXN = (n: number) => mxn.format(n);

/** Los precios se publican con IVA incluido; devuelve el IVA contenido */
export const ivaIncluido = (total: number, rate = 0.16) =>
  Math.round((total - total / (1 + rate)) * 100) / 100;
