import { describe, expect, it } from "vitest";
import type { Point } from "./placement";
import { lineOfShape, straightened } from "./straighten";

/** A hand that shakes, always in the same way. */
function shaky(points: readonly Point[], by = 2.5, seed = 1): Point[] {
  let s = seed;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  let [dx, dy] = [0, 0];
  return points.map((p) => {
    [dx, dy] = [dx * 0.7 + next() * by, dy * 0.7 + next() * by];
    return { x: p.x + dx, y: p.y + dy };
  });
}
const path = (...corners: [number, number][]): Point[] =>
  corners.slice(1).flatMap(([x, y], i) => {
    const [a, b] = corners[i];
    const n = Math.ceil(Math.hypot(x - a, y - b) / 5);
    return Array.from({ length: n }, (_, k) => ({ x: a + ((x - a) * k) / n, y: b + ((y - b) * k) / n }));
  }).concat({ x: corners.at(-1)![0], y: corners.at(-1)![1] });
const round = (cx: number, cy: number, a: number, b: number, from = 0, to = 360, lean = 0): Point[] =>
  Array.from({ length: 73 }, (_, i) => ((from + ((to - from) * i) / 72) * Math.PI) / 180).map((t) => {
    const [u, v, l] = [a * Math.cos(t), b * Math.sin(t), (lean * Math.PI) / 180];
    return { x: cx + u * Math.cos(l) - v * Math.sin(l), y: cy + u * Math.sin(l) + v * Math.cos(l) };
  });
const graph = (f: (x: number) => number, from: number, to: number): Point[] => Array.from({ length: 61 }, (_, i) => from + ((to - from) * i) / 60).map((x) => ({ x, y: f(x) }));
const seeds = [1, 7, 42, 99, 1234, 777];

