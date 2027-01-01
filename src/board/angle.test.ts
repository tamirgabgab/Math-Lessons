import { describe, expect, it } from "vitest";
import { angleAt, nextGreek, type Side } from "./angle";

const side = (id: string, ...[x1, y1, x2, y2]: number[]): Side => ({ id, a: { x: x1, y: y1 }, b: { x: x2, y: y2 } });
const ends = (sides: Side[], x: number, y: number, reach = 90) => {
  const angle = angleAt(sides, { x, y }, reach);
  return angle && [angle.p, angle.a, angle.b].map((p) => [Math.round(p.x), Math.round(p.y)]);
};

describe("the angle that a click is in", () => {
  it("is one of the four of two lines that cross", () => {
    const cross = [side("a", 0, 0, 200, 0), side("b", 100, -100, 100, 100)];
    expect(ends(cross, 120, -20)).toEqual([[100, 0], [200, 0], [100, -100]]);
    expect(ends(cross, 80, 20)).toEqual([[100, 0], [0, 0], [100, 100]]);
  });
  it("is only inside two sides that end at a corner", () => {
    const corner = [side("a", 0, 0, 100, 0), side("b", 0, 0, 50, 90)];
    expect(ends(corner, 30, 15)).toEqual([[0, 0], [100, 0], [50, 90]]);
    expect(ends(corner, -20, 15)).toBeNull();
    expect(ends(corner, 30, 15, 20)).toBeNull();
  });
  it("is the smallest one around the click when more lines go out of the corner", () => {
    const three = [side("a", 0, 0, 100, 0), side("b", 0, 0, 0, 100), side("c", 0, 0, 80, 80)];
    expect(ends(three, 40, 15)).toEqual([[0, 0], [100, 0], [80, 80]]);
    expect(ends(three, 15, 40)).toEqual([[0, 0], [0, 100], [80, 80]]);
  });
  it("is found where only the continuations meet, and says what is missing", () => {
    const apart = [side("a", 30, 0, 130, 0), side("b", 0, 40, 0, 140)];
    const angle = angleAt(apart, { x: 20, y: 20 }, 90)!;
    expect(angle.p).toEqual({ x: 0, y: 0 });
    expect(angle.more).toEqual([[{ x: 0, y: 0 }, { x: 30, y: 0 }], [{ x: 0, y: 0 }, { x: 0, y: 40 }]]);
    // a corner that is really there comes first, also when it's further
    expect(ends([...apart, side("c", 60, 0, 60, 90)], 45, 20)).toEqual([[60, 0], [30, 0], [60, 90]]);
  });
  it("isn't between parallel lines", () => {
    expect(ends([side("a", 0, 0, 100, 0), side("b", 0, 20, 100, 20)], 50, 10)).toBeNull();
  });
});
describe("letters of angles", () => {
  it("go on from the ones on the board", () => {
    expect(nextGreek([])).toBe("α");
    expect(nextGreek(["α", "A", "γ"])).toBe("β");
  });
});
