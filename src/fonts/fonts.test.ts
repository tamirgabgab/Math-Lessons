import { describe, expect, it } from "vitest";
import { latexToSvg, svgToDataURL } from "../math/latexToSvg";
import { withFonts } from "./fonts";

describe("fonts inside pictures", () => {
  const p = (html: string, family = "ML Paper") => `<svg width="10" height="10"><foreignObject><div style="font-family:${family}, serif">${html}</div></foreignObject></svg>`;
  it("a picture carries only the fonts that it uses", () => {
    const plain = withFonts(p("שלום"));
    expect(plain.match(/@font-face/g)).toHaveLength(2);
    expect(plain).toMatch(/^<svg width="10" height="10"><style>@font-face.*src:url\(data:font\/woff2;base64,/);
    expect(plain).not.toContain("ML David");
    expect(withFonts(p("<b>שלום</b>")).match(/@font-face/g)).toHaveLength(4);
    expect(withFonts(p("שלום", "Segoe UI"))).toBe(p("שלום", "Segoe UI"));
  });
  it("an equation gets a font only when it has Hebrew in it", () => {
    const size = (latex: string) => svgToDataURL(latexToSvg(latex, { fontSize: 20, color: "#000" }).svg).length;
    expect(size("x^2")).toBeLessThan(5000);
    expect(size(String.raw`x^2\text{ שלום}`)).toBeGreaterThan(10000);
  });
});
