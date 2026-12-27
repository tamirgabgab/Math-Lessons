import { describe, expect, it } from "vitest";
import { angleMark, isRight, nextLetter, spotsOf, textPlace, written } from "./labels";

const triangle = [{ x: 0, y: 100 }, { x: 100, y: 100 }, { x: 0, y: 0 }, { x: 0, y: 100 }];
const spot = (line: { x: number; y: number }[], key: string) => spotsOf(line).find((s) => s.key === key)!;
const center = (line: { x: number; y: number }[], key: string, w = 14, h = 26) => { const p = textPlace(spot(line, key), w, h); return { x: p.x + w / 2, y: p.y + h / 2 }; };

describe("the places of the labels", () => {
  it("has a corner, a side and an angle for each corner of a closed shape, and less for a line", () => {
    expect(spotsOf(triangle).map((s) => s.key)).toEqual(["v0", "s0", "a0", "v1", "s1", "a1", "v2", "s2", "a2"]);
    expect(spotsOf(triangle.slice(0, 2)).map((s) => s.key)).toEqual(["v0", "s0", "v1"]);
    expect(spotsOf(triangle.slice(0, 3)).map((s) => s.key)).toEqual(["v0", "s0", "v1", "s1", "a1", "v2"]);
  });
  it.each([triangle, [...triangle].reverse()])("writes outside the shape, and an angle inside it", (...line) => {
    for (const s of spotsOf(line)) {
      const c = center(line, s.key);
      const inside = c.x > 0 && c.y < 100 && c.y > c.x;
      expect([s.key, inside]).toEqual([s.key, s.kind === "angle"]);
    }
  });
  it("writes the length of a line over it, whichever way it was drawn", () => {
    const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    expect(center(line, "s0").y).toBeLessThan(-10);
    expect(center([...line].reverse(), "s0").y).toBeLessThan(-10);
    expect(center([{ x: 0, y: 0 }, { x: 0, y: 100 }], "s0").x).toBeGreaterThan(5);
  });
  it("goes further from a narrow corner", () => {
    const narrow = [{ x: 0, y: 0 }, { x: 300, y: 20 }, { x: 300, y: -20 }, { x: 0, y: 0 }];
    expect(center(narrow, "a0").x).toBeGreaterThan(center(triangle, "a0").x + 30);
  });
  it("has no angle at a flat corner", () => {
    expect(spotsOf([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }]).some((s) => s.kind === "angle")).toBe(false);
  });
});

describe("the mark of an angle", () => {
  it("is an arc from side to side, or a square", () => {
    const at = spot(triangle, "a0");
    const arc = angleMark(at, false);
    for (const p of arc) expect(Math.hypot(p.x, p.y - 100)).toBeCloseTo(at.arc!.r);
    expect(Math.abs(arc[0].x)).toBeLessThan(1e-9);
    expect(arc.at(-1)!.y).toBeCloseTo(100);
    expect(angleMark(at, true)).toHaveLength(3);
  });
});

describe("what is written", () => {
  it("adds degrees only to a number in an angle", () => {
    expect([written("angle", " 40 "), written("angle", "α"), written("angle", "2x"), written("side", "40"), written("angle", "90°")]).toEqual(["40°", "α", "2x", "40", "90°"]);
    expect(isRight(written("angle", "90"))).toBe(true);
  });
  it("gives the first free letter", () => {
    expect(nextLetter([])).toBe("A");
    expect(nextLetter(["A", "C", ""])).toBe("B");
    expect(nextLetter([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"])).toBe("A1");
  });
});
