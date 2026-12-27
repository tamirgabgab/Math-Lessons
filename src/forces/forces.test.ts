import { describe, expect, it } from "vitest";
import { outline } from "../board/ink";
import type { Point } from "../board/placement";
import { latexName, plainName } from "../math/names";
import { angleOf, defaultAxes, equations, markedSurface, partName, plan, ropeAt, sameBody, simplified, snapped, split, surfaceAt, bodyAt, way, type Force, type ForceKind, type OnBoard, type Stroke } from "./forces";

const P = (x: number, y: number): Point => ({ x, y });
const line = (id: string, a: Point, b: Point): Stroke => ({ id, points: [a, b], closed: false });
const ring = (id: string, points: Point[]): Stroke => ({ id, points: [...points, points[0]], closed: true });
/** A block of 80×50 that lies on a slope through (0, 0), 200 up the slope. */
const block = (degrees: number): Stroke => {
  const [u, n] = [way(degrees), way(degrees > 90 ? degrees - 90 : degrees + 90)];
  const at = (x: number, y: number) => P(u.x * x + n.x * y, u.y * x + n.y * y);
  return ring("block", [at(160, 0), at(240, 0), at(240, 50), at(160, 50)]);
};
const slope = (degrees: number, length = 400): Stroke => { const u = way(degrees); return line("slope", P(0, 0), P(u.x * length, u.y * length)); };
const center = (s: Stroke) => P(s.points.slice(0, -1).reduce((t, p) => t + p.x, 0) / 4, s.points.slice(0, -1).reduce((t, p) => t + p.y, 0) / 4);
const turn = (p: { from: Point; to: Point }) => Math.round(angleOf(P(p.to.x - p.from.x, p.to.y - p.from.y)));
const directions = (at: Point, strokes: Stroke[]) => Object.fromEntries((["mg", "N", "f", "T", "F"] as ForceKind[]).map((k) => [k, turn(plan(k, at, strokes))]));

describe("the direction of a force", () => {
  it("follows the slope that the body is on", () => {
    const b = block(30);
    expect(directions(center(b), [slope(30), b])).toEqual({ mg: -90, N: 120, f: 30, T: 30, F: 30 });
    const left = block(150); // the slope goes down to the right
    expect(directions(center(left), [slope(150), left])).toMatchObject({ mg: -90, N: 60, f: 150 });
    expect(plan("N", center(left), [slope(150), left])).toMatchObject({ force: { surface: -30 }, body: "block" });
  });
  it("doesn't take a side of the body, or a further line, for the surface", () => {
    const b = block(30);
    const u = way(30);
    const triangle = ring("plane", [P(0, 0), P(u.x * 400, 0), P(u.x * 400, u.y * 400)]);
    const s = surfaceAt(center(b), b, [line("floor", P(-100, 60), P(600, 60)), triangle, b]);
    expect(Math.round(s!.angle)).toBe(30);
  });
  it("is up from a floor, also beside a wall", () => {
    const box = ring("box", outline("rectangle", { x: 100, y: 100, width: 80, height: 80 }).slice(0, -1));
    const floor = line("floor", P(0, 180), P(400, 180));
    const wall = line("wall", P(100, 0), P(100, 180));
    expect(directions(P(140, 140), [wall, floor, box])).toEqual({ mg: -90, N: 90, f: 180, T: 0, F: 0 });
    expect(directions(P(140, 140), [wall, box])).toMatchObject({ N: 0, f: 90 });
  });
  it("without anything around it, a rope pulls up and a normal force is up", () => {
    expect(directions(P(5, 5), [])).toEqual({ mg: -90, N: 90, f: 180, T: 90, F: 0 });
    expect(plan("N", P(5, 5), [])).toMatchObject({ force: { surface: null }, body: null });
  });
  it("a point on a slope without a body is on it", () => {
    expect(directions(P(way(20).x * 100, way(20).y * 100), [slope(20)])).toMatchObject({ N: 110, f: 20 });
  });
  it("a click on the line where the body touches the floor", () => {
    const box = ring("box", outline("rectangle", { x: 100, y: 100, width: 80, height: 80 }).slice(0, -1));
    const floor = line("floor", P(0, 180), P(400, 180));
    for (const y of [177, 180, 184]) expect([plan("N", P(140, y), [floor, box]).body, directions(P(140, y), [floor, box]).N]).toEqual(["box", 90]);
    expect(directions(P(300, 184), [floor, box]).N).toBe(90);
    // above the slope of a closed triangle there is no body, only the slope
    const wedge = ring("wedge", [P(0, 0), P(300, 0), P(300, -173.2)]);
    expect(plan("N", P(150, -90), [wedge]).body).toBeNull();
    expect(directions(P(150, -90), [wedge]).N).toBe(120);
  });
  it("a rotated body alone gives its own lowest side", () => {
    const b = block(25);
    expect(directions(center(b), [b])).toMatchObject({ N: 115, f: 25 });
  });
  it("a rope pulls away from the body", () => {
    const ball = { id: "ball", points: outline("ellipse", { x: 0, y: 0, width: 60, height: 60 }), closed: true };
    const rope = line("rope", P(30, 0), P(130, -100));
    expect(turn(plan("T", P(30, 30), [ball, rope]))).toBe(45);
    // the slope itself isn't a rope
    const b = block(30);
    expect(ropeAt(center(b), b, [slope(30), b])).toBeNull();
  });
  it("starts at the middle of the body when it was clicked close to it", () => {
    const box = ring("box", outline("rectangle", { x: 0, y: 0, width: 100, height: 60 }).slice(0, -1));
    expect(plan("mg", P(55, 25), [box]).from).toEqual(P(50, 30));
    expect(plan("mg", P(90, 50), [box]).from).toEqual(P(90, 50));
  });
  it("a surface that was marked wins", () => {
    expect(turn(plan("N", P(0, 0), [slope(30)], markedSurface(P(0, 0), P(100, 100))))).toBe(45);
  });
  it("reads a line that was drawn by hand", () => {
    const shaky = Array.from({ length: 60 }, (_, i) => P(i * 5, -i * 2.5 + Math.sin(i) * 2));
    expect(simplified(shaky, 6)).toHaveLength(2);
    const b = bodyAt(P(5, 5), [{ id: "a", points: shaky, closed: false }, ring("big", [P(-50, -50), P(50, -50), P(50, 50), P(-50, 50)]), ring("small", [P(0, 0), P(10, 0), P(10, 10), P(0, 10)])]);
    expect(b?.id).toBe("small");
  });
});

