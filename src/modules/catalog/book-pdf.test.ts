import { describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ deleteWhere: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/settings", () => ({ getCompany: async () => ({ name: "Servicios Especializados", whatsapp: null }) }));
vi.mock("./book-data", () => ({ loadBookItems: async () => [] }));
vi.mock("@/lib/db", () => ({
  db: {
    catalogPdf: {
      create: async () => ({ id: "nuevo", createdAt: new Date("2026-12-19T10:00:00Z") }),
      deleteMany: async (args: { where: unknown }) => {
        calls.deleteWhere = args.where;
      },
    },
  },
}));

import { regenerateCatalogPdf } from "./book-pdf";

describe("regenerateCatalogPdf", () => {
  it("solo borra versiones más viejas que la recién guardada (dos regeneraciones a la vez no se borran entre sí)", async () => {
    await regenerateCatalogPdf();
    expect(calls.deleteWhere).toEqual({ createdAt: { lt: new Date("2026-12-19T10:00:00Z") } });
  });
});
