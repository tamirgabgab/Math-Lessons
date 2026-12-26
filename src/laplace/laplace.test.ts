import { describe, expect, it } from "vitest";
import { evaluate, type Expr } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { solverFor } from "../steps/read";
import { inverse } from "./inverse";
import { convolution, integralEquation, solveProblem } from "./solve";
import { transform, type Answer } from "./transform";

const r = String.raw;
/** Every answer is checked, its LaTeX is drawn, and its last line is returned. */
function last(a: Answer): string {
  expect(a.verified, a.question).toBe(true);
  for (const s of a.steps) if (s.latex) {
    expect(s.latex).not.toMatch(/NaN|undefined|Infinity|\[object/);
    expect(latexToSvg(s.latex, { fontSize: 20, color: "#000" }).svg, s.latex).not.toMatch(/"red"/); // red: a command that MathJax doesn't know
  }
  return a.steps.filter((s) => s.latex).at(-1)!.latex!;
}
const why = (a: Answer) => a.steps.map((s) => `${s.why ?? ""} ${s.text ?? ""}`).join("\n");
const values = (e: Expr, f: (t: number) => number) => {
  for (const t of [0.3, 1, 2.2]) expect(evaluate(e, { t })).toBeCloseTo(f(t), 7);
};

describe("the transform", () => {
  it("by the table, the shift and the derivative", () => {
    expect(last(transform(r`3t^2-2e^{-t}+5`))).toMatch(/\\frac\{6\}\{s\^\{3\}\}/);
    expect(last(transform(r`e^{2t}\cos 3t`))).toMatch(/s-2\\right\)\^\{2\}\+9/);
    expect(why(transform(r`e^{2t}\cos 3t`))).toMatch(/s-2/);
    for (const f of [r`t\sin 2t`, r`t^2e^{-t}`, r`\sin^2 t`, r`\cosh 2t`, r`te^{t}\cos t`, r`t^3\sin t`, r`(t+1)^2`, r`\sin 2t\cos 3t`]) last(transform(f));
  });
  it("says what it doesn't know", () => {
    for (const f of [r`\ln t`, r`e^{t^2}`, r`\frac{1}{t}`, "x+1"]) expect(() => transform(f), f).toThrow(/[א-ת]/);
  });
});

describe("the inverse", () => {
  it("by partial fractions and by completing the square", () => {
    values(inverse(r`\frac{1}{s(s+2)}`).f, (t) => (1 - Math.exp(-2 * t)) / 2);
    values(inverse(r`\frac{s+3}{s^2+2s+5}`).f, (t) => Math.exp(-t) * (Math.cos(2 * t) + Math.sin(2 * t)));
    values(inverse(r`\frac{5}{(s-2)^4}`).f, (t) => (5 / 6) * t ** 3 * Math.exp(2 * t));
    values(inverse(r`\frac{1}{(s^2+4)^2}`).f, (t) => (Math.sin(2 * t) - 2 * t * Math.cos(2 * t)) / 16);
    values(inverse(r`\frac{1}{s^2-2}`).f, (t) => Math.sinh(Math.SQRT2 * t) / Math.SQRT2);
    const a = inverse(r`\frac{2s+1}{(s-1)^2(s+2)}`);
    last(a);
    expect(a.steps.map((s) => s.latex).join("\n")).toMatch(/B=1/);
  });
  it("needs a proper fraction", () => {
    expect(() => inverse(r`\frac{s^2}{s^2+1}`)).toThrow(/[א-ת]/);
  });
});

describe("equations", () => {
  it("with initial conditions", () => {
    const a = solveProblem(r`y''+y=1,\ y(0)=0,\ y'(0)=0`);
    last(a);
    values(a.y, (t) => 1 - Math.cos(t));
    values(solveProblem(r`y'+2y=4,\ y(0)=1`).y, (t) => 2 - Math.exp(-2 * t));
    values(solveProblem(r`y''+4y=\sin 2t,\ y(0)=0,\ y'(0)=0`).y, (t) => (Math.sin(2 * t) - 2 * t * Math.cos(2 * t)) / 8);
    values(solveProblem(r`y'''-y'=0,\ y(0)=1,\ y'(0)=0,\ y''(0)=1`).y, (t) => Math.cosh(t));
    values(solveProblem(r`y''+3y'+2y=e^{-t},\ y(0)=1,\ y'(0)=0`).y, (t) => t * Math.exp(-t) + Math.exp(-t));
  });
  it("asks for the conditions, and only for constant coefficients", () => {
    expect(() => solveProblem(r`y''+y=t`)).toThrow(/תנאי/);
    expect(() => solveProblem(r`ty''+y=0,\ y(0)=1,\ y'(0)=0`)).toThrow(/[א-ת]/);
  });
  it("a convolution and an integral equation", () => {
    const c = convolution("t", r`\sin t`);
    last(c);
    values(c.h, (t) => t - Math.sin(t));
    values(convolution("e^{t}", "e^{2t}").h, (t) => Math.exp(2 * t) - Math.exp(t));
    const e = integralEquation("t", r`-t`);
    last(e);
    values(e.y, Math.sin);
    values(integralEquation("1", "1").y, Math.exp);
  });
  it("opens from an equation on the board", () => {
    expect(solverFor(r`y''+y=\sin 2t,\ y(0)=0,\ y'(0)=1`)).toBe("laplace");
    expect(solverFor(r`y''+y=\sin 2x`)).toBe("ode");
    expect(solverFor(r`y'=\tan x`)).toBe("ode");
    expect(solverFor(r`y''+y=0`)).toBe("ode");
  });
});
