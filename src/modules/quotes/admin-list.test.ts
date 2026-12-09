import { describe, expect, it } from "vitest";
import { adminQuoteQueries } from "./admin-list";

describe("adminQuoteQueries", () => {
  const q = adminQuoteQueries(100);

  it("trae TODAS las cotizaciones nuevas, sin límite, para que ninguna se pierda", () => {
    expect(q.newQuotes.where).toEqual({ status: "NEW" });
    expect("take" in q.newQuotes).toBe(false);
  });

  it("limita solo las ya atendidas", () => {
    expect(q.otherQuotes.where).toEqual({ status: { not: "NEW" } });
    expect(q.otherQuotes.take).toBe(100);
  });

  it("ordena ambas de la más reciente a la más antigua", () => {
    expect(q.newQuotes.orderBy).toEqual({ createdAt: "desc" });
    expect(q.otherQuotes.orderBy).toEqual({ createdAt: "desc" });
  });
});
