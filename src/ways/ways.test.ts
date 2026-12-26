import { describe, expect, it } from "vitest";
import { solveBinomial } from "../chance/binomial";
import { solveTable } from "../chance/table";
import { solveDraws, solveStages } from "../chance/tree";
import { triangleSteps } from "../draw/triangleSteps";
import { solvePlane } from "../plane/solve";
import { CALCS, calculate } from "../proofs/calc";
import { broken } from "../steps/broken";
import { readExercise, solveExercise } from "../steps/read";
import { exerciseWays } from "./algebra";
import { binomialWays, drawsWays, stagesWays, tableWays } from "./chance";
import type { Way } from "./common";
import { extremumWays } from "./extremum";
import { calcWays, planeWays, triangleWays } from "./geometry";
import { progressionWays } from "./progression";

/** Every way that is offered is checked, says which one is shorter, and can be drawn. */
function sound(ways: Way[]) {
  for (const w of ways) { expect(w.verified, w.title).toBe(true); expect(w.compare).not.toBe(""); expect(broken({ steps: w.steps, question: w.compare }), w.title).toEqual([]); }
  return ways.map((w) => w.title);
}
const last = (w: Way) => w.steps[w.steps.length - 1].latex ?? "";
const exercise = (latex: string) => { const e = readExercise(latex); return exerciseWays(e, solveExercise(e)); };

describe("algebra and calculus", () => {
  it("solves a quadratic equation in more ways", () => {
    expect(sound(exercise("x^2-5x+6=0")).length).toBeGreaterThan(1);
    expect(sound(exercise("x^2-4x+1=0"))).toContain("השלמה לריבוע");
    expect(sound(exercise("x^2-4x+1=0"))).not.toContain("פירוק לגורמים");
    expect(sound(exercise("x^3=8"))).toEqual([]);
  });
  it("finds a limit by L'Hôpital", () => {
    expect(sound(exercise("\\lim_{x\\to 2}\\frac{x^2-4}{x-2}"))).toEqual(["כלל לופיטל"]);
  });
  it("finds the kind of an extremum by the second derivative", () => {
    for (const f of ["x^3-3x^2", "\\frac{x^2}{x-1}", "xe^{-x}", "\\frac{\\ln x}{x}", "x^4-4x^3"]) expect(sound(extremumWays(`f(x)=${f}`, null)), f).toEqual(["לפי הנגזרת השנייה"]);
  });
});

it("solves a progression by its middle term, or by jumps", () => {
  const ways = progressionWays("arith", "a_3=7; S_10=120", "a_20; S_15");
  expect(sound(ways)).toEqual(["לפי האיבר האמצעי"]);
  expect(last(ways[0])).toContain("255");
  expect(sound(progressionWays("geo", "a_2=6; a_5=48", "a_8"))).toEqual(["לפי המרחק בין האיברים"]);
  expect(progressionWays("arith", "a_1=3; d=4", "S_20")).toEqual([]);
});

describe("probability", () => {
  it("a tree becomes a table, and a table a tree", () => {
    const tree = { groups: [{ name: "בנים", p: "0.4", q: "0.3" }, { name: "בנות", p: "", q: "0.5" }], event: "משחקים", goal: "bayes" as const, which: 0 };
    expect(sound(stagesWays(tree, solveStages(tree)))).toEqual(["בעזרת טבלה"]);
    const table = { data: "P(A)=0.6, P(B|A)=0.5, P(B|A')=0.25", ask: "P(A|B)", independent: false };
    expect(sound(tableWays(table, solveTable(table)))).toEqual(["בעזרת עץ"]);
  });
  it("directly or by the complement", () => {
    const draws = { colours: [{ name: "אדומים", count: "5" }, { name: "כחולים", count: "3" }], draws: 3, back: false, goal: "least" as const, k: 1 };
    expect(sound(drawsWays(draws, solveDraws(draws))).length).toBe(1);
    const bin = { goal: "least" as const, n: "5", p: "0.3", k: "1", j: "", q: "0.9" };
    expect(sound(binomialWays(bin, solveBinomial(bin))).length).toBe(1);
  });
});

describe("geometry", () => {
  it.each([
    ["triangle", "AB=6, AC=8, BAC=60", "BC, ABC, S", 2], ["triangle", "BC=5, AC=7, A=40", "B", 2], ["line", "AB=5, BD=3, DC=4, B=60", "AC, CAD", 2],
    ["bisector", "AB=4a, AC=6a, BC=8a", "AD", 1], ["median", "AB=6, BC=10, B=50", "AD", 1], ["cyclic", "AB=3, BC=5, CD=6, AD=4", "AC, R", 1],
    ["parallelogram", "AB=8, BC=5, B=110", "AC, S", 1], ["trapezoid", "AB=10, AD=5, A=65, CD=4", "AC, BC", 1],
  ] as const)("%s %s", (shape, data, target, n) => {
    const ask = { shape, data, target, obtuse: false };
    expect(sound(planeWays(ask, solvePlane(ask))).length).toBeGreaterThanOrEqual(n);
  });
  it("the triangle solver", () => {
    for (const g of [{ a: 7, b: 5, c: 8 }, { a: 5, b: 8, C: 60 }, { a: 5, B: 50, C: 60 }, { a: 5, b: 7, A: 40 }]) for (const second of [false, "A" in g]) sound(triangleWays(g, triangleSteps(g), second));
  });
  it("every example of a calculation by a theorem", () => {
    let found = 0;
    for (const c of CALCS) for (const [, data, target] of c.examples) found += sound(calcWays(c.id, data, target, calculate(c.id, data, target))).length;
    expect(found).toBeGreaterThan(6);
    expect(sound(calcWays("bisector", "AB=6, AC=8, BC=7", "AD", calculate("bisector", "AB=6, AC=8, BC=7", "AD")))).toEqual(["לפי משפט הקוסינוסים", "עם מערכת צירים"]);
  });
});
