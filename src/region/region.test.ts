import { describe, expect, it } from "vitest";
import { drawSim, SIMS } from "../sim";
import { broken } from "../steps/broken";
import { solverFor } from "../steps/read";
import { drawRegion, seedOf } from "./picture";
import { fromBoard, readGoal, readRegion } from "./read";
import { regionOf } from "./shape";
import { areaOf, describeRegion, extremes, limits, zonesOf, type Answer } from "./solve";

const r = String.raw;
const region = (text: string) => regionOf(readRegion(text.split(";")));
const fine = <T extends Answer>(s: T) => {
  expect(s.verified).toBe(true);
  expect(broken(s)).toEqual([]);
  return s;
};
const at = (s: Answer) => s.points.map((n) => [n.p.x.value, n.p.y.value].map((v) => Number(v.toFixed(6))));

describe("reading inequalities", () => {
  it("reads them the way they are typed, a chain too", () => {
    expect(readRegion(["0≤x≤3", "y>=x^2, y<√x"]).filter((c) => !c.hidden).map((c) => c.latex.replace(/\s/g, ""))).toEqual([r`0\lex`, r`x\le3`, r`y\gex^{2}`, r`y<\sqrt{x}`]);
  });
  it("adds what a root needs", () => {
    expect(readRegion(["y≥√x"]).filter((c) => c.hidden)).toHaveLength(1);
    expect(readRegion(["y≥√x", "x≥0"]).filter((c) => c.hidden)).toHaveLength(0);
  });
  it("says what is wrong", () => {
    expect(() => readRegion(["x+y=2"])).toThrow("משוואה");
    expect(() => readRegion([""])).toThrow("לפחות");
    expect(() => readGoal("x^2+y")).toThrow("ax+by");
  });
  it("takes a system from the board, and opens this tool for it", () => {
    const latex = r`\begin{cases}x+2y\le4\\y\ge x^{2}\end{cases}`;
    expect(fromBoard(latex)).toEqual(["x+2y≤4", "y≥x²"]);
    expect(solverFor(latex)).toBe("region");
    expect(solverFor("x^2<4")).toBe("steps");
    expect(solverFor(r`\begin{cases}x+2y=4\\y=x^{2}\end{cases}`)).toBe("steps");
  });
});

describe("the corners", () => {
  it("keeps only the points that belong to the region", () => {
    const s = fine(describeRegion(region("x+2y≤8;3x+y≤9;x≥0;y≥0")));
    expect(at(s)).toEqual([[0, 0], [3, 0], [2, 3], [0, 4]]);
    expect(s.steps.some((x) => x.text?.includes("אינן פינות"))).toBe(true);
  });
  it("writes a corner of a parabola with its root", () => {
    expect(fine(describeRegion(region("x+2y≤4;y≥x²"))).answer).toContain(r`\frac{17+\sqrt{33}}{8}`);
  });
  it("knows an empty region, one without corners and one that never ends", () => {
    expect(describeRegion(region("x+y≤1;x+y≥3")).answer).toBe("התחום ריק");
    expect(describeRegion(region("x²+y²≤9")).answer).toBe("אין לתחום פינות");
    expect(region("x+y≥2;x≥0;y≥0").bounded).toBe(false);
    expect(region("0≤y≤1").bounded).toBe(false);
  });
});

describe("the greatest and the least value", () => {
  it.each<[string, string, number | undefined, number | undefined]>([
    ["x+2y≤8;3x+y≤9;x≥0;y≥0", "3x+4y", 18, 0],
    ["x²+y²≤9;y≥0", "x+y", 3 * Math.SQRT2, -3],
    ["(x-1)²+(y-2)²≤4", "3x+4y", 21, 1],
    ["x+2y≤4;y≥x²", "2x+y", (13 + 3 * Math.sqrt(33)) / 8, -1],
    ["y≤√x;y≥0;x≤4", "x-2y", 4, -1],
    ["x+y≥2;x≥0;y≥0", "x+3y", undefined, 2],
    ["y≥x²", "x-y", 0.25, undefined],
    ["0≤x≤2;0≤y≤3;x+y<4", "x+y", undefined, 0],
    ["x+y≤2", "x+y", 2, undefined],
    ["y≥\\frac{1}{x};x≤3;y≤2;x>0", "x+y", 5, 2],
  ])("%s, P = %s", (rows, goal, max, min) => {
    const s = fine(extremes(region(rows), readGoal(goal)));
    if (max === undefined) expect(s.max).toBeUndefined(); else expect(s.max).toBeCloseTo(max, 9);
    if (min === undefined) expect(s.min).toBeUndefined(); else expect(s.min).toBeCloseTo(min, 9);
  });
  it("says when a whole side is the answer, and only then", () => {
    const has = (rows: string, goal: string) => extremes(region(rows), readGoal(goal)).steps.some((x) => x.text?.includes("בכל הקטע"));
    expect(has("x+y≤4;x≤3;y≤3;x≥0;y≥0", "x+y")).toBe(true);
    expect(has("(x-1)²+(y-2)²≤4", "3x+4y")).toBe(false);
  });
});

describe("the limits of a double integral", () => {
  it.each<[string, number]>([["x+2y≤8;3x+y≤9;x≥0;y≥0", 8.5], ["y≥x²;y≤x+2", 4.5], ["(x-1)²+(y-2)²≤4", 4 * Math.PI], [r`\frac{x^2}{4}+y²≤1;y≥x`, Math.PI], ["y≥e^x;y≤3;x≥0", 3 * Math.log(3) - 2]])("%s has the same area in both orders", (rows, area) => {
    const R = region(rows);
    for (const v of ["x", "y"] as const) expect(areaOf(zonesOf(R, v)!, v)).toBeCloseTo(area, 6);
    fine(limits(R, ""));
  });
  it("splits only where the edge changes, and calculates", () => {
    expect(zonesOf(region("y≥x²;y≤x+2"), "x")).toHaveLength(1);
    expect(zonesOf(region("y≥x²;y≤x+2"), "y")).toHaveLength(2);
    expect(fine(limits(region("y≤√x;y≥0;x≤4"), "xy")).answer).toContain(r`=\frac{32}{3}`);
  });
});

describe("the drawings", () => {
  it("shades the region, and gives Desmos one condition", () => {
    const R = region("x+2y≤4;y>x²");
    const s = describeRegion(R);
    expect(drawRegion(R, s).filter((x) => "fillStyle" in x && x.opacity === 60)).toHaveLength(1);
    const seed = seedOf(R);
    expect(seed.expressions[0].latex).toMatch(/^\\min.*>0$/);
    expect(seed.expressions.filter((e) => e.dashed)).toHaveLength(1);
  });
  it("moves the line until it touches for the last time", () => {
    const facts = (k: number, more = {}) => Object.fromEntries(drawSim("objective", { k, ...more } as never, ["*"]).view.facts.map((f) => [f.id, f.value]));
    expect(facts(18)).toMatchObject({ k: "18", meets: "נוגע בפעם האחרונה", max: "18", min: "0" });
    expect(facts(8).meets).toBe("חותך את התחום");
    expect(facts(20.5).meets).toBe("לא נוגע בתחום");
    expect(facts(3, { rows: "x+y≥2; x≥0; y≥0", goal: "x+2y" }).max).toBe("אין");
    let s = SIMS.objective.start!(SIMS.objective.initial);
    for (let i = 0; i < 400; i++) s = SIMS.objective.step(s, 0.05).state;
    expect(facts(s.k as number).meets).toBe("לא נוגע בתחום");
  });
});
