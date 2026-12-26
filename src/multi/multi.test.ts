import { describe, expect, it } from "vitest";
import { evaluate, substitute, variable } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { readSide, type Region } from "../stats/region";
import type { Step } from "../linalg/answers";
import { changeVariables, type Given } from "./change";
import { partial, readConstraint, readSurface } from "./common";
import { asPolar, doubleIntegral, polarIntegral, swapSteps, type PolarRegion } from "./double";
import { criticalPoints, lagrange, partialSteps, pointSteps } from "./surface";
import { approximate } from "./taylor";

const r = String.raw;
/** Every formula of a solution can be drawn, and no Hebrew is left inside LaTeX without \text. */
function drawn(steps: Step[], name: string, long = /\d\.\d{6,}/) {
  expect(steps.length, name).toBeGreaterThan(0);
  for (const s of steps) {
    const latex = [s.latex, ...[s.text, s.why].flatMap((t) => (t ? mathFragments(parseParagraph(t)) : []))].filter((x): x is string => !!x);
    for (const l of latex) {
      expect(l, name).not.toMatch(/NaN|undefined|Infinity/);
      expect(l, name).not.toMatch(long);
      expect(() => latexToSvg(l, { fontSize: 20, color: "#000" }), `${name}: ${l}`).not.toThrow();
    }
  }
}
const near = (a: number, b: number) => Math.abs(a - b) < 1e-7 * (1 + Math.abs(b));

describe("derivatives", () => {
  it("agree with differences", () => {
    const h = 1e-5;
    for (const latex of ["x^3y^2-4xy+y", r`x^2\sin(xy)`, r`\frac{x}{x^2+y^2}`, r`\ln(x^2+3y)`, r`\sqrt{x^2+y^2}`, r`e^{-x^2-y^2}`, r`\arctan\frac{y}{x}`]) {
      const f = readSurface(latex);
      const env = { x: 0.7, y: 1.3 };
      expect(evaluate(partial(f, "x"), env), latex).toBeCloseTo((evaluate(f, { x: 0.7 + h, y: 1.3 }) - evaluate(f, { x: 0.7 - h, y: 1.3 })) / (2 * h), 5);
      expect(evaluate(partial(f, "y"), env), latex).toBeCloseTo((evaluate(f, { x: 0.7, y: 1.3 + h }) - evaluate(f, { x: 0.7, y: 1.3 - h })) / (2 * h), 5);
      drawn(partialSteps(f, ["x", "y"], true).steps, latex);
    }
  });
  it("a point: the gradient, the plane and a direction that is normalized", () => {
    const s = pointSteps(readSurface("x^2+3xy-y^2"), ["x", "y"], [1, 2], [3, 4]);
    drawn(s.steps, "point");
    // grad = (8, −1), u = (3/5, 4/5)
    expect(JSON.stringify(s.steps)).toMatch(/\\\\frac\{20\}\{5\}|=4/);
    drawn(pointSteps(readSurface("x^2+y^2+z^2", ["x", "y", "z"]), ["x", "y", "z"], [1, 2, 2], null).steps, "three variables");
  });
  it("reads f(x,y)=, z= and a constraint", () => {
    expect(evaluate(readSurface("f(x,y)=x+2y"), { x: 1, y: 2 })).toBe(5);
    expect(evaluate(readSurface("z=xy"), { x: 3, y: 2 })).toBe(6);
    expect(readConstraint("x^2+y^2=5").c).toBe(5);
    expect(() => readSurface("x^2=y")).toThrow();
    expect(() => readConstraint("x+y")).toThrow();
  });
});

