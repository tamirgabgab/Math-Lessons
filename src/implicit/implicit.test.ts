import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import { derivative, flatPoints, logarithmic, readImplicit, second, spotOn, tangentLine } from "./implicit";
import { SITUATIONS, solveRates } from "./rates";

const r = String.raw;
type Solved = { steps: { latex?: string }[]; verified: boolean; question: string };
const all = (a: Solved) => a.steps.map((s) => s.latex ?? "").join("\n").replace(/[ \t]+/g, "");
const CURVES: [string, number, number][] = [["x^2+y^2=25", 3, 4], ["x^3+y^3=6xy", 3, 3], ["x^2+xy+y^2=7", 1, 2], ["e^{xy}=x+y", 0, 1], [r`\sqrt{x}+\sqrt{y}=3`, 4, 1], [r`x\ln y+y=1`, 0, 1], [r`\sin(x+y)=y^2\cos x`, 0, 0]];

describe("implicit differentiation", () => {
  it("every ready example is checked on the curve and can be drawn", () => {
    for (const [l, x, y] of CURVES) {
      const E = readImplicit(l);
      for (const a of [derivative(E, null), derivative(E, { x, y }), tangentLine(E, { x, y }), second(E, { x, y }), second(E, null)]) {
        expect(a.verified, a.question).toBe(true);
        expect(broken(a), a.question).toEqual([]);
      }
    }
  });
  it("known answers", () => {
    const circle = readImplicit("x^2+y^2=25");
    expect(all(derivative(circle, null))).toContain(r`y'=-\frac{x}{y}`);
    expect(all(second(circle, null))).toContain(r`y''=-\frac{25}{y^{3}}`);
    expect(all(tangentLine(circle, { x: 5, y: 0 }))).toContain("x=5");
    expect(all(flatPoints(readImplicit("x^2+xy+y^2=7")))).toContain(r`\frac{\sqrt{21}}{3}`);
    expect(spotOn(readImplicit("x^3+y^3=9"), 1, null).y).toBeCloseTo(2, 6);
  });
  it("logarithmic differentiation", () => {
    for (const l of ["y=x^x", r`x^{\sin x}`, r`\frac{(x+1)^2\sqrt{x}}{(x^2+1)^3}`, r`(\ln x)^x`]) expect(logarithmic(l).verified, l).toBe(true);
    expect(all(logarithmic("y=x^x"))).toContain(r`x^{x}\left(\lnx+1\right)`);
  });
  it("says what is wrong", () => {
    expect(() => readImplicit("x^2+3=5")).toThrow("אין y");
    expect(() => spotOn(readImplicit("x^2+y^2=25"), 1, 1)).toThrow("לא נמצאת");
    expect(() => spotOn(readImplicit("x^2+y^2=25"), 3, null)).toThrow("כמה נקודות");
    expect(() => tangentLine(readImplicit("x^3+y^3=6xy"), { x: 0, y: 0 })).toThrow("אין משיק אחד");
  });
});
describe("related rates", () => {
  it("every example agrees with the sizes a moment before and after", () => {
    for (const s of SITUATIONS) for (const e of [s.fields.map((f) => f.initial), ...s.examples]) {
      const a = solveRates(s.id, e);
      expect(a.verified, `${s.id} ${e}`).toBe(true);
      expect(broken(a), s.id).toEqual([]);
    }
  });
  it("known answers", () => {
    const of = (id: string, v: number[]) => solveRates(id, v).scene.results.map((x) => x.value);
    expect(of("ladder", [5, 1, 3])[0]).toBeCloseTo(-0.75, 9);
    expect(of("cone", [3, 6, 2, 4])[0]).toBeCloseTo(1 / (2 * Math.PI), 9);
    expect(of("balloon", [100, 5])[1]).toBeCloseTo(40, 9);
    expect(of("cars", [60, 80, 3, 4])[0]).toBeCloseTo(100, 9);
    expect(of("camera", [400, 100, 300])[0]).toBeCloseTo(0.16, 9);
  });
  it("says what is wrong", () => {
    expect(() => solveRates("ladder", [5, 1, 6])).toThrow("הסולם");
    expect(() => solveRates("curve", [1, 1, 2], "x^2+y^2=25")).toThrow("לא נמצאת");
  });
});
