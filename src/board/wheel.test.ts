import { describe, expect, it } from "vitest";
import { middleFor, placesAround, pointedAt } from "./wheel";

const M = { x: 500, y: 400 };

describe("the wheel of tools", () => {
  it("the direction to every button chooses it, near or far", () => {
    placesAround(8, 78).forEach((p, i) => {
      for (const k of [0.3, 1, 4]) expect(pointedAt(8, M, M, { x: M.x + p.x * k, y: M.y + p.y * k })).toBe(i);
    });
    expect(placesAround(8, 78)[2].x).toBeCloseTo(78); // clockwise: the third is on the right
  });
  it("a mouse that hasn't moved chooses nothing", () => {
    expect(pointedAt(8, M, M, { x: M.x + 5, y: M.y - 5 })).toBeNull();
    // opened in the corner, so the wheel isn't around the mouse
    const middle = middleFor({ x: 3, y: 3 }, 1, 1000, 800);
    expect(middle.x).toBeGreaterThan(100);
    expect(pointedAt(8, middle, { x: 3, y: 3 }, { x: 4, y: 4 })).toBeNull();
  });
  it("is always whole on the screen", () => {
    expect(middleFor({ x: 999, y: 799 }, 1.3, 1000, 800)).toEqual({ x: 1000 - 108 * 1.3, y: 800 - 108 * 1.3 });
    expect(middleFor(M, 1, 1000, 800)).toEqual(M);
  });
});