describe("critical points", () => {
  const kinds = (latex: string) => criticalPoints(readSurface(latex)).points.map((p) => `${Number(p.x.value.toFixed(4))},${Number(p.y.value.toFixed(4))} ${p.kind}`);
  it("are found and classified", () => {
    expect(kinds("x^3+y^3-3xy")).toEqual(["0,0 saddle", "1,1 min"]);
    expect(kinds("x^3+3xy^2-15x-12y")).toEqual(["-2,-1 max", "-1,-2 saddle", "1,2 saddle", "2,1 min"]);
    expect(kinds("xy(3-x-y)")).toEqual(["0,0 saddle", "0,3 saddle", "1,1 max", "3,0 saddle"]);
    expect(kinds("x^4+y^4-4xy")).toEqual(["-1,-1 min", "0,0 saddle", "1,1 min"]);
    expect(kinds(r`(x^2+y^2)e^{-x}`)).toEqual(["0,0 min", "2,0 saddle"]);
  });
  it("D = 0 is decided only when it can be", () => {
    expect(kinds("x^4+y^4")).toEqual(["0,0 min"]);
    expect(kinds("x^3+y^2")).toEqual(["0,0 saddle"]);
    expect(kinds("y^2-3x^2y+2x^4")).toEqual(["0,0 saddle"]);
  });
  it("a point where f isn't defined isn't one", () => {
    expect(criticalPoints(readSurface(r`xy\ln(x^2+y^2)`)).points.some((p) => Math.abs(p.x.value) + Math.abs(p.y.value) < 1e-6)).toBe(false);
  });
  it("the steps can be drawn", () => {
    for (const f of ["x^3+y^3-3xy", "xy(3-x-y)", r`(x^2+y^2)e^{-x}`, "x^2+xy+y^2-3x", "y^2-3x^2y+2x^4"]) drawn(criticalPoints(readSurface(f)).steps, f);
  });
});

describe("Lagrange", () => {
  const solve = (f: string, g: string, whole = false) => { const c = readConstraint(g); return lagrange(readSurface(f), c.g, c.c, whole); };
  it("agrees with walking along the constraint", () => {
    const cases: [string, string, (t: number) => [number, number]][] = [
      ["x+2y", "x^2+y^2=5", (t) => [Math.sqrt(5) * Math.cos(t), Math.sqrt(5) * Math.sin(t)]],
      ["xy", r`\frac{x^2}{8}+\frac{y^2}{2}=1`, (t) => [Math.sqrt(8) * Math.cos(t), Math.SQRT2 * Math.sin(t)]],
      ["x^2-y^2", "x^2+y^2=1", (t) => [Math.cos(t), Math.sin(t)]],
    ];
    for (const [f, g, walk] of cases) {
      const s = solve(f, g);
      const e = readSurface(f);
      const values = Array.from({ length: 20001 }, (_, i) => { const [x, y] = walk((2 * Math.PI * i) / 20000); return evaluate(e, { x, y }); });
      expect(s.verified, f).toBe(true);
      expect(s.max, f).toBeCloseTo(Math.max(...values), 5);
      expect(s.min, f).toBeCloseTo(Math.min(...values), 5);
      drawn(s.steps, f);
    }
  });
  it("on a whole region it also looks inside", () => {
    const s = solve("x^2+2y^2-x", "x^2+y^2=1", true);
    expect(s.min).toBeCloseTo(-0.25);
    expect(s.max).toBeCloseTo(2.25);
    drawn(s.steps, "disk");
  });
  it("an unbounded constraint has no maximum by comparison", () => {
    const s = solve("x^2+y^2", "xy=1");
    expect(s.min).toBeCloseTo(2);
    expect(s.max).toBeNull();
  });
});

