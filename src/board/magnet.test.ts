import { describe, expect, it } from "vitest";
import type { Drawn } from "../instruments/geometry";
import { magnetsOf, movedTo, pulled } from "./magnet";

const line = (...points: [number, number][]): Drawn => ({ type: "line", x: points[0][0], y: points[0][1], width: 0, height: 0, angle: 0, points: points.map(([x, y]) => [x - points[0][0], y - points[0][1]]) });
const box = (type: string, x: number, y: number, width: number, height: number): Drawn => ({ type, x, y, width, height, angle: 0 });
const board = magnetsOf([line([0, 0], [300, 0], [0, 400], [0, 0]), box("rectangle", 500, 0, 100, 60), box("ellipse", 700, 0, 100, 100), box("diamond", 900, 0, 100, 60), line([500, 200], [700, 300]), line([500, 300], [700, 200])]);

describe("what a line is drawn to", () => {
  it.each([
    ["a corner", { x: 296, y: 5 }, { x: 300, y: 0, why: "corner" }],
    ["the corner of a rectangle", { x: 604, y: 63 }, { x: 600, y: 60, why: "corner" }],
    ["the corner of a diamond", { x: 952, y: 2 }, { x: 950, y: 0, why: "corner" }],
    ["the middle of a side", { x: 152, y: -4 }, { x: 150, y: 0, why: "middle" }],
    ["the centre of a circle", { x: 745, y: 53 }, { x: 750, y: 50, why: "center" }],
    ["where two lines meet", { x: 597, y: 252 }, { x: 600, y: 250, why: "crossing" }],
  ])("%s", (_, mouse, to) => expect(pulled(mouse, board, 10)).toEqual(to));
  it("a right angle with a side, from where the line begins", () => {
    const foot = pulled({ x: 190, y: 140 }, board, 10, { x: 0, y: 0 })!;
    expect([foot.why, foot.x, foot.y].map((v) => (typeof v === "number" ? Math.round(v) : v))).toEqual(["foot", 192, 144]);
    // the same place without a line that begins is nothing
    expect(pulled({ x: 190, y: 140 }, board, 10)).toBeNull();
  });
  it("parallel to a side, and then up to the side that it reaches", () => {
    const triangle = magnetsOf([line([0, 0], [300, 0], [0, 400], [0, 0])]);
    // from the height 100 of the left side, almost horizontal
    expect(pulled({ x: 120, y: 105 }, triangle, 10, { x: 0, y: 100 })).toEqual({ x: 120, y: 100, why: "parallel" });
    expect(pulled({ x: 220, y: 106 }, triangle, 10, { x: 0, y: 100 })).toEqual({ x: 225, y: 100, why: "parallel" });
    // not when it's far from parallel, when it's short, or along the side itself
    expect(pulled({ x: 120, y: 115 }, triangle, 20, { x: 0, y: 100 })).toBeNull();
    expect(pulled({ x: 20, y: 101 }, triangle, 10, { x: 0, y: 100 })).toBeNull();
    expect(pulled({ x: 450, y: 4 }, triangle, 10, { x: 320, y: 1 })).toBeNull();
  });
  it("the place where it touches a circle, and not from inside it", () => {
    const circle = magnetsOf([box("ellipse", 0, 0, 200, 200)]);
    const found = pulled({ x: 96, y: 194 }, circle, 10, { x: -100, y: 200 })!;
    expect([found.why, found.c]).toEqual(["tangent", { x: 100, y: 100 }]);
    // the radius is square to the line
    expect((found.x - 100) * (found.x + 100) + (found.y - 100) * (found.y - 200)).toBeCloseTo(0);
    expect(Math.hypot(found.x - 100, found.y - 100)).toBeCloseTo(100);
    expect(pulled({ x: 100, y: 4 }, circle, 10, { x: 120, y: 40 })).toBeNull();
  });
  it("a line that is moved stays parallel, and goes through the mouse or reaches it", () => {
    const [a, b] = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    expect(movedTo(a, b, { x: 30, y: 50 })).toEqual([{ x: 0, y: 50 }, { x: 100, y: 50 }]);
    expect(movedTo(a, b, { x: 130, y: 50 })).toEqual([{ x: 30, y: 50 }, { x: 130, y: 50 }]);
    expect(movedTo(a, b, { x: -20, y: 50 })).toEqual([{ x: -20, y: 50 }, { x: 80, y: 50 }]);
  });
  it("nothing when it's far, or when it's the beginning itself", () => {
    expect(pulled({ x: 330, y: 30 }, board, 10)).toBeNull();
    expect(pulled({ x: 3, y: 3 }, board, 10, { x: 0, y: 0 })).toBeNull();
  });
});
