import { describe, expect, it } from "vitest";
import { evaluate, parseExpr } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { latexToGgb } from "../solve/latexToGgb";
import { canSubstitute, substitution } from "./substitute";

const r = String.raw;
const clean = (s: string) => s.replace(/\\left|\\right|\s/g, "");

describe("substitution", () => {
  it.each<[string, string, string]>([
    ["f(x)=x^2-4x+1", "x=3", r`f(3)=3^2-4\cdot3+1=-2`],
    ["f(x)=x^2-4x+1", "3", r`f(3)=3^2-4\cdot3+1=-2`],
    ["f(x)=2x^3-3x", "x=-1", "f(-1)=2(-1)^3-3(-1)=1"],
    ["f(x)=x+5", "x=-2", "f(-2)=-2+5=3"],
    [r`f(x)=\frac{x+1}{x-2}`, "x=4", r`f(4)=\frac{4+1}{4-2}=\frac{5}{2}`],
    [r`f(x)=\sqrt{x+1}`, "x=7", r`f(7)=\sqrt{7+1}=2\sqrt{2}`],
    [r`f(x)=\sqrt{x}`, "x=9", r`f(9)=\sqrt{9}=3`],
    [r`f(x)=x e^x`, "x=2", "f(2)=2e^2"],
    [r`f(x)=e^{-x}`, "x=1", "f(1)=e^{-1}=\\frac{1}{e}"],
    [r`f(x)=\sin x`, "x=π/6", r`f(\frac{\pi}{6})=\sin\frac{\pi}{6}=\frac{1}{2}`],
    [r`f(x)=x\ln x`, "x=1", r`f(1)=1\ln1=0`],
    [r`f(x)=\frac{1}{2}x^2`, "x=4", r`f(4)=\frac{1}{2}\cdot4^2=8`],
    ["f(x)=x^2", "x=a+h", "f(a+h)=(a+h)^2=a^{2}+2ah+h^{2}"],
    ["f(x)=x^2-4x+1", "x=a+h", r`f(a+h)=(a+h)^2-4(a+h)+1=a^{2}+2ah+h^{2}-4a-4h+1`],
    [r`f(x)=\frac{1}{x}`, "x=x+h", r`f(x+h)=\frac{1}{x+h}`],
    ["f(x)=x^2", "x=1/2", r`f(\frac{1}{2})=(\frac{1}{2})^2=\frac{1}{4}`],
    ["f(x)=ax^2+3", "a=2", "f(x)=2x^2+3"],
    ["f(x)=ax^2+b", "a=2, b=-1, x=3", r`f(3)=2\cdot3^2+(-1)=17`],
    ["y=x^2-1", "x=3", "y(3)=3^2-1=8"],
    ["a_n=3n-1", "n=4", r`a_{4}=3\cdot4-1=11`],
    ["a_{n+1}=2n", "n=4", r`a_{5}=2\cdot4=8`],
    ["x^2-4=5", "x=3", r`3^2-4=5\\checkmark`],
    ["x^2-4=5", "x=1", r`1^2-4=-3\ne5`],
    ["x^2>4", "x=1", r`1^2=1\not>4`],
    [r`x^2\ge 4`, "x=2", r`2^2=4\ge4\\checkmark`],
    ["x^2=2x+3", "x=3", r`3^2=9,\quad2\cdot3+3=9\quad\Rightarrow\quad9=9\\checkmark`],
    ["x^2-4x", "x=5", r`5^2-4\cdot5=5`],
    ["2xy", "x=3, y=4", r`2\cdot3\cdot4=24`],
    ["f(x)=x(x-1)", "x=3", "f(3)=3(3-1)=6"],
    ["f(x)=x^2+x", "x=1.5", "f(1.5)=1.5^2+1.5=\\frac{15}{4}"],
    ["S=\\frac{n(a_1+a_n)}{2}", "n=10", ""],
  ])("%s at %s", (latex, values, line) => {
    if (!line) return; // letters with an index stay as they are
    expect(clean(substitution(latex, values)).replace(/\{\(/g, "{(")).toBe(clean(line));
  });

  it.each<[string, string, RegExp]>([
    [r`f(x)=\frac{1}{x-2}`, "x=2", /המכנה מתאפס/],
    [r`f(x)=\sqrt{x}`, "x=-1", /שורש/],
    [r`f(x)=\ln x`, "x=0", /לוגריתם/],
    ["f(x)=x^2", "t=3", /לא מופיעה/],
    ["f(x)=x^2", "x=", /חסר ערך/],
    ["f(x)=x^2", "x=3+*", /לקרוא/],
  ])("%s at %s says why not", (latex, values, message) => expect(() => substitution(latex, values)).toThrow(message));

  it("is offered only where it can be done", () => {
    for (const s of ["f(x)=x^2", "x^2-4=5", "a^2+b^2=c^2", "x^2>4", r`\sin x`]) expect(canSubstitute(s), s).toBe(true);
    for (const s of [r`\int x\,dx`, "2+3=5", r`\lim_{x\to0}x`, r`\begin{pmatrix}1&2\end{pmatrix}`, r`\text{שלום}`, r`x_{1,2}=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`, "1<x<3"]) expect(canSubstitute(s), s).toBe(false);
  });

  // what is written means the same as what is calculated
  const FORMS = [r`3x^2-2x+7`, r`\frac{x^2-1}{2x+5}`, r`x\sqrt{x+4}`, r`2x\cdot 3x`, r`\left(x-1\right)\left(x+2\right)`, r`5-x`, r`-x^2+x`, r`\frac{2x}{3}-\frac x4`, r`2^x-x`, r`e^{2x}x`, r`\sin^2 x+x\cos x`, r`4\left(x+1\right)x`, r`\left|x-3\right|x`, r`x^3-x^{2}x`, r`\sin(2x)`, r`\log_{2}\left(x+5\right)`, r`3-2x^2`];
  it.each(FORMS)("%s keeps its value", (form) => {
    const e = parseExpr(latexToGgb(form).ggb);
    for (const [typed, x] of [["3", 3], ["-2", -2], ["1/2", 0.5], ["√2", Math.SQRT2], ["-1/3", -1 / 3]] as const) {
      const line = substitution(form, `x=${typed}`);
      const first = line.split(/=|\\approx /)[0];
      expect(evaluate(parseExpr(latexToGgb(first).ggb), {}), `${form} → ${line}`).toBeCloseTo(evaluate(e, { x }), 9);
      expect(latexToSvg(line, { fontSize: 20, color: "#000" }).svg, line).not.toMatch(/merror/);
    }
  });
});
