import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Catálogo de refacciones";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Vista previa al compartir el enlace (WhatsApp, Facebook): logo sobre azul marino */
export default async function Image() {
  const logo = `data:image/jpeg;base64,${(await readFile(join(process.cwd(), "public/logo.jpg"))).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0e2241", color: "white" }}>
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 16, display: "flex", background: "linear-gradient(90deg,#1fa34a,#29a3e6,#1fa34a)" }} />
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={logo} width={540} height={251} style={{ borderRadius: 24, background: "white", padding: 16 }} />
        <div style={{ marginTop: 48, fontSize: 72, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" }}>Catálogo de refacciones</div>
        <div style={{ marginTop: 12, fontSize: 32, color: "#b4c8e6" }}>Por aparato y por marca · Pregunta por WhatsApp</div>
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 16, display: "flex", background: "linear-gradient(90deg,#e1251b,#1fa34a,#29a3e6)" }} />
      </div>
    ),
    size,
  );
}
