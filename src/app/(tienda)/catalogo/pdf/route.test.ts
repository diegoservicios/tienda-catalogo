import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ pdf: null as null | { data: Uint8Array; createdAt: Date }, regenerated: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { catalogPdf: { findFirst: async () => state.pdf } } }));
vi.mock("@/modules/catalog/book-pdf", () => ({
  catalogPdfFilename: () => "catalogo.pdf",
  regenerateCatalogPdf: async () => {
    state.regenerated++;
  },
}));

import { GET } from "./route";

beforeEach(() => {
  state.pdf = null;
  state.regenerated = 0;
});

describe("GET /catalogo/pdf", () => {
  it("si aún no hay PDF responde 503 y no lo arma desde una visita", async () => {
    const res = await GET();
    expect(res.status).toBe(503);
    expect(state.regenerated).toBe(0);
  });

  it("entrega un PDF grande completo y en partes (sin Content-Length, para no chocar con el límite de 4.5 MB)", async () => {
    const data = new Uint8Array(6 * 1024 * 1024).map((_, i) => i % 251);
    state.pdf = { data, createdAt: new Date("2026-12-19") };
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-length")).toBeNull();
    const reader = res.body!.getReader();
    let chunks = 0;
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks++;
      total += value.length;
    }
    expect(total).toBe(data.length);
    expect(chunks).toBeGreaterThan(1);
  });

  it("la CDN lo guarda una hora", async () => {
    state.pdf = { data: new Uint8Array([1]), createdAt: new Date() };
    expect((await GET()).headers.get("cache-control")).toContain("s-maxage=3600");
  });
});
