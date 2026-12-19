import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));

import { toPdfJpeg } from "./book-images";

const fetcherFor = (res: Response | Error) => (async () => {
  if (res instanceof Error) throw res;
  return res;
}) as unknown as typeof fetch;

describe("toPdfJpeg", () => {
  it("fotoQueFalla: una foto que ya no existe devuelve null", async () =>
    expect(await toPdfJpeg("https://x/404.jpg", fetcherFor(new Response("no", { status: 404 })))).toBeNull());

  it("si la descarga lanza error devuelve null", async () =>
    expect(await toPdfJpeg("https://x/a.jpg", fetcherFor(new Error("timeout")))).toBeNull());

  it("si no es una imagen devuelve null", async () =>
    expect(await toPdfJpeg("https://x/a.jpg", fetcherFor(new Response("<html>")))).toBeNull());

  it("reduce a 320 px y convierte a JPEG", async () => {
    const png = await sharp({ create: { width: 1000, height: 500, channels: 3, background: "#1fa34a" } }).png().toBuffer();
    const out = await toPdfJpeg("https://x/a.png", fetcherFor(new Response(new Uint8Array(png))));
    expect(out).not.toBeNull();
    expect([...out!.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    expect((await sharp(out!).metadata()).width).toBe(320);
  });
});
