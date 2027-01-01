import { describe, expect, it } from "vitest";
import { turned, turnedAngle, type Turn } from "./transform";

const at = (p: { x: number; y: number }) => [p.x, p.y].map((v) => Math.round(v * 1000) / 1000 + 0);
const line = (x1: number, y1: number, x2: number, y2: number): Turn => ({ kind: "reflect", a: { x: x1, y: y1 }, b: { x: x2, y: y2 } });

describe("reflection and a quarter of a turn", () => {
  it("in an upright, a level and a slanted line", () => {
    expect(at(turned({ x: 30, y: 5 }, line(10, 0, 10, 100)))).toEqual([-10, 5]);
    expect(at(turned({ x: 30, y: 5 }, line(0, 20, 7, 20)))).toEqual([30, 35]);
    expect(at(turned({ x: 30, y: 5 }, line(0, 0, 50, 50)))).toEqual([5, 30]);
  });
  it("a point on the line stays, and twice is the beginning", () => {
    const l = line(3, 4, 50, -20);
    expect(at(turned({ x: 3, y: 4 }, l))).toEqual([3, 4]);
    expect(at(turned(turned({ x: 30, y: 5 }, l), l))).toEqual([30, 5]);
  });
  it("clockwise on the screen, where y goes down, and back", () => {
    const mid = { x: 10, y: 10 };
    expect(at(turned({ x: 20, y: 10 }, { kind: "rotate", at: mid, way: 1 }))).toEqual([10, 20]);
    expect(at(turned({ x: 20, y: 10 }, { kind: "rotate", at: mid, way: -1 }))).toEqual([10, 0]);
  });
  it("the angle of a shape agrees with what happens to its sides", () => {
    for (const turn of [line(0, 0, 30, 10), line(5, 5, 5, 60), { kind: "rotate", at: { x: 3, y: 1 }, way: 1 }] as Turn[]) {
      const angle = 0.7;
      const [a, b] = [turned({ x: 0, y: 0 }, turn), turned({ x: Math.cos(angle), y: Math.sin(angle) }, turn)];
      const next = turnedAngle(angle, turn);
      expect(Math.cos(next)).toBeCloseTo(b.x - a.x);
      expect(Math.sin(next)).toBeCloseTo(b.y - a.y);
    }
  });
  it("keeps what goes along with a point", () => expect(turned({ x: 1, y: 2, p: 0.5 }, line(0, 0, 1, 0))).toEqual({ x: 1, y: -2, p: 0.5 }));
});
