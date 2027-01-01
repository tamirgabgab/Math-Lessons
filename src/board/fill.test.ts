import { describe, expect, it } from "vitest";
import { contains } from "../forces/forces";
import { areaAt, followed, type Wall } from "./fill";
import type { Point } from "./placement";

const line = (id: string, ...list: [number, number][]): Wall => ({ id, points: list.map(([x, y]) => ({ x, y })) });
const circle = (id: string, x: number, y: number, r: number): Wall => ({ id, points: Array.from({ length: 49 }, (_, i) => ({ x: x + r * Math.cos((i * Math.PI) / 24), y: y + r * Math.sin((i * Math.PI) / 24) })) });
const area = (points: readonly Point[]) => Math.abs(points.reduce((s, p, i) => { const q = points[(i + 1) % points.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2);
const at = (x: number, y: number) => ({ x, y });
const sorted = (points: readonly Point[]) => [...new Set(points.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`))].sort();

describe("the area that lines close", () => {
  it("a triangle from three lines, up to its exact corners", () => {
    const found = areaAt(at(60, 60), [line("a", [0, 0], [200, 0]), line("b", [200, 0], [0, 150]), line("c", [0, 150], [0, 0])])!;
    expect(found.of.sort()).toEqual(["a", "b", "c"]);
    expect(sorted(found.points)).toEqual(["0,0", "0,150", "200,0"]);
    expect(found.points[0]).toEqual(found.points.at(-1));
  });
  it("lines that go on after they meet, and only the part where the click was", () => {
    const walls = [line("a", [-50, 0], [300, 0]), line("b", [0, -50], [0, 300]), line("c", [-20, 220], [220, -20]), line("d", [50, -50], [50, 300])];
    expect(sorted(areaAt(at(20, 50), walls)!.points)).toEqual(["0,0", "0,200", "50,0", "50,150"]);
    const right = areaAt(at(80, 40), walls)!;
    expect(sorted(right.points)).toEqual(["200,0", "50,0", "50,150"]);
    expect(right.of.sort()).toEqual(["a", "c", "d"]);
  });
  it("between a circle and a chord", () => {
    const found = areaAt(at(0, 80), [circle("o", 0, 0, 100), line("chord", [-120, 50], [120, 50])])!;
    // r²(θ − sin θ)/2 with θ = 2π/3
    expect(area(found.points) / (5000 * ((2 * Math.PI) / 3 - Math.sin((2 * Math.PI) / 3)))).toBeCloseTo(1, 1);
    expect(found.of.sort()).toEqual(["chord", "o"]);
  });
  it("a ring: what another shape closes isn't in it, but what is written inside is", () => {
    const found = areaAt(at(80, 0), [circle("big", 0, 0, 100), circle("small", 0, 0, 50), circle("letter", -75, 0, 6)])!;
    expect(area(found.points) / (Math.PI * 7500)).toBeCloseTo(1, 1);
    expect(found.of.sort()).toEqual(["big", "small"]);
    expect([contains(found.points, at(0, 0)), contains(found.points, at(-75, 0)), contains(found.points, at(75, 10))]).toEqual([false, true, true]);
  });
  it("a small gap between two lines is closed, and a big one isn't", () => {
    const open = (gap: number) => [line("a", [0, 0], [200, 0], [200, 150], [0, 150], [0, gap])];
    expect(area(areaAt(at(100, 70), open(0))!.points)).toBeCloseTo(30000, -2);
    expect(area(areaAt(at(100, 70), open(15))!.points)).toBeCloseTo(30000, -2);
    expect(areaAt(at(100, 70), open(60))).toBeNull();
  });
  it("outside, and with nothing on the page", () => {
    expect(areaAt(at(500, 500), [circle("o", 0, 0, 100)])).toBeNull();
    expect(areaAt(at(0, 0), [])).toBeNull();
  });
  it("a wide drawing", () => {
    const found = areaAt(at(0, 0), [line("a", [-3000, -2000], [3000, -2000], [3000, 2000], [-3000, 2000], [-3000, -2000])])!;
    expect(sorted(found.points)).toEqual(["-3000,-2000", "-3000,2000", "3000,-2000", "3000,2000"]);
  });
  it("a big shape inside a big area", () => {
    const box = (id: string, w: number, h: number) => line(id, [-w, -h], [w, -h], [w, h], [-w, h], [-w, -h]);
    const found = areaAt(at(-700, 0), [box("a", 800, 550), box("b", 500, 400)])!;
    expect(area(found.points) / (1600 * 1100 - 1000 * 800)).toBeCloseTo(1, 2);
  });
  it("an open place on a page full of writing is answered in a moment", () => {
    const words = Array.from({ length: 600 }, (_, i) => line(`w${i}`, ...Array.from({ length: 80 }, (_, k): [number, number] => [(i % 30) * 50 + 15 * Math.cos(k / 9), Math.floor(i / 30) * 60 + 20 * Math.sin(k / 11)])));
    const since = performance.now();
    expect(areaAt(at(725, 568), words)).toBeNull();
    expect(performance.now() - since).toBeLessThan(2500);
  });
  it("follows the sides of a shape that changed", () => {
    const [was, now] = [line("", [0, 0], [100, 0], [0, 100], [0, 0]).points, line("", [0, 0], [200, 0], [0, 50], [0, 0]).points];
    expect(followed([at(50, 0), at(100, 0), at(0, 50)], was, now)).toEqual([at(100, 0), at(200, 0), at(0, 25)]);
    // what is on another line stays
    expect(followed([at(50, 0), at(-80, 40)], was, now)).toEqual([at(100, 0), at(-80, 40)]);
  });
});
