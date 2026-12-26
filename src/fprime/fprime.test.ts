import { describe, expect, it } from "vitest";
import { byAreas } from "./areas";
import { conclude, type PrimeAsk } from "./conclude";
import { move, readMove, type MoveAsk } from "./transform";
import { shapeOf } from "./shape";

const values = (xs: readonly { value: number }[]) => xs.map((x) => Math.round(x.value * 1e6) / 1e6 + 0);
const ask = (p: Partial<PrimeAsk>): PrimeAsk => ({ way: "points", formula: "", zeros: "", turns: "", positive: true, through: "", ...p });
const text = (s: { steps: { why?: string; latex?: string; text?: string }[] }) => s.steps.map((x) => `${x.why ?? ""} ${x.latex ?? ""} ${x.text ?? ""}`).join("\n");

describe("what the derivative says about f", () => {
  it.each([
    [String.raw`f'(x)=3x^2-12x+9`, [1], [3], [], [2]],
    [String.raw`f'(x)=x^2(x-3)`, [], [3], [0], [0, 2]],
    [String.raw`f'(x)=\frac{x-2}{x}`, [], [2], [], []],
    [String.raw`f'(x)=(x-1)e^x`, [], [1], [], [0]],
    [String.raw`f'(x)=4-x^2`, [2], [-2], [], [0]],
    [String.raw`f'(x)=5`, [], [], [], []],
  ] as [string, number[], number[], number[], number[]][])("reads %s", (formula, max, min, saddles, bends) => {
    if (formula.endsWith("=5")) return expect(() => conclude(ask({ way: "formula", formula }))).toThrow();
    const s = conclude(ask({ way: "formula", formula }));
    expect(s.verified).toBe(true);
    expect([values(s.facts.max), values(s.facts.min), values(s.facts.saddles), values(s.facts.bends)]).toEqual([max, min, saddles, bends]);
    expect(JSON.stringify([s.given, s.sketch])).not.toMatch(/null|NaN/);
  });
  it("finds f from a point on it", () => {
    const s = conclude(ask({ way: "formula", formula: "f'(x)=3x^2-12x+9", through: "(0, 2)" }));
    expect(text(s)).toContain("f(x)=x^{3}-6 x^{2}+9 x+2");
    expect(s.verified).toBe(true);
    expect(s.note).toBeUndefined();
  });
  it("reads a graph without a formula", () => {
    const s = conclude(ask({ zeros: "-2, 1, 4", turns: "(-1, 3), (2.5, -4)", through: "(1,5)" }));
    expect([values(s.facts.max), values(s.facts.min), values(s.facts.bends)]).toEqual([[1], [-2, 4], [-1, 2.5]]);
    expect(text(s)).toContain("x<-1");
    const t = conclude(ask({ zeros: "-1", turns: "(1, 4), (3, 0)" }));
    expect([values(t.facts.min), values(t.facts.saddles), values(t.facts.bends)]).toEqual([[-1], [3], [1, 3]]);
  });
  it("only zeros: the first sign decides, and the inflections stay unknown", () => {
    const [a, b] = [true, false].map((positive) => conclude(ask({ zeros: "0, 3", positive })));
    expect([values(a.facts.max), values(b.facts.max)]).toEqual([[0], [3]]);
    expect(a.facts.bends).toEqual([]);
    expect(text(a)).toContain("המקום המדויק לא ידוע");
  });
  it("the curve through the points really turns only there", () => {
    const s = shapeOf("-2, 1, 4", "(-1, 3), (2.5, -4)", true);
    const xs = Array.from({ length: 800 }, (_, i) => s.left + ((s.right - s.left) * i) / 799);
    const turns = xs.slice(1, -1).filter((x, i) => (s.value(x) - s.value(xs[i])) * (s.value(xs[i + 2]) - s.value(x)) < 0);
    expect(turns).toHaveLength(2);
    for (const z of [-2, 1, 4]) expect(s.value(z)).toBeCloseTo(0);
  });
  it("says what is impossible in the data", () => {
    expect(() => conclude(ask({ turns: "(1,4), (3,-1)" }))).toThrow("חייבת להיות נקודת אפס");
    expect(() => conclude(ask({ zeros: "0, 1", turns: "(5, 2)" }))).toThrow("חייבת להיות נקודת קיצון");
    expect(() => conclude(ask({}))).toThrow("לפחות");
    expect(() => conclude(ask({ zeros: "0", turns: "(1, 2), (3, 4)" }))).toThrow("לא יכולה להיות נקודת קיצון");
  });
});

describe("areas under the derivative", () => {
  it("finds the values of f", () => {
    const s = byAreas({ xs: "0,2,5", values: "5,?,?", areas: "4,9", signs: "-+" });
    expect([s.values, s.areas, s.verified]).toEqual([[5, 1, 10], [4, 9], true]);
  });
  it("finds the areas, and goes back from a value in the middle", () => {
    expect(byAreas({ xs: "-1,1,3", values: "2,6,1", areas: "", signs: "" }).areas).toEqual([4, 5]);
    expect(byAreas({ xs: "0,3,4", values: "?,7,?", areas: "5,2", signs: "+ -" }).values).toEqual([2, 7, 5]);
  });
  it("refuses data that contradict or aren't enough", () => {
    expect(() => byAreas({ xs: "0,2", values: "1,4", areas: "5", signs: "+" })).toThrow("סותרים");
    expect(() => byAreas({ xs: "0,2", values: "1,?", areas: "5", signs: "" })).toThrow("חסר סימן");
    expect(() => byAreas({ xs: "0,2,3", values: "1,?,?", areas: "5,?", signs: "+-" })).toThrow("חסרים נתונים");
  });
});

describe("moved and stretched graphs", () => {
  const M = (g: string, p: Partial<MoveAsk> = {}) => move({ way: "points", formula: "", max: "(1,4)", min: "(3,-2)", bends: "", zeros: "", verticals: "", levels: "", g, ...p });
  it.each([
    ["f(x-3)+1", [[4, 5, "max"], [6, -1, "min"]]],
    ["-2f(2x)", [[0.5, -8, "min"], [1.5, 4, "max"]]],
    ["f(-x)", [[-1, 4, "max"], [-3, -2, "min"]]],
    ["3-f(x+1)", [[0, -1, "min"], [2, 5, "max"]]],
    ["3-2f(2x+4)", [[-1.5, -5, "min"], [-0.5, 7, "max"]]],
  ] as [string, [number, number, string][]][])("%s", (g, want) => {
    const s = M(g);
    expect(s.points.map((q) => [...q.to, q.now])).toEqual(want);
    expect(s.verified).toBe(true);
  });
  it("works from a formula, and moves the asymptote", () => {
    const s = M("f(x+2)-1", { way: "formula", formula: String.raw`f(x)=\frac{x^2+1}{x-1}` });
    expect(s.verified).toBe(true);
    expect(text(s)).toContain("x=1\\ \\to\\ x=-1");
  });
  it("reads only a linear inside", () => {
    expect(readMove("0.5f(3-2x)+1")).toMatchObject({ k: 0.5, m: -2, p: 3, c: 1 });
    expect(() => readMove("f(x^2)")).toThrow("ממעלה ראשונה");
    expect(() => readMove("x+1")).toThrow("בעזרת f");
  });
});
