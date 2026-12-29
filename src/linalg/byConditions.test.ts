import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import type { Worked } from "./answers";
import { conditionsCase, mapByConditions, mapByKernel } from "./byConditions";
import { casesOf, type Numbers } from "./cases";
import { readSides, type Space } from "./input";
import { beside } from "./matrix";

type Given = [Space, string, Space, string];
const read = ([from, v, to, w]: Given, numbers: Numbers = "R", degree = 2) => readSides(numbers, [{ space: from, text: v, name: "הווקטורים", degree }, { space: to, text: w, name: "התמונות", degree }]);
/** Every formula can be drawn, and what was checked is right. */
function text(w: Worked): string {
  for (const a of w.answers) {
    expect(a.verified, a.title).not.toBe(false);
    expect(broken({ steps: [{ text: a.answer }], question: a.question }), a.title).toEqual([]);
  }
  expect(broken(w)).toEqual([]);
  const all = [...w.steps.map((s) => `${s.text ?? ""} ${s.latex ?? ""}`), ...w.answers.map((a) => a.answer)].join("\n");
  expect(all).not.toMatch(/undefined|NaN|null|\+ ?-|\\right\)\\right\)/);
  return all;
}
const solve = (run: typeof mapByConditions, given: Given, numbers?: Numbers, degree?: number) => {
  const d = read(given, numbers, degree);
  const [a, b] = d.sides(d.s.F);
  return text(run(d.s.F, d.sets[0], d.sets[1], a, b, d.s.letter));
};

describe("a map by conditions", () => {
  it.each<[Given, string]>([
    // x is only the variable of the polynomials
    [["tuple", "1,0\n0,1", "poly", "1+x\nx"], "T\\left(a,\\ b\\right) = a+\\left(a+b\\right)x"],
    [["tuple", "1,1,0\n0,1,1\n1,0,1", "tuple", "1,2\n0,1\n3,1"], "\\left(2x-y+z,\\ x+y\\right)"],
    [["tuple", "1,1,0\n0,1,1\n1,2,1", "tuple", "1,2\n0,1\n3,1"], "לא קיימת"],
    // dependent vectors whose images keep the same relation
    [["tuple", "1,1,0\n0,1,1\n1,2,1", "tuple", "1,2\n0,1\n1,3"], "היא לא יחידה"],
    [["tuple", "1,0\n0,0", "tuple", "1,2,3\n0,0,1"], "לא קיימת"],
    [["poly", "1+x\nx^2-1", "tuple", "1,0\n2,3"], "T\\left(a+bx+cx^{2}\\right) = \\left(-2a+3b,\\ -3a+3b\\right)"],
    [["matrix", "1 0;0 0\n1 1;0 0\n0 0;1 0\n0 0;0 1", "poly", "x\n1+x\n0\nx^2"], "= b+ax+dx^{2}"],
    [["tuple", "1,0\n1,1", "matrix", "1 2;3 4\n0 0;0 0"], "x-y & 2x-2y"],
  ])("%j", (given, part) => expect(solve(mapByConditions, given)).toContain(part));
  it("polynomials of a higher degree than the ones that were typed", () => {
    expect(solve(mapByConditions, ["poly", "1\nx", "tuple", "1\n2"], "R", 1)).toContain("היא יחידה");
    expect(solve(mapByConditions, ["poly", "1\nx", "tuple", "1\n2"], "R", 3)).toContain("$x^{2},\\ x^{3}$");
    expect(() => read(["poly", "x^3", "tuple", "1"])).toThrow(/מעלה גבוהה מ-2/);
  });
  it("a parameter, and letters that aren't the parameter", () => {
    const d = read(["tuple", "1,1,0\n0,1,1\n1,2,k", "tuple", "1,2\n0,1\n1,k+2"]);
    const [vs, ws] = d.sets;
    const { list } = casesOf(d.s, [vs, beside(vs, ws)]);
    expect(list.map((c) => [c.label, conditionsCase(c.F, vs.map((r) => r.map(c.value)), ws.map((r) => r.map(c.value)))])).toEqual([["k \\ne 1", "קיימת העתקה אחת בדיוק"], ["k = 1", "קיימת, אבל לא יחידה"]]);
    // the parameter is only on one side
    expect(solve(mapByConditions, ["poly", "1+x\nx^2-1", "tuple", "1,0\n2,a"])).toContain("T\\left(b+cx+dx^{2}\\right)");
    expect(solve(mapByConditions, ["tuple", "1,0\n0,1", "tuple", "x,0\n2,1"])).toContain("x_{1}");
    expect(solve(mapByConditions, ["tuple", "1,1\n1,1", "tuple", "1\na"])).toContain("לא קיימת");
  });
  it("other fields", () => {
    expect(solve(mapByConditions, ["tuple", "1,1\n0,1", "tuple", "1\n1"], "Z2")).toContain("היא יחידה");
    expect(solve(mapByConditions, ["tuple", "1,i\n0,1", "tuple", "1\ni"], "C")).toContain("2x+iy");
  });
});

describe("a map by its kernel and its image", () => {
  it.each<[Given, string]>([
    [["tuple", "1,1,1", "tuple", "1,0,1\n0,1,1"], "-2x+y+z"],
    // the vectors that were typed are dependent
    [["tuple", "1,1,1\n2,2,2", "tuple", "1,0,1\n0,1,1"], "$\\dim\\ker T + \\dim\\operatorname{Im} T = 1+2 = 3$"],
    [["tuple", "1,1,1", "tuple", "1,0,1"], "לא קיימת"],
    [["tuple", "0,0", "tuple", "1,1\n0,1"], "0+2 = 2"],
    [["tuple", "1,0\n0,1", "tuple", "0,0"], "זאת העתקת האפס"],
    [["poly", "1-x", "matrix", "1 0;0 1\n0 1;0 0"], "a+b & c"],
    // the pivot of the kernel isn't in the first place
    [["tuple", "0,1,2", "tuple", "1,0\n0,1"], "\\left(x,\\ -2y+z\\right)"],
  ])("%j", (given, part) => expect(solve(mapByKernel, given)).toContain(part));
  it("over Z2 a map to a line is the only one", () => expect(solve(mapByKernel, ["tuple", "1,1", "tuple", "1"], "Z2")).toContain("כן. מעל"));
});
