import { describe, expect, it } from "vitest";
import { along, angleTo, arcPoints, at, dist, shapesOf, snap, snapAngle, turn, written, type Drawn, type Point } from "./geometry";

const line = (a: Point, b: Point, more: Partial<Drawn> = {}): Drawn => ({ type: "line", x: a.x, y: a.y, width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y), angle: 0, points: [[0, 0], [b.x - a.x, b.y - a.y]], ...more });
const arc = (c: Point, r: number, from: number, sweep: number): Drawn => {
  const list = arcPoints({ c, r, from, sweep });
  return { type: "line", x: list[0].x, y: list[0].y, width: 0, height: 0, angle: 0, points: list.map((p) => [p.x - list[0].x, p.y - list[0].y]), customData: { arc: true } };
};
const has = (points: readonly Point[], p: Point) => points.some((q) => dist(p, q) < 0.01);

describe("constructions", () => {
  it("the perpendicular bisector: two arcs of one radius meet over the middle", () => {
    const [a, b] = [{ x: 0, y: 0 }, { x: 400, y: 0 }];
    const { points, arcs } = shapesOf([line(a, b), arc(a, 250, -80, 160), arc(b, 250, 100, 160)]);
    expect(arcs[0].sweep).toBeCloseTo(160);
    expect(has(points, { x: 200, y: 150 })).toBe(true);
    expect(has(points, { x: 200, y: -150 })).toBe(true);
    const all = shapesOf([line(a, b), line({ x: 200, y: 150 }, { x: 200, y: -150 })]);
    expect(has(all.points, { x: 200, y: 0 })).toBe(true);
  });
  it("arcs that stop before the meeting don't meet", () => {
    const { points } = shapesOf([arc({ x: 0, y: 0 }, 250, 0, 20), arc({ x: 400, y: 0 }, 250, 160, 10)]);
    expect(has(points, { x: 200, y: 150 })).toBe(false);
  });
  it("a circle and a line, a turned rectangle", () => {
    const circle: Drawn = { type: "ellipse", x: -100, y: -100, width: 200, height: 200, angle: 0 };
    const { points } = shapesOf([circle, line({ x: -300, y: 60 }, { x: 300, y: 60 })]);
    expect(has(points, { x: 80, y: 60 }) && has(points, { x: -80, y: 60 }) && has(points, { x: 0, y: 0 })).toBe(true);
    const turned = shapesOf([{ type: "rectangle", x: 0, y: 0, width: 100, height: 100, angle: Math.PI / 4 }]).points;
    expect(has(turned, { x: 50, y: 50 - 50 * Math.SQRT2 })).toBe(true);
    const slanted = shapesOf([line({ x: 0, y: 0 }, { x: 100, y: 0 }, { angle: Math.PI / 2 })]).points;
    expect(has(slanted, { x: 50, y: 50 })).toBe(true);
  });
  it("a point of a drawing comes before the grid", () => {
    expect(snap({ x: 104, y: 98 }, [{ x: 107, y: 95 }], 10, 20)).toEqual({ x: 107, y: 95 });
    expect(snap({ x: 104, y: 98 }, [], 10, 20)).toEqual({ x: 100, y: 100 });
    expect(snap({ x: 104, y: 98 }, [], 10)).toEqual({ x: 104, y: 98 });
  });
  it("an arm of the protractor holds on to a line, and otherwise to whole degrees", () => {
    const v = { x: 0, y: 0 };
    const shapes = shapesOf([line(v, at(v, 300, -36.6)), line(at(v, 200, 170.3), v)]);
    expect(snapAngle(-35, v, shapes, 0)).toBeCloseTo(-36.6);
    expect(turn(snapAngle(171, v, shapes, 0) - 170.3)).toBeCloseTo(0);
    expect(turn(snapAngle(50.4, v, shapes, 0.5) - 50.5)).toBeCloseTo(0);
  });
  it("small things", () => {
    expect(turn(350)).toBe(-10);
    expect(turn(-190)).toBe(170);
    expect(angleTo({ x: 0, y: 0 }, { x: 0, y: 5 })).toBe(90);
    expect(along({ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 144, y: 20 })).toBe(1.4);
    expect(written(3)).toBe("3");
    expect(written(4.2426)).toBe("4.24");
    expect(arcPoints({ c: { x: 0, y: 0 }, r: 10, from: 0, sweep: -90 }).at(-1)!.y).toBeCloseTo(-10);
  });
});
