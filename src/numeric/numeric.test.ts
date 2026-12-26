import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import type { Step } from "../linalg/answers";
import { area, boundOf, compareAreas, ruleSum, type Rule } from "./areas";
import { range, readGiven, small } from "./common";
import { bisection, compareRoots, fixed, halvingsNeeded, newton, secant, type RootTask } from "./roots";

const r = String.raw;
const task = (latex: string, a: number, b: number, eps = 1e-4, x0?: number): RootTask => ({ g: readGiven(latex), a, b, eps, x0 });
const written = (steps: Step[]) => steps.map((s) => `${s.why ?? ""} ${s.latex ?? ""} ${s.text ?? ""}`).join("\n");
const value = (answer: string) => Number(answer.split("\\approx ")[1]);

describe("a solution of an equation", () => {
  const EXERCISES: [string, number, number, number][] = [["x^3-x-1=0", 1, 2, 1.324717957], [r`\cos x=x`, 0, 1, 0.739085133], ["x^2=2", 1, 2, Math.SQRT2], ["e^x=3x", 0, 1, 0.619061287], [r`x\ln x=1`, 1, 2, 1.763222834]];
  it("every method gives it within the accuracy", () => {
    for (const [latex, a, b, root] of EXERCISES) for (const [name, solve] of Object.entries({ bisection, newton, secant })) for (const eps of [0.01, 1e-4, 1e-6]) {
      const x = solve(task(latex, a, b, eps, name === "newton" && latex.startsWith("e") ? 0 : undefined));
      expect(x.verified, `${name} ${latex}`).toBe(true);
      expect(Math.abs(value(x.answer) - root), `${name} ${latex} ${x.answer}`).toBeLessThanOrEqual(eps * 1.01);
      expect(broken(x), `${name} ${latex}`).toEqual([]);
    }
  });
  it("bisection says how many steps are needed", () => {
    expect(halvingsNeeded(1, 2, 1e-4)).toBe(14);
    expect(halvingsNeeded(0, 1, 1 / 8)).toBe(3);
    const x = bisection(task("x^3-x-1", 1, 2));
    expect(x.xs).toHaveLength(14);
    expect(written(x.steps)).toContain("n=14");
  });
  it("wants a change of sign, and a function without a jump", () => {
    expect(() => bisection(task("x^2+1", 0, 1))).toThrow(/החלפת סימן/);
    expect(() => bisection(task(r`\frac{1}{x}`, -1, 2))).toThrow(/לא רציפה/);
    expect(() => bisection(task("ax-1", 0, 1))).toThrow(/אות/);
  });
  it("Newton substitutes the first step and bounds the error by the derivative", () => {
    const x = newton(task("x^2=2", 1, 2));
    const text = written(x.steps);
    expect(text).toContain(r`x_1=2-\frac{f(2)}{f'(2)}=2-\frac{2}{4}=1.5`);
    expect(text).toContain(r`\left|f'\right|\ge 2`);
  });
  it("Newton in a circle, far away, and with a flat tangent", () => {
    expect(newton(task("x^3-2x+2", -2, -1, 1e-4, 0)).answer).toMatch(/לא מתכנס/);
    expect(newton(task(r`\arctan x`, -1, 2, 1e-4, 1.5)).answer).toMatch(/לא מתכנס/);
    expect(() => newton(task("x^2=2", 0, 2, 1e-4, 0))).toThrow(/אופקי/);
  });
  it("the fixed point needs |g'| < 1", () => {
    const good = fixed(task(r`\cos x`, 0, 1));
    expect(value(good.answer)).toBeCloseTo(0.739085, 3);
    expect(Math.abs(value(good.answer) - 0.739085133)).toBeLessThan(1e-4);
    expect(written(good.steps)).toMatch(/0\.842<1/);
    const bad = fixed(task("x^3-1", 1, 2));
    expect(bad.answer).toMatch(/לא מתכנס/);
    expect(written(bad.steps)).toMatch(/5\.265>1/);
    expect([...broken(good), ...broken(bad)]).toEqual([]);
  });
  it("compares the methods", () => {
    const x = compareRoots(task("x^3-x-1", 1, 2));
    expect(written(x.steps)).toContain(r`\hline 14 & 4 & 5 & 17`);
    expect(broken(x)).toEqual([]);
  });
});

describe("an integral by a rule", () => {
  const RULES: Rule[] = ["left", "right", "mid", "trapezoid", "simpson"];
  const INTEGRALS: [string, number, number, number][] = [["e^{-x^2}", 0, 1, 0.746824132812], [r`\frac{1}{x}`, 1, 2, Math.LN2], [r`\sin x`, 0, Math.PI, 2], [r`\frac{1}{1+x^2}`, 0, 1, Math.PI / 4]];
  it("the error is inside the bound, and the n that is asked for is enough", () => {
    for (const [latex, a, b, exact] of INTEGRALS) for (const rule of RULES) {
      const t = { g: readGiven(latex), a, b, n: 4, eps: 1e-3 };
      const x = area(t, rule);
      const q = boundOf(t, rule)!;
      expect(x.verified, `${latex} ${rule}`).toBe(true);
      expect(Math.abs(x.value - exact), `${latex} ${rule}`).toBeLessThanOrEqual(q.bound);
      expect(Math.abs(ruleSum(t.g.f, rule, a, b, q.need) - exact)).toBeLessThanOrEqual(1e-3);
      expect(broken(x), `${latex} ${rule}`).toEqual([]);
    }
  });
  it("Simpson is exact for a cubic, and wants an even n", () => {
    const t = { g: readGiven("x^3"), a: 0, b: 2, n: 2, eps: 1e-3 };
    expect(area(t, "simpson").value).toBeCloseTo(4, 12);
    expect(written(area(t, "simpson").steps)).toMatch(/מדויקת לפונקציה/);
    expect(() => area({ ...t, n: 3 }, "simpson")).toThrow(/זוגי/);
  });
  it("says when the bound can't be used", () => {
    const x = area({ g: readGiven(r`\sqrt{x}`), a: 0, b: 1, n: 4, eps: 1e-3 }, "trapezoid");
    expect(written(x.steps)).toMatch(/לא חסומה/);
    expect(x.verified).toBe(true);
    expect(() => area({ g: readGiven(r`\frac{1}{x}`), a: 0, b: 1, n: 4, eps: 1e-3 }, "mid")).toThrow(/לא מוגדרת/);
  });
  it("compares the rules", () => {
    const x = compareAreas({ g: readGiven(r`\frac{1}{x}`), a: 1, b: 2, n: 4, eps: 1e-4 });
    expect(x.verified).toBe(true);
    expect(written(x.steps)).toContain(r`5000 & 29 & 41 & 8`);
    expect(broken(x)).toEqual([]);
  });
});

it("a range and a small number", () => {
  expect(range((x) => x * x - 1, -2, 1)).toEqual({ min: 0, max: expect.closeTo(3, 9) });
  expect([small(0.0001), small(1e-7), small(3.2e-7), small(0.25)]).toEqual(["0.0001", "10^{-7}", r`3.2\cdot 10^{-7}`, "0.25"]);
});
