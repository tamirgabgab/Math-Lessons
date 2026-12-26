import { describe, expect, it } from "vitest";
import { solveBasis, type BasisInput } from "./basis";
import * as c from "./coords";
import { drawScene } from "./scene";
import { solveSolid, THIRDS, type SolidInput, type SolidKind } from "./solid";
import { readLine, readPlane } from "./space";

const r = String.raw;
const all = (steps: { latex?: string; text?: string; why?: string }[]) => steps.map((s) => `${s.why ?? ""} ${s.latex ?? s.text}`).join("\n");

describe("reading", () => {
  it("reads a line and a plane in each form", () => {
    expect(readLine("(1,0,2)+t(2,1,-1)", "")).toEqual({ p: [1, 0, 2], u: [2, 1, -1] });
    expect(readLine("(1,0,2) (5,2,0)", "").u).toEqual([2, 1, -1]);
    expect(readPlane("2x-y+2z=6", "")).toEqual({ n: [2, -1, 2], d: -6 });
    expect(readPlane("(1,0,0) (0,2,0) (0,0,3)", "")).toMatchObject({ n: [6, 3, 2], d: -6 });
  });
  it("explains what is wrong", () => {
    for (const f of [() => readLine("(1,2,3)", "הישר"), () => readLine("(1,2,3)+t(0,0,0)", "הישר"), () => readPlane("x^2+y=1", "המישור"), () => readPlane("xy=1", "המישור"), () => readPlane("5=5", "המישור"), () => c.planeOfPoints("0,0,0", "1,1,1", "2,2,2"), () => c.lineThrough("1,2", "3,4,5")]) expect(f).toThrow(/[א-ת]/);
  });
});

describe("coordinates", () => {
  const cases: [string, () => ReturnType<typeof c.triangle>, string][] = [
    ["a line with a point on it", () => c.lineThrough("1,2,3", "3,6,-1", "2,4,1"), r`C\in\ell`],
    ["a line without it", () => c.lineThrough("1,2,3", "3,6,-1", "2,4,2"), r`C\notin\ell`],
    ["a point and a line", () => c.pointLine("1,2,3", "(1,0,2)+t(2,1,-1)"), r`d=\frac{\sqrt{174}}{6}`],
    ["a point on the line", () => c.pointLine("3,1,1", "(1,0,2)+t(2,1,-1)"), "d=0"],
    ["a triangle", () => c.triangle("1,0,0", "0,2,0", "0,0,3"), r`S=\frac{7}{2}`],
    ["three points", () => c.planeOfPoints("1,0,0", "0,2,0", "0,0,3"), "6 x+3 y+2 z-6=0"],
    ["perpendicular to a line", () => c.planeOfNormal("1,2,3", "line", "(1,0,2)+t(2,1,-1)"), "2 x+y-z-1=0"],
    ["parallel to a plane", () => c.planeOfNormal("1,1,1", "plane", "2x-y+2z=6"), "2 x-y+2 z-3=0"],
    ["a point and a plane", () => c.pointToPlane("3,1,5", "2x-y+2z=6"), r`d=3,\ H=\left(1,\ 2,\ 3\right),\ P'=\left(-1,\ 3,\ 1\right)`],
    ["lines that meet", () => c.twoLines("(1,0,2)+t(2,1,-1)", "(3,1,1)+s(1,-1,2)"), r`\left(3,\ 1,\ 1\right)`],
    ["skew lines", () => c.twoLines("(1,0,2)+t(2,1,-1)", "(0,1,1)+s(1,-1,2)"), r`d=\frac{3 \sqrt{35}}{35}`],
    ["parallel lines", () => c.twoLines("(1,0,2)+t(2,1,-1)", "(3,1,5)+s(-4,-2,2)"), r`\parallel`],
    ["the same line", () => c.twoLines("(1,0,2)+t(2,1,-1)", "(3,1,1)+s(-4,-2,2)"), "מתלכדים"],
    ["a line that cuts a plane", () => c.lineAndPlane("(1,0,2)+t(2,1,-1)", "x+y+2z=9"), r`P=\left(9,\ 4,\ -2\right)`],
    ["a line parallel to a plane", () => c.lineAndPlane("(1,0,2)+t(2,1,-1)", "x-y+z=9"), r`d=2 \sqrt{3}`],
    ["a line in a plane", () => c.lineAndPlane("(1,0,2)+t(2,1,-1)", "x-y+z=3"), r`\subset`],
    ["a plane from three points", () => c.lineAndPlane("(0,0,0)+t(1,1,1)", "(1,0,0) (0,2,0) (0,0,3)"), r`\frac{6}{11}`],
    ["two planes", () => c.twoPlanes("x+y+z=6", "2x-y+2z=3"), r`+t\left(-1,\ 0,\ 1\right)`],
    ["planes whose line is flat", () => c.twoPlanes("z=2", "x+z=5"), r`\alpha=45^{\circ}`],
    ["parallel planes", () => c.twoPlanes("x-2y+2z=6", "2x-4y+4z=3"), r`d=\frac{3}{2}`],
  ];
  it.each(cases)("%s", (_, run, answer) => {
    const a = run();
    expect(a.answer).toContain(answer);
    expect(a.verified).toBe(true);
    expect(all(a.steps)).not.toMatch(/\+-|NaN|undefined/);
    expect(drawScene(a.scene).length).toBeGreaterThan(6);
  });
  it("draws finite coordinates", () => {
    for (const [, run] of cases) for (const s of drawScene(run().scene)) expect(Number.isFinite(s.x) && Number.isFinite(s.y)).toBe(true);
  });
});