describe("dragging the head", () => {
  const to = (degrees: number, surface: number | null) => turn({ from: P(0, 0), to: snapped(P(0, 0), P(way(degrees).x * 90, way(degrees).y * 90), surface) });
  it("goes to the slope, to round angles or to a whole degree", () => {
    expect([to(33, 37), to(128, 37), to(58, 37), to(50.4, null), to(-178, null)]).toEqual([37, 127, 60, 50, 180]);
    expect(snapped(P(0, 0), P(3, 0), null)).toEqual(P(24, 0));
  });
});

const force = (kind: ForceKind, more: Partial<Force> = {}): Force => ({ kind, name: kind, surface: null, split: null, angle: "", ...more });
const on = (id: string, f: Force, degrees: number, length = 100): OnBoard => ({ id, force: f, body: "b", from: P(0, 0), to: P(way(degrees).x * length, way(degrees).y * length) });
const names = (f: Force, degrees: number, axes = defaultAxes(f.surface)) => {
  const s = split(f, P(way(degrees).x, way(degrees).y), axes);
  return s && s.parts.map((p) => `${p.sign > 0 ? "+" : "-"}${partName(f, p, s.angle)}`);
};

describe("components", () => {
  it("weight on a slope", () => {
    expect(names(force("mg", { surface: 30 }), -90)).toEqual(["-mg·sinα", "-mg·cosα"]);
    expect(names(force("mg", { surface: -30 }), -90)).toEqual(["+mg·sinα", "-mg·cosα"]);
    expect(names(force("mg", { surface: 45, angle: "45" }), -90)).toEqual(["-mg·sin45°", "-mg·cos45°"]);
    expect(names(force("mg", { surface: 60 }), -90)).toEqual(["-mg·sinα", "-mg·cosα"]);
  });
  it("in level axes the normal force and the friction have the angle of the slope", () => {
    expect(names(force("N", { surface: 30 }), 120, "level")).toEqual(["-N·sinα", "+N·cosα"]);
    expect(names(force("f", { surface: 30 }), 30, "level")).toEqual(["+f·cosα", "+f·sinα"]);
    expect(names(force("f", { surface: 45 }), 45, "level")).toEqual(["+f·cosα", "+f·sinα"]);
    expect(names(force("N", { surface: 45 }), 135, "level")).toEqual(["-N·sinα", "+N·cosα"]);
  });
  it("another angle has another name, and a force on an axis has none", () => {
    expect(names(force("F", { name: "F1" }), 40)).toEqual(["+F₁·cosθ", "+F₁·sinθ"]);
    expect(names(force("N", { surface: 30 }), 120)).toBeNull();
    expect(names(force("mg"), -90)).toBeNull();
  });
  it("the components add up to the force", () => {
    const v = way(77);
    const s = split(force("F", { surface: 20 }), v, "surface")!;
    expect(s.parts[0].v.x + s.parts[1].v.x).toBeCloseTo(v.x);
    expect(s.parts[0].v.y + s.parts[1].v.y).toBeCloseTo(v.y);
  });
});