describe("a drawing that was meant to be a shape", () => {
  it("is a line, exactly level when it almost is", () => {
    for (const s of seeds) {
      const level = straightened(shaky(path([0, 0], [300, 12]), 2.5, s));
      expect(level?.kind).toBe("line");
      if (level?.kind === "line") expect(level.points[0].y).toBe(level.points[1].y);
      const steep = straightened(shaky(path([0, 0], [200, 150]), 2.5, s));
      expect(steep?.kind).toBe("line");
      if (steep?.kind === "line") expect(Math.atan2(steep.points[1].y - steep.points[0].y, steep.points[1].x - steep.points[0].x)).toBeCloseTo(Math.atan2(150, 200), 1);
    }
  });
  it("is an arrow, with one side of a head or both", () => {
    for (const s of seeds) {
      const ways: [Point, Point[]][] = [
        [{ x: 200, y: 60 }, path([0, 0], [200, 60], [170, 30], [200, 60], [160, 75])],
        [{ x: 0, y: 0 }, path([200, 0], [0, 0], [30, -20], [0, 0], [30, 20])],
        [{ x: 0, y: 180 }, path([0, 0], [0, 180], [-25, 150])],
      ];
      for (const [tip, way] of ways) {
        const shape = straightened(shaky(way, 2, s));
        expect(shape?.kind).toBe("arrow");
        if (shape?.kind === "arrow") expect(Math.hypot(shape.points[1].x - tip.x, shape.points[1].y - tip.y)).toBeLessThan(10);
      }
    }
  });
  it("is a circle, or an ellipse that may lean", () => {
    for (const s of seeds) {
      const circle = straightened(shaky(round(100, 100, 80, 74, 20, 385), 3, s));
      expect(circle?.kind).toBe("ellipse");
      if (circle?.kind === "ellipse") {
        expect(circle.box.width).toBe(circle.box.height);
        expect(circle.box.width).toBeGreaterThan(145);
        expect(circle.box.width).toBeLessThan(172);
      }
      const flat = straightened(shaky(round(0, 0, 120, 60, 0, 350, 3), 3, s));
      expect(flat).toMatchObject({ kind: "ellipse", angle: 0 });
      const leaning = straightened(shaky(round(0, 0, 120, 50, 0, 355, 35), 3, s));
      expect(leaning?.kind).toBe("ellipse");
      if (leaning?.kind === "ellipse") expect((leaning.angle * 180) / Math.PI).toBeCloseTo(35, -1);
    }
  });
  it("is a triangle, with a right angle when it almost has one", () => {
    for (const s of seeds) {
      const shape = straightened(shaky(path([0, 0], [8, 150], [210, 145], [3, 4]), 2.5, s));
      expect(shape?.kind).toBe("polygon");
      if (shape?.kind !== "polygon") continue;
      expect(shape.points).toHaveLength(4);
      expect(shape.points[3]).toEqual(shape.points[0]);
      const xs = shape.points.slice(0, 3).map((p) => p.x).sort((a, b) => a - b);
      expect(xs[0]).toBe(xs[1]);
    }
    // it began in the middle of a side
    expect(straightened(shaky(path([100, 100], [200, 100], [80, -60], [0, 100], [98, 101])))).toMatchObject({ kind: "polygon", points: { length: 4 } });
  });
  it("is a rectangle, or another shape with four sides", () => {
    for (const s of seeds) {
      expect(straightened(shaky(path([0, 0], [200, 6], [205, 110], [4, 104], [0, 5]), 2.5, s))?.kind).toBe("rectangle");
      expect(straightened(shaky(path([0, 0], [160, 0], [230, 110], [-40, 110], [2, 3]), 2.5, s))).toMatchObject({ kind: "polygon", points: { length: 5 } });
      expect(straightened(shaky(path([0, 0], [100, 60], [0, 120], [-100, 60], [2, 3]), 2.5, s))).toMatchObject({ kind: "polygon", points: { length: 5 } });
    }
  });
  it("is a parabola, also one that lies on its side", () => {
    for (const s of seeds) {
      const up = straightened(shaky(graph((x) => 0.02 * x * x, -100, 100), 2.5, s));
      expect(up).toMatchObject({ kind: "curve", arc: false });
      if (up?.kind === "curve") for (const p of up.points) expect(Math.abs(p.y - 0.02 * p.x * p.x)).toBeLessThan(14);
      expect(straightened(shaky(graph((x) => 0.02 * x * x, -100, 100).map(({ x, y }) => ({ x: y, y: x })), 2.5, s))).toMatchObject({ kind: "curve", arc: false });
    }
  });
  it("is an arc", () => {
    for (const s of seeds) {
      const shape = straightened(shaky(round(0, 0, 100, 100, 180, 400), 2, s));
      expect(shape).toMatchObject({ kind: "curve", arc: true });
      if (shape?.kind === "curve") for (const p of shape.points) expect(Math.abs(Math.hypot(p.x, p.y) - 100)).toBeLessThan(8);
    }
  });
  it("is left alone when it's something else", () => {
    expect(straightened(path([0, 0], [10, 5]))).toBeNull(); // a small stroke
    expect(straightened(graph((x) => 50 * Math.sin(x / 25), 0, 320))).toBeNull();
    expect(straightened(path([0, 0], [40, 60], [80, 0], [120, 60], [160, 0]))).toBeNull(); // W
    expect(straightened(path([0, 0], [0, 100], [90, 100]))).toBeNull(); // L
    expect(straightened([...round(0, 0, 60, 60, 0, 1080)])).toBeNull(); // a spiral of three turns
    expect(straightened([{ x: 0, y: 0 }])).toBeNull();
  });
  it("shows its line before the button is up", () => {
    expect(lineOfShape({ kind: "rectangle", box: { x: 1, y: 2, width: 3, height: 4 } })).toHaveLength(5);
    expect(lineOfShape({ kind: "arrow", points: [{ x: 0, y: 0 }, { x: 90, y: 0 }] })[1]).toEqual({ x: 90, y: 0 });
    const oval = lineOfShape({ kind: "ellipse", box: { x: 0, y: 0, width: 100, height: 40 }, angle: Math.PI / 2 });
    expect(Math.max(...oval.map((p) => p.y))).toBeCloseTo(70);
  });
});
