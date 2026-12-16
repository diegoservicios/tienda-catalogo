import { describe, expect, it } from "vitest";
import { cleanImageUrls } from "./image-urls";

describe("cleanImageUrls", () => {
  it("pasa a https, quita repetidas y descarta lo que no es web", () => {
    expect(
      cleanImageUrls([" //ae01.alicdn.com/kf/a.jpg", "http://ae01.alicdn.com/kf/b.jpg", "https://ae01.alicdn.com/kf/a.jpg", "data:image/png;base64,xx", ""], 8),
    ).toEqual(["https://ae01.alicdn.com/kf/a.jpg", "https://ae01.alicdn.com/kf/b.jpg"]);
  });

  it("respeta el máximo", () => {
    expect(cleanImageUrls(["https://x/1.jpg", "https://x/2.jpg", "https://x/3.jpg"], 2)).toHaveLength(2);
  });
});
