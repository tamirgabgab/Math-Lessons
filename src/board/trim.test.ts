import { describe, expect, it } from "vitest";
import { arcPoints, dist } from "../instruments/geometry";
import { cutAt, keptLabels, meets, stretch, type Shape } from "./trim";

const pts = (...list: [number, number][]) => list.map(([x, y]) => ({ x, y }));
const shape = (...list: [number, number][]): Shape => ({ id: "a", points: pts(...list) });
const flat = (line: { x: number; y: number }[] | undefined) => line?.map((p) => [Math.round(p.x), Math.round(p.y)]);
const square = shape([0, 0], [100, 0], [100, 100], [0, 100], [0, 0]);
const circle: Shape = { id: "c", points: arcPoints({ c: { x: 0, y: 0 }, r: 100, from: 0, sweep: 360 }), round: true };

describe("where lines meet", () => {
  it("a crossing, and an end that almost touches", () => {
    expect(meets(pts([0, 0], [100, 0]), [pts([40, -50], [40, 50]), pts([70, 1.5], [70, 60]), pts([90, 5], [90, 60]), pts([0, 300], [9, 300])]).map(Math.round)).toEqual([40, 70]);
  });
});

describe("cutting", () => {
  it("the end that goes over the crossing, and a piece in the middle", () => {
    const line = shape([0, 0], [100, 0]);
    const walls = [pts([40, -50], [40, 50]), pts([70, -50], [70, 50])];
    expect(cutAt(line, walls, { x: 90, y: 2 })!.rest.map(flat)).toEqual([[[0, 0], [70, 0]]]);
    expect(cutAt(line, walls, { x: 50, y: 2 })!.rest.map(flat)).toEqual([[[0, 0], [40, 0]], [[70, 0], [100, 0]]]);
    expect(flat(cutAt(line, walls, { x: 50, y: 2 })!.gone)).toEqual([[40, 0], [70, 0]]);
    expect(cutAt(line, [], { x: 50, y: 2 })).toBeNull();
    // it ends on the wall: nothing goes over it
    expect(cutAt(line, [pts([100, -50], [100, 50])], { x: 50, y: 2 })).toBeNull();
  });
  it("a side of a closed shape, also the last one and the one where it begins", () => {
    expect(cutAt(square, [], { x: 100, y: 50 })!.rest.map(flat)).toEqual([[[100, 100], [0, 100], [0, 0], [100, 0]]]);
    expect(cutAt(square, [], { x: 0, y: 50 })!.rest.map(flat)).toEqual([[[0, 0], [100, 0], [100, 100], [0, 100]]]);
    expect(cutAt(square, [], { x: 50, y: 0 })!.rest.map(flat)).toEqual([[[100, 0], [100, 100], [0, 100], [0, 0]]]);
    expect(cutAt(square, [pts([60, -20], [60, 20])], { x: 80, y: 0 })!.rest.map(flat)).toEqual([[[100, 0], [100, 100], [0, 100], [0, 0], [60, 0]]]);
  });
  it("a circle becomes an arc, on either side of the line", () => {
    const wall = [pts([-200, 0], [200, 0])];
    for (const y of [-100, 100]) {
      const [rest] = cutAt(circle, wall, { x: 0, y })!.rest;
      expect(rest.every((p) => p.y * y <= 1e-6 && Math.abs(Math.hypot(p.x, p.y) - 100) < 0.1)).toBe(true);
      expect(dist(rest[0], rest.at(-1)!)).toBeCloseTo(200);
    }
    // over the place where the circle begins
    const [left] = cutAt(circle, [pts([50, -200], [50, 200])], { x: 100, y: 5 })!.rest;
    expect(left.every((p) => p.x <= 50.01)).toBe(true);
    expect(cutAt(circle, [], { x: 0, y: 100 })).toBeNull();
    expect(cutAt(circle, [pts([100, -50], [100, 50])], { x: 0, y: 100 })).toBeNull();
  });
});

describe("making longer", () => {
  const wall = pts([200, -500], [200, 500]);
  it("the end near the click, until the first line", () => {
    const line = shape([0, 0], [100, 50]);
    expect(flat(stretch(line, [pts([300, -500], [300, 500]), wall], { x: 95, y: 50 })!.line)).toEqual([[0, 0], [200, 100]]);
    expect(stretch(line, [wall], { x: 5, y: 0 })).toBeNull();
    expect(flat(stretch(line, [pts([-50, -500], [-50, 500])], { x: 5, y: 0 })!.line)).toEqual([[-50, -25], [100, 50]]);
    expect(stretch(square, [wall], { x: 100, y: 50 })).toBeNull();
  });
  it("an arc goes on along its circle, in both ways", () => {
    for (const [sweep, x] of [[90, -1], [-90, -1]] as const) {
      const arc: Shape = { id: "a", points: arcPoints({ c: { x: 0, y: 0 }, r: 100, from: 0, sweep }), round: true, arc: true };
      const { line } = stretch(arc, [pts([-200, 0], [-50, 0])], { x: 0, y: Math.sign(sweep) * 100 })!;
      expect(dist(line.at(-1)!, { x: x * 100, y: 0 })).toBeLessThan(0.1);
      expect(line.every((p) => Math.abs(Math.hypot(p.x, p.y) - 100) < 0.1)).toBe(true);
    }
  });
});

describe("what is written on it", () => {
  it("stays with the corners and the sides that are left", () => {
    const labels = new Map([["v0", "A"], ["v1", "B"], ["v2", "C"], ["s1", "5"], ["s2", "7"], ["a2", "40°"], ["a1", "90°"], ["=s2", "1"], ["-s1", "x"], ["h0.1", "1"]]);
    const [rest] = cutAt(square, [], { x: 50, y: 0 })!.rest; // the side from A to B is gone
    expect(Object.fromEntries(keptLabels(labels, square.points, rest))).toEqual({ v3: "A", v0: "B", v1: "C", s0: "5", s1: "7", a1: "40°", "=s1": "1", "-s0": "x" });
  });
  it("a length goes when its line is shorter", () => {
    const line = pts([0, 0], [100, 0]);
    expect([...keptLabels(new Map([["v0", "A"], ["v1", "B"], ["s0", "5"]]), line, pts([0, 0], [70, 0])).keys()]).toEqual(["v0"]);
  });
});
