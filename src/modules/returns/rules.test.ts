import { describe, expect, it } from "vitest";
import { canRequestReturn } from "./rules";

const now = new Date("2026-12-15T12:00:00Z");
const paidAt = new Date("2026-12-01T12:00:00Z");

describe("canRequestReturn", () => {
  it("entregado, dentro del plazo y sin otra solicitud abierta", () => {
    expect(canRequestReturn({ status: "DELIVERED", paidAt, openReturns: 0 }, now)).toEqual({ ok: true });
  });
  it("no se puede antes de enviarse", () => {
    expect(canRequestReturn({ status: "PAID", paidAt, openReturns: 0 }, now).ok).toBe(false);
  });
  it("una solicitud abierta a la vez", () => {
    expect(canRequestReturn({ status: "DELIVERED", paidAt, openReturns: 1 }, now).ok).toBe(false);
  });
  it("fuera de plazo", () => {
    expect(canRequestReturn({ status: "COMPLETED", paidAt: new Date("2026-08-01"), openReturns: 0 }, now).ok).toBe(false);
  });
});
