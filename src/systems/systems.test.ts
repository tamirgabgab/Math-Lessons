import { describe, expect, it } from "vitest";
import { evaluate, num } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { readSurface } from "../multi/common";
import { phase, phaseState } from "../sim/phase";
import type { SimState } from "../sim/types";
import { solverFor } from "../steps/read";
import { eigenOf, kindOf, type Matrix2 } from "./classify";
import { follow, restsOf } from "./flow";
import { solveLinearSystem, type Way } from "./linear";
import { equilibria } from "./nonlinear";
import { asLinear, readSystem } from "./read";

const r = String.raw;
const pair = (f: string, g: string, start = "") => r`\begin{cases}x'=${f}\\y'=${g}\end{cases}${start}`;
interface Answer { question: string; steps: { why?: string; latex?: string; text?: string }[]; verified: boolean }
function text(a: Answer): string {
  expect(a.verified, a.question).toBe(true);
  for (const s of a.steps) if (s.latex) {
    expect(s.latex).not.toMatch(/NaN|undefined|Infinity|\[object|quadr/);
    expect(latexToSvg(s.latex, { fontSize: 20, color: "#000" }).svg, s.latex).not.toMatch(/"red"/); // red: a command that MathJax doesn't know
  }
  return a.steps.map((s) => `${s.why ?? ""} ${s.latex ?? s.text}`).join("\n");
}
const solve = (latex: string, way: Way = "eigen") => solveLinearSystem(asLinear(readSystem(latex))!, way);
const kindsOf = (f: string, g: string) => equilibria(readSystem(pair(f, g))).points.map((p) => p.kind.name);

describe("a linear system", () => {
  it("both ways give the same solution of an initial value problem", () => {
    for (const way of ["eigen", "elimination"] as const) {
      const a = solve(pair("x+2y", "2x+y", r`,\ x(0)=3,\ y(0)=1`), way);
      text(a);
      expect(evaluate(a.x, { t: 0.7 })).toBeCloseTo(2 * Math.exp(2.1) + Math.exp(-0.7), 7);
      expect(evaluate(a.y, { t: 0.7 })).toBeCloseTo(2 * Math.exp(2.1) - Math.exp(-0.7), 7);
      const b = solve(pair("2x-5y", "x-2y", r`,\ x(0)=1,\ y(0)=0`), way);
      text(b);
      expect(evaluate(b.y, { t: 1.1 })).toBeCloseTo(Math.sin(1.1), 7);
    }
  });
  it("is checked in every case", () => {
    for (const latex of [pair("x-2y", "2x+y"), pair("3x-y", "x+y"), pair("2x", "2y"), pair("x+2y+3", "2x+y-1"), pair("y", r`-x+\cos t`), pair("x+2y+e^{3t}", "2x+y"), pair("x+y", "4x+4y"), pair("2x+t", "-y")])
      for (const way of ["eigen", "elimination"] as const) text(solve(latex, way));
    expect(text(solve(pair("3x-y", "x+y")))).toMatch(/מוכלל/);
    expect(text(solve(pair("y", r`-x+\cos t`)))).toMatch(/וריאציית הפרמטרים/);
  });
  it("is classified by the trace and the determinant", () => {
    const kind = (...m: number[]) => kindOf([[m[0], m[1]], [m[2], m[3]]] as Matrix2);
    expect(kind(1, 2, 2, 1)).toMatchObject({ name: "אוכף", stability: "unstable" });
    expect(kind(-2, 1, 1, -2)).toMatchObject({ name: "צומת", stability: "stable" });
    expect(kind(1, -2, 2, 1)).toMatchObject({ name: "מוקד (ספירלה)", stability: "unstable" });
    expect(kind(0, 2, -1, 0)).toMatchObject({ name: "מרכז", stability: "neutral", sure: false });
    expect(kind(-1, 1, 0, -1).name).toBe("צומת מנוון");
    expect(kind(2, 0, 0, 2).name).toBe("צומת כוכב");
    expect(eigenOf([[1, 2], [2, 1]])).toMatchObject({ l1: -1, l2: 3 });
  });
});

describe("a nonlinear system", () => {
  it("finds the equilibria and classifies them", () => {
    const a = equilibria(readSystem(pair("x(3-x-2y)", "y(2-x-y)")));
    text(a);
    expect(a.points.map((p) => [p.x.value + 0, p.y.value + 0, p.kind.name])).toEqual([[0, 0, "צומת"], [0, 2, "צומת"], [1, 1, "אוכף"], [3, 0, "צומת"]]);
    expect(kindsOf("y", "(1-x^2)y-x")).toEqual(["מוקד (ספירלה)"]);
    expect(equilibria(readSystem(pair("1+x^2", "y"))).points).toEqual([]);
  });
  it("proves that a point is a centre, or says that it isn't decided", () => {
    const a = equilibria(readSystem(pair("x(2-y)", "y(x-1)")));
    expect(text(a)).toMatch(/מחפשים גודל שנשמר/);
    expect(a.points.map((p) => p.kind.name)).toEqual(["אוכף", "מרכז"]);
    expect(kindsOf("y", "x-x^3")).toEqual(["מרכז", "אוכף", "מרכז"]);
    // the linear part says centre, and the point is in fact asymptotically stable
    expect(kindsOf("-y-x^3", "x-y^3")).toEqual(["לא הוכרע"]);
    expect(kindsOf("x^2", "-y")).toEqual(["לא הוכרע"]);
  });
  it("keeps to the range that it names", () => {
    const a = equilibria(readSystem(pair("y", r`-\sin x`)));
    expect(a.points.map((p) => p.kind.name)).toEqual(["אוכף", "מרכז", "אוכף"]);
    expect(text(a)).toMatch(/\\le 6/);
    expect(a.note).toMatch(/בין 6- ל-6/);
  });
});

it("reads a system, and nothing else", () => {
  expect(solverFor(pair("x+2y", "2x+y"))).toBe("systems");
  expect(solverFor(r`\begin{cases}x+y=3\\x-y=1\end{cases}`)).toBe("steps");
  expect(asLinear(readSystem(pair("xy", "x")))).toBeNull();
  for (const latex of ["x+y=3", pair("z", "x"), r`\begin{cases}x'=x\end{cases}`]) expect(() => readSystem(latex), latex).toThrow(/[א-ת]/);
});

describe("the phase plane", () => {
  const w = { left: -3, right: 3, bottom: -3, top: 3 };
  it("follows a solution forward and back", () => {
    const [P, Q] = [(_: number, y: number) => y, (x: number) => -x];
    const end = follow(P, Q, [1, 0], 2, w).at(-1)!;
    expect([end.x, end.y]).toEqual([expect.closeTo(Math.cos(2), 6), expect.closeTo(-Math.sin(2), 6)]);
    expect(follow(P, Q, [1, 0], -2, w).at(-1)!.y).toBeCloseTo(Math.sin(2), 6);
    // a solution that escapes in a finite time is stopped, and not followed into Infinity
    const out = follow((x) => x * x, () => 0, [1, 0], 12, w);
    expect(out.every((m) => Number.isFinite(m.x))).toBe(true);
    expect(out.at(-1)!.t).toBeLessThan(1.1);
  });
  it("finds the equilibria", () => {
    expect(restsOf(readSurface("x(2-y)"), readSurface("y(x-1)")).map((p) => [p.x, p.y]).sort()).toEqual([[0, 0], [1, 2]]);
  });
  it("draws every example in every way", () => {
    const pick = phase.controls(phase.initial)[0];
    if (pick.kind !== "choice") throw new Error("the first control is the list of examples");
    for (const [value] of pick.options) for (const show of ["one", "many", "null"]) for (const t of [0, 1]) {
      const view = phase.draw({ ...pick.set(value), show, t }, () => true);
      expect(view.svg).not.toMatch(/NaN|undefined|Infinity/);
      expect(view.facts.map((f) => f.value).join()).not.toMatch(/NaN|undefined/);
    }
  });
  it("takes a click on the plane only", () => {
    expect(phase.press!(phase.initial, 200, 100)).not.toBeNull();
    expect(phase.press!(phase.initial, 500, 100)).toBeNull();
  });
  it("opens around the system of the tool", () => {
    const s = phaseState(readSurface("x(2-y)"), readSurface("y(x-1)"), null) as SimState & { left: number; right: number; x: number; y: number };
    expect(s.left).toBeLessThan(0);
    expect(s.right).toBeGreaterThan(1);
    expect([s.x, s.y]).not.toEqual([1, 2]);
    expect(phaseState(readSurface("y"), num(1), [2, 1])).toMatchObject({ x: 2, y: 1 });
  });
});
