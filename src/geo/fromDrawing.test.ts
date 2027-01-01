import { describe, expect, it } from "vitest";
import type { Point } from "../board/placement";
import { fromDrawing, isWorth, type Drawn } from "./fromDrawing";
import { angleAt, dist, isLine, isPoint, place, type Obj, type V } from "./model";

const line = (points: [number, number][], labels: Record<string, string> = {}): Drawn => ({ kind: "line", points: points.map(([x, y]): Point => ({ x, y })), labels: new Map(Object.entries(labels)) });
const names = (doc: Obj[]) => doc.filter(isPoint).map((o) => o.n);
const at = (doc: Obj[], name: string): V => { const s = place(doc).get(doc.find((o) => o.n === name)!.id); if (s?.t !== "p") throw new Error(`no ${name}`); return s.p; };
/** The same drawing after a point was dragged. */
const dragged = (doc: Obj[], name: string, x: number, y: number) => doc.map((o) => (o.n === name && o.k === "free" ? { ...o, x, y } : o));
const TRIANGLE: [number, number][] = [[200, 100], [100, 300], [400, 300], [200, 100]];

describe("a drawing becomes dynamic geometry", () => {
  it("a triangle has its letters, and the missing ones are given", () => {
    const doc = fromDrawing([line(TRIANGLE, { v0: "K", v2: "B" })]);
    expect(names(doc)).toEqual(["K", "A", "B"]);
    expect(doc.filter(isLine)).toHaveLength(3);
    // the same shape, in the size of the picture
    expect(angleAt(at(doc, "A"), at(doc, "K"), at(doc, "B"))).toBeCloseTo(71.565, 1);
    expect(Math.max(...["K", "A", "B"].map((n) => at(doc, n)[1]))).toBeLessThan(380);
  });
  it("a height, a median and a bisector stay so while a corner is dragged", () => {
    const doc = fromDrawing([line(TRIANGLE, { v0: "A", v1: "B", v2: "C", "h0.1": "1", "h0.1v": "D", "h0.1q": "90°", "m1.2": "1", "m1.2v": "E", "b2.0": "1", "b2.0v": "F", s1: "7", a0: "50°" })]);
    for (const d of [doc, dragged(doc, "A", 420, 70), dragged(doc, "C", 380, 200)]) {
      const [A, B, C, D, E, F] = [..."ABCDEF"].map((n) => at(d, n));
      expect(angleAt(A, D, B)).toBeCloseTo(90, 6);
      expect(dist(C, E)).toBeCloseTo(dist(E, A), 6);
      expect(angleAt(A, C, F)).toBeCloseTo(angleAt(F, C, B), 6);
      expect(dist(A, F) + dist(F, B)).toBeCloseTo(dist(A, B), 6);
    }
    // what was typed as a length or an angle isn't true any more after dragging
    expect(doc.some((o) => o.k === "len" || o.k === "angle")).toBe(false);
  });
  it("a point that divides a side by a ratio is on it, also near a corner", () => {
    const doc = fromDrawing([line([[200, 100], [100, 300], [1100, 300], [200, 100]], { v0: "A", v1: "B", v2: "C", "p0(1:9)": "1", "p0(1:9)v": "D" })]);
    expect(names(doc)).toEqual(["A", "B", "C", "D"]);
    expect(doc.find((o) => o.n === "D")).toMatchObject({ k: "on", t: 0.1 });
  });
  it("ends that almost meet are one point, and an end on a side moves along it", () => {
    const doc = fromDrawing([line([[205, 108], [262, 293]]), line(TRIANGLE, { v0: "A", v1: "B", v2: "C" })]);
    expect(names(doc)).toEqual(["A", "B", "C", "D"]);
    expect(doc.find((o) => o.n === "D")).toMatchObject({ k: "on", t: expect.closeTo(0.54, 1) });
    const moved = dragged(doc, "A", 100, 60);
    expect(doc.filter((o) => o.k === "seg")).toHaveLength(4);
    expect(at(moved, "D")).toEqual(at(doc, "D"));
    // two triangles with a side that is common have five sides, and a diagonal of the shape is one more
    const two = fromDrawing([line(TRIANGLE), line([[203, 96], [402, 305], [500, 120], [203, 96]], { "d0.1": "1" })]);
    expect(names(two)).toHaveLength(4);
    expect(two.filter((o) => o.k === "seg" && !o.aux).length).toBeGreaterThanOrEqual(5);
  });
  it("a square and an open line", () => {
    const doc = fromDrawing([line([[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]], { "d0.2": "1" })]);
    expect([doc.filter(isPoint).length, doc.filter((o) => o.k === "seg").length]).toEqual([4, 5]);
    expect(fromDrawing([line([[0, 0], [100, 0], [150, 80]])]).filter((o) => o.k === "seg")).toHaveLength(2);
  });
  it("a triangle that was drawn in a circle stays in it", () => {
    const on = (deg: number): [number, number] => [300 + 150 * Math.cos((deg * Math.PI) / 180), 300 - 150 * Math.sin((deg * Math.PI) / 180)];
    const corners = [on(80), on(200), on(340)].map(([x, y], i): [number, number] => [x + 4 * i, y - 5]);
    const doc = fromDrawing([{ kind: "circle", center: { x: 300, y: 300 }, r: 150 }, line([...corners, corners[0]], { v0: "A", v1: "B", v2: "C" }), line([[302, 296], corners[1]])]);
    const circle = doc.find((o) => o.k === "circle")!;
    for (const d of [doc, dragged(doc, "A", 330, 90)]) {
      const c = place(d).get(circle.id);
      if (c?.t !== "c") throw new Error("no circle");
      for (const n of ["A", "B", "C"]) expect(dist(at(d, n), c.o)).toBeCloseTo(c.r, 6);
      expect(at(d, "D")).toEqual(c.o);
    }
  });
  it("what isn't worth moving isn't offered", () => {
    expect(isWorth([line([[0, 0], [100, 0]])])).toBe(false);
    expect(isWorth([line([[0, 0], [100, 0]]), line([[0, 0], [0, 90]])])).toBe(true);
    expect(isWorth([line(TRIANGLE)])).toBe(true);
    expect(isWorth([])).toBe(false);
  });
});
