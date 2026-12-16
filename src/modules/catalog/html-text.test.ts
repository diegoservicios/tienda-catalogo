import { describe, expect, it } from "vitest";
import { decodeEntities, htmlToText } from "./html-text";

describe("decodeEntities", () => {
  it("convierte acentos con nombre y con número", () => {
    expect(decodeEntities("ultrarr&aacute;pido, joyer&iacute;a, &iexcl;apto! a&ntilde;o &#233; &#xE9;")).toBe("ultrarrápido, joyería, ¡apto! año é é");
  });
  it("deja intacto lo que no es una entidad", () => {
    expect(decodeEntities("Tom & Jerry &foo; 5 &lt 6")).toBe("Tom & Jerry &foo; 5 &lt 6");
  });
});

describe("htmlToText", () => {
  it("quita etiquetas, convierte acentos y separa oraciones pegadas", () => {
    expect(htmlToText("<p>Pegamento r&aacute;pido.No es necesario mezclar</p><script>x()</script>")).toBe("Pegamento rápido. No es necesario mezclar");
  });
});
