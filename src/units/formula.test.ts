import { describe, expect, it } from "vitest";
import { lettersOf, readFormula, valueOf } from "./formula";

const r = String.raw;
const letters = (s: string) => lettersOf(readFormula(s));
const value = (s: string, at: Record<string, number> = {}) => valueOf(readFormula(s)[0].sides.at(-1)!.node, at);

describe("reading a formula", () => {
  it("keeps the index of a letter, in any way that it's written", () => {
    expect(letters(r`v=v_0+at`)).toEqual(["v", "v_0", "a", "t"]);
    expect(letters(r`f_{k}=\mu_{k}N`)).toEqual(["f_k", "\\mu_k", "N"]);
    expect(letters(r`\vec F_{\mathrm{net}}=m\vec a`)).toEqual(["F_net", "m", "a"]);
    expect(letters(r`\overline{v}=\frac{\Delta x}{\Delta t}`)).toEqual([r`\overline{v}`, "x", "t"]);
    expect(letters(r`\bar v^2=v_{0x}^2`)).toEqual([r`\overline{v}`, "v_0x"]);
  });
  it("knows a small d from a distance d", () => {
    expect(letters(r`a=\frac{dv}{dt}`)).toEqual(["a", "v", "t"]);
    expect(letters(r`W=\int_{0}^{x}F\,dx`)).toEqual(["W", "F", "x"]);
    expect(letters(r`I=I_{cm}+Md^2`)).toEqual(["I", "I_cm", "M", "d"]);
    expect(letters(r`F=\frac{q}{2\pi d}`)).toEqual(["F", "q", "d"]);
    expect(letters(r`a=\frac{d^2x}{dt^2}`)).toEqual(["a", "x", "t"]);
  });
  it("calculates", () => {
    expect(value(r`y=x_1^2-\frac12x_1x_2+\sqrt[3]{8}`, { x_1: 3, x_2: 4 })).toBe(5);
    expect(value(r`2\sin\alpha\cos\alpha`, { "\\alpha": Math.PI / 4 })).toBeCloseTo(1);
    expect(value(r`\sin2\alpha\cdot3`, { "\\alpha": Math.PI / 4 })).toBeCloseTo(3);
    expect(value(r`\cos^2x+\sin^2x`, { x: 0.7 })).toBeCloseTo(1);
    expect(value(r`e^{-t/RC}`, { t: 6, R: 1, C: 3 })).toBeCloseTo(Math.exp(-2));
    expect(value(r`\binom n2+3!`, { n: 5 })).toBe(16);
    expect(value(r`|x-5|\ln e^{2}`, { x: 2 })).toBeCloseTo(6);
    expect(value(r`\log_2 8`)).toBeCloseTo(3);
    expect(value(r`\frac{-b\pm\sqrt{b^2-4ac}}{2a}`, { a: 1, b: -5, c: 6 })).toBe(3);
    expect(value(r`\sin 30^{\circ}`)).toBeCloseTo(0.5);
    expect(value(r`m(g+a)`, { m: 2, g: 10, a: 1 })).toBe(22);
  });
  it("takes each formula of a line and each row on its own", () => {
    expect(readFormula(r`a=b\qquad c=d\ \Rightarrow\ e=f`).map((c) => c.sides.length)).toEqual([2, 2, 2]);
    expect(readFormula(r`\begin{aligned}a&=b\\c&=d+1\end{aligned}`).map((c) => c.sides.map((s) => s.latex))).toEqual([["a", "b"], ["c", "d+1"]]);
    expect(() => readFormula(r`x=\begin{cases}1&a\\2&b\end{cases}`)).toThrow();
  });
});
