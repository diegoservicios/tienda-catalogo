import { describe, expect, it } from "vitest";
import { breakdown, publicName, reviewInput, videoPublicId } from "./rules";

describe("videoPublicId", () => {
  const ok = "https://res.cloudinary.com/demo/video/upload/v1734300000/resenas/abc123.mp4";
  it("acepta videos de nuestra cuenta y carpeta", () => {
    expect(videoPublicId(ok, "demo")).toBe("resenas/abc123");
  });
  it("rechaza otra cuenta, otro dominio, otra carpeta o imágenes", () => {
    expect(videoPublicId(ok.replace("/demo/", "/otro/"), "demo")).toBeNull();
    expect(videoPublicId(ok.replace("res.cloudinary.com", "evil.com"), "demo")).toBeNull();
    expect(videoPublicId(ok.replace("/resenas/", "/productos/"), "demo")).toBeNull();
    expect(videoPublicId(ok.replace("/video/", "/image/"), "demo")).toBeNull();
    expect(videoPublicId("http://res.cloudinary.com/demo/video/upload/v1/resenas/a.mp4", "demo")).toBeNull();
    expect(videoPublicId("https://res.cloudinary.com/demo/video/upload/v1/resenas/../x.mp4", "demo")).toBeNull();
  });
});

describe("reviewInput", () => {
  it("exige 1 a 5 estrellas y recorta el texto", () => {
    expect(reviewInput.safeParse({ orderItemId: "x", rating: "5", body: "  Muy buena  " }).data).toMatchObject({ rating: 5, body: "Muy buena" });
    expect(reviewInput.safeParse({ orderItemId: "x", rating: "0" }).success).toBe(false);
    expect(reviewInput.safeParse({ orderItemId: "x", rating: "6" }).success).toBe(false);
    expect(reviewInput.safeParse({ orderItemId: "x", rating: "4", body: "a".repeat(2001) }).success).toBe(false);
  });
});

describe("breakdown", () => {
  it("cuenta por estrella y promedia", () => {
    expect(breakdown([5, 5, 4, 1])).toEqual({ count: 4, avg: 3.75, byStar: { 1: 1, 2: 0, 3: 0, 4: 1, 5: 2 } });
    expect(breakdown([])).toEqual({ count: 0, avg: null, byStar: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
  });
});

describe("publicName", () => {
  it("muestra nombre y la inicial del apellido", () => {
    expect(publicName("Juan Pérez López", "juan@x.com")).toBe("Juan P.");
    expect(publicName(null, "maria.g@x.com")).toBe("maria.g");
    expect(publicName("  ", "a@b.c")).toBe("a");
  });
});
