import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Cada página del panel debe comprobar el permiso ella misma: el layout no basta (se renderizan en paralelo). */
function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return pages(p);
    return n === "page.tsx" ? [p] : [];
  });
}

describe("panel protegido", () => {
  const files = pages(path.join(process.cwd(), "src/app/admin"));
  it("hay páginas que revisar", () => expect(files.length).toBeGreaterThan(10));
  it.each(files)("%s llama a requireStaff o requireAdmin", (f) => {
    expect(readFileSync(f, "utf8")).toMatch(/await require(Staff|Admin)\(/);
  });
});
