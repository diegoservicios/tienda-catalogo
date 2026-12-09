/**
 * Consultas del panel de cotizaciones: todas las nuevas (sin límite, para que ninguna
 * se pierda) y solo las más recientes de las ya atendidas.
 */
export function adminQuoteQueries(limit: number) {
  return {
    newQuotes: { where: { status: "NEW" }, orderBy: { createdAt: "desc" as const } },
    otherQuotes: { where: { status: { not: "NEW" } }, orderBy: { createdAt: "desc" as const }, take: limit },
  };
}
