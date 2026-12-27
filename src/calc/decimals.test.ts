import { describe, expect, it } from "vitest";
import { withDecimals } from "./decimals";

const r = String.raw;
const flat = (s: string | undefined) => s?.replace(/\s/g, "");
const add = (latex: string, digits = 3) => {
  const out = withDecimals(latex, digits);
  return out && (out.on ? "+" : "-") + flat(out.latex);
};

describe("decimal values", () => {
  it.each([
    [r`x=\frac{\sqrt2}{3}`, r`+x=\frac{\sqrt{2}}{3}\approx0.471`],
    [r`x=\frac{1}{2}`, r`+x=\frac{1}{2}=0.5`],
    [r`x=\sqrt2,\ x=-\sqrt2`, r`+x=\sqrt{2}\approx1.414,\x=-\sqrt{2}\approx-1.414`],
    [r`x=\sqrt2\ \lor\ x=3`, r`+x=\sqrt{2}\approx1.414\\lor\x=3`],
    [r`x=\pm\sqrt2`, r`+x=\pm\sqrt{2}\approx\pm1.414`],
    [r`x_{1,2}=\frac{3\pm\sqrt5}{2}`, r`+x_{1,2}=\frac{3\pm\sqrt{5}}{2}\approx{2.618\\text{או}\0.382}`],
    [r`\begin{cases}x=\frac13\\y=\ln 2\end{cases}`, r`+\begin{cases}x=\frac{1}{3}\approx0.333\\y=\ln2\approx0.693\end{cases}`],
    [r`v=\sqrt{20}\,\mathrm{m/s}`, r`+v=\sqrt{20}\,\mathrm{m/s}\approx4.472\,\mathrm{m/s}`],
    [r`x=\textcolor{#e03131}{\sqrt2}`, r`+x=\textcolor{#e03131}{\sqrt{2}\approx1.414}`],
    [r`p=\frac{1}{30000}`, r`+p=\frac{1}{30000}\approx0.0000333`],
    [r`\sqrt{3}`, r`+\sqrt{3}\approx1.732`],
    [r`x=\cos\frac{\pi}{2}`, r`+x=\cos\frac{\pi}{2}=0`],
    [r`x=1-\frac13-\frac23`, r`+x=1-\frac{1}{3}-\frac{2}{3}=0`],
    [r`x=\sin\frac{\pi}{6}`, r`+x=\sin\frac{\pi}{6}=0.5`],
    [r`x=e^{-30}`, r`+x=e^{-30}\approx9.36\cdot10^{-14}`],
    [r`x=e^{20}`, r`+x=e^{20}\approx485165195.4`],
    [r`x=1\frac12`, r`+x=1\frac{1}{2}=1.5`],
    [r`h=10\sin 40^{\circ}`, r`+h=10\sin40^{\circ}\approx6.428`],
  ])("%s", (latex, out) => expect(add(latex)).toBe(out));

  it("leaves numbers, letters and degrees", () => {
    for (const latex of ["x=2", "x=-3.5", r`c=3\cdot10^{8}`, "x=2a", r`x=\frac{\pi}{6}+2\pi k`, r`\alpha=30^{\circ}`, r`\alpha=\frac{180^{\circ}}{7}`, "z=2i", "x^2-5x+6=0", r`A=\begin{pmatrix}1&2\\3&4\end{pmatrix}`, "x\\in\\{1,2\\}"]) expect([latex, withDecimals(latex, 3)]).toEqual([latex, null]);
  });

  it("takes the value away on the second time, also when the number of digits was changed", () => {
    for (const latex of [r`x=\frac{\sqrt{2}}{3}`, r`x=\pm \sqrt{2}`, r`x=\frac{3\pm \sqrt{5}}{2}`, r`x=\frac{1}{2},\ x=\sqrt{7}`, r`v=\sqrt{20}\,\mathrm{m/s}`]) {
      const on = withDecimals(latex, 2)!;
      const off = withDecimals(on.latex, 4)!;
      expect([off.on, flat(off.latex)]).toEqual([false, flat(latex)]);
    }
  });

  it("adds what is missing before it takes anything away", () => {
    expect(add(r`x=\sqrt2\approx1.414,\ x=\sqrt3`)).toBe(r`+x=\sqrt{2}\approx1.414,\x=\sqrt{3}\approx1.732`);
  });
});