const region = (outer: "x" | "y", a: number, b: number, low: string, high: string): Region => ({ outer, a, b, low: readSide(low, "low", outer), high: readSide(high, "high", outer) });
describe("double integrals", () => {
  it("give the exact value, in the order that works", () => {
    const cases: [string, Region, number][] = [
      ["x^2+y^2", region("x", 0, 1, "x^2", "x"), 3 / 35],
      ["x+2y", region("x", 0, 2, "0", "2-x"), 4],
      ["e^{y^2}", region("x", 0, 1, "x", "1"), (Math.E - 1) / 2],
      ["y", region("y", 0, 1, "y^2", "2-y"), 5 / 12],
      ["x^2+y^2", region("x", -2, 2, "-√(4-x^2)", "√(4-x^2)"), 8 * Math.PI],
      [r`\sin(x+y)`, region("x", 0, Math.PI / 2, "0", "π/2"), 2],
    ];
    for (const [f, R, value] of cases) {
      const s = doubleIntegral(readSurface(f), R, "auto");
      expect(s.verified, f).toBe(true);
      expect(near(s.value, value), `${f}: ${s.value}`).toBe(true);
      drawn(s.steps, f);
    }
  });
  it("both orders agree", () => {
    for (const R of [region("x", 0, 1, "x^2", "x"), region("y", 0, 1, "y^2", "2-y"), region("x", 0, Math.PI, "0", "sin x")]) {
      const [given, other] = (["given", "other"] as const).map((o) => doubleIntegral(readSurface("xy+1"), R, o));
      expect(given.value).toBeCloseTo(other.value, 6);
      drawn(swapSteps(R), "swap");
    }
  });
  it("says so when no exact value was found", () => {
    const s = doubleIntegral(readSurface(r`e^{x^2y^2}`), region("x", 0, 1, "0", "1"), "auto");
    expect(s.verified).toBe(false);
    expect(s.value).toBeCloseTo(1.1351, 3); // Σ 1/(n!(2n+1)²)
  });
});

describe("polar", () => {
  const P = (a: number, b: number, low: string, high: string): PolarRegion => ({ a, b, low: readSide(low, "low", "θ"), high: readSide(high, "high", "θ") });
  it("gives the known values", () => {
    const pi = Math.PI;
    const cases: [string, PolarRegion, number][] = [
      ["e^{-x^2-y^2}", P(0, 2 * pi, "0", "2"), pi * (1 - Math.exp(-4))],
      ["e^{-x^2-y^2}", P(0, 2 * pi, "0", "∞"), pi],
      ["xy", P(0, pi / 2, "0", "1"), 1 / 8],
      ["1", P(-pi / 2, pi / 2, "0", "2cosθ"), pi],
      ["1", P(0, 2 * pi, "0", "1+cosθ"), 1.5 * pi],
      [r`\ln(x^2+y^2)`, P(0, 2 * pi, "1", "2"), 2 * pi * (4 * Math.log(2) - 1.5)],
    ];
    for (const [f, region, value] of cases) {
      const s = polarIntegral(readSurface(f), region);
      expect(s.verified, f).toBe(true);
      expect(near(s.value, value), `${f}: ${s.value} ${value}`).toBe(true);
      drawn(s.steps, f);
    }
  });
  it("recognizes a disk", () => {
    const D = asPolar(region("x", -2, 2, "-√(4-x^2)", "√(4-x^2)"));
    expect(D).not.toBeNull();
    expect(D!.b - D!.a).toBeCloseTo(2 * Math.PI);
    expect(asPolar(region("x", 0, 1, "x^2", "x"))).toBeNull();
  });
});

