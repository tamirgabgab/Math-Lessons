import { describe, expect, it } from "vitest";
import { functionIn, smallGraph } from "./small";

const r = String.raw;
describe("a small graph", () => {
  it("only for a function", () => {
    expect(["f(x)=x^2-4", "y=2x+3", "x^2-5x+6", r`\frac{1}{x}`, "g(t)=t^2", "y=3", r`\sin x`].map((x) => functionIn(x) !== null)).toEqual(Array(7).fill(true));
    expect(["x^2-5x+6=0", "x>3", "ax^2+b", "P(A)=0.3", "3+5", r`x=2,\ y=1`, r`\begin{pmatrix}1&2\end{pmatrix}`, "x^2+y^2=1", "", r`\lim_{x\to 0}\frac{\sin x}{x}`].map(functionIn)).toEqual(Array(10).fill(null));
  });
  it("looks further away when nothing happens near the origin", () => {
    const xs = (latex: string) => [...smallGraph(latex)!.svg.matchAll(/>(-?[\d.]+)<\/text>/g)].map((m) => Number(m[1]));
    expect(xs("x^2-2500")).toEqual(expect.arrayContaining([50, -50]));
    expect(Math.max(...xs("x^2-100x"))).toBeGreaterThanOrEqual(100);
    expect(Math.max(...xs("e^x"))).toBeLessThan(20);
  });
  it("shows where something happens", () => {
    for (const latex of ["f(x)=x^3-3x", "y=e^x", r`\ln x`, r`\frac{1}{x-2}`, r`\sin x`, "y=3", r`\sqrt{x}`, "x^2-30x", r`\left|x-1\right|`, r`\tan x`]) {
      const svg = smallGraph(latex)?.svg ?? "";
      expect([latex, /<path d="M[^"]*L/.test(svg), /NaN|Infinity/.test(svg)]).toEqual([latex, true, false]);
    }
  });
});