describe("solids", () => {
  const solve = (x: Partial<SolidInput>) => solveSolid({ kind: "box", base: [3, 4], third: "height", value: 12, unit: "", angles: true, areas: true, volume: true, ...x });
  it.each<[string, Partial<SolidInput>, string]>([
    ["a box", {}, r`AC'=13`],
    ["a box in a", { base: [1, 1], third: "diagonalAngle", value: 45, unit: "a" }, r`AC'=2a`],
    ["a square pyramid", { kind: "pyramid4", base: [6, 6], third: "edge", value: 5 }, r`V=12 \sqrt{7}`],
    ["a pyramid on a triangle", { kind: "pyramid3", base: [6], third: "height", value: 4 }, r`V=12 \sqrt{3}`],
    ["a prism", { kind: "prism", base: [5, 8, 60], third: "diagonalAngle", value: 45 }, r`V=50 \sqrt{3}`],
    ["a cone", { kind: "cone", base: [3], third: "slant", value: 5 }, r`V=12\pi`],
    ["a cone in a", { kind: "cone", base: [1], third: "slantAngle", value: 60, unit: "a" }, r`=2\pi a^{2}`],
  ])("%s", (_, input, answer) => {
    const a = solve(input);
    expect(a.answer).toContain(answer);
    expect(a.verified).toBe(true);
  });
  it("gives the same solid from every kind of data", () => {
    const base: Record<SolidKind, number[]> = { box: [3, 4], pyramid4: [6, 8], pyramid3: [6], prism: [5, 8, 70], cone: [3] };
    for (const kind of Object.keys(base) as SolidKind[]) for (const [third] of THIRDS[kind]) {
      const a = solve({ kind, base: base[kind], third, value: third.endsWith("ngle") ? 52 : 11 });
      expect(a.verified, `${kind} ${third}`).toBe(true);
      expect(a.drawing.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y))).toBe(true);
    }
  });
  it("refuses a solid that can't exist", () => {
    expect(() => solve({ kind: "pyramid4", base: [6, 6], third: "edge", value: 3 })).toThrow("אין גוף כזה");
    expect(() => solve({ kind: "cone", base: [3], third: "slantAngle", value: 90 })).toThrow("90");
    expect(() => solve({ base: [-1, 2] })).toThrow("חיוביים");
  });
});

describe("vectors in a solid", () => {
  const solve = (x: Partial<BasisInput>) => solveBasis({ frame: "box", points: "M=BC 1:2; N=C'D'", first: "MN", second: "AC'", lengths: [2, 3, 4], angles: [90, 90, 90], ...x });
  it("writes a vector with u, v, w and finds lengths and an angle", () => {
    const a = solve({});
    expect(a.answer).toContain(r`-\frac{1}{2}\underline{u}+\frac{2}{3}\underline{v}+\underline{w}`);
    expect(a.answer).toContain(r`MN=\sqrt{21}`);
    expect(a.verified).toBe(true);
  });
  it("knows the medians and angles that aren't right", () => {
    const a = solve({ frame: "pyramid", points: "M=SC; G=SAB", first: "BM", second: "AG", lengths: [2, 2, 2], angles: [90, 60, 60] });
    expect(a.answer).toContain(r`BM=\sqrt{3}`);
    expect(a.verified).toBe(true);
  });
  it("finds t from a right angle", () => {
    const a = solve({ frame: "tetra", points: "M=BC t", first: "AM", second: "BC", angles: [60, 90, 90] });
    expect(a.answer).toContain(r`t=\frac{1}{7}`);
    expect(a.verified).toBe(true);
  });
  it("notices parallel vectors", () => {
    expect(all(solve({ frame: "prism", points: "M=BC; N=B'C'", second: "AA'", lengths: null }).steps)).toContain(r`MN\parallel AA'`);
  });
  it("explains what is wrong", () => {
    for (const bad of [{ points: "M=XY" }, { points: "A=BC" }, { points: "M BC" }, { points: "M=BC 0:0" }, { first: "MMM" }, { first: "M" }, { second: "NN" }, { angles: [30, 30, 90] as const }, { points: "M=BC t; N=C'D'", second: "" }]) expect(() => solve(bad), JSON.stringify(bad)).toThrow(/[א-ת]/);
  });
});