describe("equations", () => {
  const onSlope = [on("1", force("mg", { surface: 30 }), -90), on("2", force("N", { surface: 30 }), 120), on("3", force("f", { surface: 30 }), 30)];
  it("on a slope", () => {
    expect(equations(onSlope, "surface", "-x")).toEqual(["mg\\sin\\alpha-f=ma", "N-mg\\cos\\alpha=0"]);
    expect(equations(onSlope, "surface", "rest")).toEqual(["mg\\sin\\alpha-f=0", "N-mg\\cos\\alpha=0"]);
    expect(equations(onSlope, "surface", "+x")).toEqual(["f-mg\\sin\\alpha=ma", "N-mg\\cos\\alpha=0"]);
    expect(equations(onSlope, "level", "rest")).toEqual(["f\\cos\\alpha-N\\sin\\alpha=0", "N\\cos\\alpha+f\\sin\\alpha-mg=0"]);
  });
  it("on a floor, and up in the air", () => {
    const level = [on("1", force("mg", { name: "m1g" }), -90), on("2", force("N"), 90), on("3", force("F", { name: "F", angle: "37" }), 37), on("4", force("f"), 180)];
    expect(equations(level, "level", "+x")).toEqual(["F\\cos 37^{\\circ}-f=m_{1}a", "N+F\\sin 37^{\\circ}-m_{1}g=0"]);
    expect(equations([on("1", force("mg"), -90), on("2", force("T"), 90)], "level", "+y")).toEqual(["T-mg=ma"]);
    expect(equations([on("1", force("mg"), -90), on("2", force("T"), 90)], "level", "-y")).toEqual(["mg-T=ma"]);
    expect(() => equations([on("1", force("mg"), -90)], "level", "+x")).toThrow("כיוון התאוצה");
    expect(() => equations([], "level", "rest")).toThrow();
  });
  it("another angle gets another letter, and a sum is in brackets", () => {
    const hung = [on("1", force("mg"), -90), on("2", force("T", { name: "T1" }), 45), on("3", force("T", { name: "T2" }), 120)];
    expect(equations(hung, "level", "rest")).toEqual(["T_{1}\\cos\\theta-T_{2}\\cos\\beta=0", "T_{1}\\sin\\theta+T_{2}\\sin\\beta-mg=0"]);
    const same = [hung[0], hung[1], on("3", force("T", { name: "T2" }), 135)];
    expect(equations(same, "level", "rest")[0]).toBe("T_{1}\\cos\\theta-T_{2}\\cos\\theta=0");
    // what the teacher chose stays
    const named = [hung[0], hung[1], on("3", force("T", { name: "T2", angle: "θ" }), 120)];
    expect(equations(named, "level", "rest")[0]).toBe("T_{1}\\cos\\beta-T_{2}\\cos\\theta=0");
    const sum = [hung[0], on("2", force("F", { name: "F", angle: "90-α" }), 40)];
    expect(equations(sum, "level", "+x")[0]).toBe("F\\cos(90-\\alpha)=ma");
  });
  it("only of the same body", () => {
    const far = { ...on("4", force("mg"), -90), body: null, from: P(500, 0), to: P(500, 90) };
    const near = [{ ...on("5", force("N"), 90), body: null, from: P(420, 0), to: P(420, -90) }, { ...on("6", force("f"), 0), body: null, from: P(330, 0), to: P(400, 0) }];
    expect(sameBody([...onSlope, far, ...near], "2").map((x) => x.id)).toEqual(["2", "1", "3"]);
    expect(sameBody([...onSlope, far, ...near], "4").map((x) => x.id)).toEqual(["4", "5", "6"]);
  });
});

it("names are written as text and as LaTeX", () => {
  expect(["T1", "m_1g", "α", "כוח 2", "f_s", "R12", "mu", "mg"].map(plainName)).toEqual(["T₁", "m₁g", "α", "כוח 2", "f_s", "R₁₂", "μ", "mg"]);
  expect(["T1", "m₁g", "α", "כוח", "f_s", "β2", "f_s1", "mu1", "αx", "T_1"].map(latexName)).toEqual(["T_{1}", "m_{1}g", "\\alpha", "\\text{כוח}", "f_{s}", "\\beta_{2}", "f_{s1}", "\\mu_{1}", "\\alpha x", "T_{1}"]);
});