describe("any change of variables", () => {
  const side = (latex: string, given: Given) => (given === "uv" ? readSurface(latex) : substitute(substitute(readSurface(latex, ["u", "v"]), "u", variable("x")), "v", variable("y")));
  const change = (f: string, given: Given, a: string, b: string, D: string) => changeVariables(readSurface(f), given, side(a, given), side(b, given), D);
  it("gives the known values", () => {
    const pi = Math.PI;
    const cases: [string, Given, string, string, string, number][] = [
      ["(x+y)^2", "uv", "x+y", "x-y", "0≤x+y≤2, 0≤x-y≤1", 4 / 3],
      [r`e^{\frac{y-x}{y+x}}`, "uv", "y-x", "y+x", "x≥0, y≥0, x+y≤2", Math.E - 1 / Math.E],
      ["x^2y^2", "uv", "xy", r`\frac{y}{x}`, "1≤xy≤2, 1≤y/x≤4, x>0", (7 * Math.log(2)) / 3],
      ["x^2+y^2", "uv", "x^2-y^2", "xy", "1≤x²-y²≤4, 1≤xy≤2, x>0", 1.5],
      ["x^2", "xy", "2u", "3v", "x²/4+y²/9≤1", 6 * pi],
      ["x", "xy", "u-v", "u+v", "0≤u≤1, 0≤v≤2", -2],
      ["1", "uv", r`\frac{y}{x^2}`, r`\frac{x}{y^2}`, "1≤y/x^2≤2, 1≤x/y^2≤3", 1 / 9],
    ];
    for (const [f, given, a, b, D, value] of cases) {
      const s = change(f, given, a, b, D);
      expect(s.verified, f).toBe(true);
      expect(near(s.value, value), `${f}: ${s.value} ${value}`).toBe(true);
      expect(s.picture.length, f).toBeGreaterThan(0);
      drawn(s.steps, f);
    }
  });
  it("writes the region again, and says which condition adds nothing", () => {
    const text = JSON.stringify(change("x^2+y^2", "uv", "x^2-y^2", "xy", "1≤x²-y²≤4, 1≤xy≤2, x>0").steps);
    expect(text).toContain("לא מוסיף גבול חדש");
    expect(text).toContain("מצטמצמים");
  });
  it("refuses what isn't a change of variables", () => {
    expect(() => change("1", "uv", "x+y", "2x+2y", "0≤x≤1, 0≤y≤1")).toThrow("היעקוביאן הוא אפס");
    expect(() => change("1", "uv", "x^2", "y", "-1≤x≤1, 0≤y≤1")).toThrow("מחליף סימן");
    expect(() => change("x^2y^2", "uv", "xy", r`\frac{y}{x}`, "1≤xy≤2, 1≤y/x≤4")).toThrow("לא חד־חד־ערכית");
  });
});

describe("approximation and Taylor", () => {
  // the digits after the fourth are the point here
  const MANY = /\d\.\d{10,}/;
  const two = (f: string, at: number[], target: number[] | null, order: 1 | 2) => { const s = approximate(readSurface(f), ["x", "y"], at, target, order); drawn(s.steps, f, MANY); expect(s.verified, f).toBe(true); return s; };
  it("replaces the function by its tangent plane, with a bound that holds", () => {
    const s = two(r`\sqrt{x^2+y^2}`, [3, 4], [3.02, 3.99], 1);
    expect(s.value).toBeCloseTo(5.004, 10);
    expect(s.bound).toBeGreaterThan(Math.abs(s.real! - s.value!));
    expect(s.bound).toBeLessThan(1e-4);
    const p = two("x^y", [1, 2], [1.04, 2.02], 1);
    expect(p.value).toBeCloseTo(1.08, 10);
    expect(p.bound).toBeGreaterThan(Math.abs(p.real! - p.value!));
  });
  it("adds the part of order 2", () => {
    expect(two(r`e^x\cos y`, [0, 0], [0.1, 0.2], 2).value).toBeCloseTo(1.085, 10);
    expect(two(r`\frac{x}{y}`, [2, 1], [2.1, 0.9], 2).value).toBeCloseTo(2.33, 10);
    const s = two(r`\ln(1+x+2y)`, [0, 0], null, 2);
    expect(evaluate(s.polynomial, { x: 0.3, y: 0.1 })).toBeCloseTo(0.5 - 0.125, 10);
    expect(s.value).toBeNull();
  });
  it("works with three variables, and refuses a corner", () => {
    const s = approximate(readSurface("xyz", ["x", "y", "z"]), ["x", "y", "z"], [1, 2, 3], [1.1, 2.1, 2.9], 1);
    drawn(s.steps, "xyz", MANY);
    expect(s.value).toBeCloseTo(6.7, 10);
    expect(() => two(r`\sqrt{x^2+y^2}`, [0, 0], null, 1)).toThrow("אין קירוב לינארי");
  });
});
