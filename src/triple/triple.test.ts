import { describe, expect, it } from "vitest";
import { evaluate } from "../investigate/expr";
import { broken } from "../steps/broken";
import { BODIES, moved, type Sys } from "./bodies";
import { readDensity, solveTriple, type Task } from "./triple";

const r = String.raw;
const PI = Math.PI;
const value = (task: Task, id: string, parts: string[], f = "1", sys: Sys | "auto" = "auto") => {
  const a = solveTriple(task, id, parts, f, sys);
  expect(a.verified, a.question).toBe(true);
  return evaluate(a.form!, {});
};
describe("triple integrals", () => {
  it("known volumes", () => {
    expect(value("volume", "ball", ["3"])).toBeCloseTo(36 * PI, 8);
    expect(value("volume", "cone", ["2", "3"])).toBeCloseTo(4 * PI, 8);
    expect(value("volume", "tetra", ["x+2y+3z=6"])).toBeCloseTo(6, 8);
    expect(value("volume", "hole", ["2", "1"])).toBeCloseTo((4 * PI * 3 ** 1.5) / 3, 8);
    expect(value("volume", "icecream", ["2", "π/3"])).toBeCloseTo((2 * PI * 8 * 0.5) / 3, 8);
    expect(value("volume", "bowl", ["9"])).toBeCloseTo((81 * PI) / 2, 8);
    expect(value("volume", "own", ["0", "2", "0", "x^2", "0", "xy"])).toBeCloseTo(64 / 12, 8);
  });
  it("two systems of coordinates give the same", () => {
    for (const [id, parts, f] of [["cone", ["1", "1"], "z"], ["half", ["2"], "z"], ["ball", ["1"], "x^2"], ["icecream", ["2", "π/4"], "z"]] as const) {
      const other = id === "cone" ? "sph" : "cyl";
      expect(value("integral", id, [...parts], f, other)).toBeCloseTo(value("integral", id, [...parts], f), 8);
    }
  });
  it("moments, the centre and the average", () => {
    expect(value("inertia", "ball", ["1"])).toBeCloseTo((8 * PI) / 15, 8);
    const last = (a: { steps: { latex?: string }[] }) => a.steps.at(-1)!.latex!.replace(/\s/g, "").replaceAll("\\", "");
    expect(last(solveTriple("centre", "half", ["2"], "1", "auto"))).toContain("(0,0,frac{3}{4}right)");
    expect(last(solveTriple("centre", "tetra", ["x+y+z=1"], "1", "auto"))).toContain("frac{1}{4},frac{1}{4},frac{1}{4}");
    expect(last(solveTriple("average", "ball", ["1"], "x^2+y^2+z^2", "auto"))).toContain("frac{3}{5}");
  });
  it("keeps e in the answer", () => {
    const a = solveTriple("integral", "ball", ["1"], r`e^{(x^2+y^2+z^2)^{\frac{3}{2}}}`, "auto");
    expect(a.steps.at(-1)!.latex).toContain("e-1");
    expect(broken(a)).toEqual([]);
  });
  it("every body, with every question, can be drawn", () => {
    for (const b of BODIES) for (const task of ["volume", "inertia", "centre"] as Task[]) {
      const a = solveTriple(task, b.id, b.parts.map((p) => p.initial), "1", "auto");
      expect(a.verified, `${b.id} ${task}`).toBe(true);
      expect(broken(a), `${b.id} ${task}`).toEqual([]);
    }
  });
  it("the function in the new letters", () => {
    expect(JSON.stringify(moved(readDensity("x^2+y^2+z^2"), "sph"))).not.toMatch(/sin|cos/);
    expect(JSON.stringify(moved(readDensity(r`\sqrt{x^2+y^2}`), "cyl"))).toContain('"r"');
  });
  it("says what is wrong", () => {
    expect(() => solveTriple("volume", "box", ["1", "-2", "3"], "1", "auto")).toThrow("חיובי");
    expect(() => solveTriple("volume", "between", ["x^2+y^2", "0", "1"], "1", "auto")).toThrow("מתחת לעליון");
    expect(() => solveTriple("volume", "box", ["1", "2", "3"], "1", "sph")).toThrow("קרטזיות");
  });
});
