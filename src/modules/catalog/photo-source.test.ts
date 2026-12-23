import { describe, expect, it } from "vitest";
import { isMeliPhoto } from "./photo-source";

describe("isMeliPhoto", () => {
  it("acepta sólo https del servidor de fotos de Mercado Libre", () => {
    expect(isMeliPhoto("https://http2.mlstatic.com/D_1-MLM2_082023-O.jpg")).toBe(true);
    expect(isMeliPhoto("http://http2.mlstatic.com/a.jpg")).toBe(false);
    expect(isMeliPhoto("https://http2.mlstatic.com.otro.com/a.jpg")).toBe(false);
    expect(isMeliPhoto("https://http2.mlstatic.com:8443/a.jpg")).toBe(false);
    expect(isMeliPhoto("https://res.cloudinary.com/x/image/upload/a.jpg")).toBe(false);
    expect(isMeliPhoto("/media/productos/a.jpg")).toBe(false);
  });
});
