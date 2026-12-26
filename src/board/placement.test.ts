import { describe, expect, it } from "vitest";
import { findFreeSpot, lineBelow, overlaps, notePlace } from "./placement";

const view = { x: 0, y: 0, width: 1200, height: 700 };
const boxAt = (c: { x: number; y: number }, width: number, height: number) => ({
  x: c.x - width / 2, y: c.y - height / 2, width, height,
});

describe("findFreeSpot", () => {
  it("uses the middle of an empty view", () => {
    expect(findFreeSpot(view, [], 400, 300)).toEqual({ x: 600, y: 350 });
  });

  it("never covers existing content (a graph used to hide equations)", () => {
    const equations = [
      { x: 500, y: 200, width: 200, height: 50 },
      { x: 500, y: 270, width: 260, height: 50 },
    ];
    const spot = findFreeSpot(view, equations, 700, 500);
    expect(equations.some((b) => overlaps(boxAt(spot, 700, 500), b))).toBe(false);
  });

  it("prefers a spot that is fully on screen", () => {
    const spot = findFreeSpot(view, [{ x: 450, y: 250, width: 300, height: 200 }], 300, 200);
    const b = boxAt(spot, 300, 200);
    expect(b.x >= 0 && b.y >= 0 && b.x + 300 <= 1200 && b.y + 200 <= 700).toBe(true);
  });
});

describe("lineBelow", () => {
  const prev = { x: 100, y: 100, width: 200, height: 40 };
  it("continues under the previous line", () => {
    expect(lineBelow(prev, [prev], 150, 40)).toEqual({ x: 100, y: 158 });
    expect(lineBelow(prev, [prev], 150, 40, { align: "right" })).toEqual({ x: 150, y: 158 });
  });
  it("gives up when the spot is taken", () => {
    expect(lineBelow(prev, [prev, { x: 100, y: 160, width: 50, height: 50 }], 150, 40)).toBeNull();
  });
});

describe("notePlace", () => {
  const item = { x: 0, y: 0, width: 400, height: 60 };
  const size = { width: 100, height: 24 };
  it("goes under the part, or above it when it's nearer to the top or the place is taken", () => {
    const low = { x: 100, y: 20, width: 20, height: 30 };
    expect(notePlace(item, low, size, [])).toEqual({ x: 60, y: 104, arrow: [{ x: 110, y: 100 }, { x: 110, y: 55 }] });
    expect(notePlace(item, { ...low, y: 2 }, size, []).y).toBeLessThan(0);
    expect(notePlace(item, low, size, [{ x: -500, y: 70, width: 1500, height: 300 }]).y).toBeLessThan(0);
  });
  it("doesn't cover another note", () => {
    const place = notePlace(item, { x: 140, y: 20, width: 20, height: 30 }, size, [{ x: 60, y: 104, width: 100, height: 24 }]);
    expect(place.x).toBeGreaterThan(160);
  });
  it("comes from the side to the middle of a page", () => {
    const page = { x: 0, y: 0, width: 400, height: 300 };
    const place = notePlace(page, { x: 300, y: 140, width: 20, height: 20 }, size, [], true);
    expect(place.x).toBe(434);
    expect(place.arrow.at(-1)).toEqual({ x: 310, y: 163 });
  });
});
