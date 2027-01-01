import { describe, expect, it } from "vitest";
import { measured, toggled } from "./labels";
import type { Point } from "./placement";
import { toScale } from "./toScale";

const shape = (...p: [number, number][]): Point[] => [...p, p[0]].map(([x, y]) => ({ x, y }));
const triangle = shape([100, 300], [400, 300], [220, 100]);
const len = (l: Point[], key: string) => { const { a, b } = measured(l, key)!; return Math.hypot(a.x - b.x, a.y - b.y); };
const deg = (l: Point[], key: string) => { const { a, b, p } = measured(l, key)!; const t = Math.atan2(a.y - p!.y, a.x - p!.x) - Math.atan2(b.y - p!.y, b.x - p!.x); return (Math.acos(Math.cos(t)) * 180) / Math.PI; };
const labels = (o: Record<string, string>) => new Map(Object.entries(o));

describe("a drawing by the sizes that are written on it", () => {
  it.each<[string, Record<string, string>, number]>([
    ["two sides and the angle between them", { s0: "5", s2: "6", a0: "60°" }, Math.sqrt(31)],
    ["three sides", { s0: "3", s2: "4", s1: "5" }, 5],
    ["roots and units", { s0: "√41 ס״מ", s2: "4 ס״מ", a0: "90°" }, Math.sqrt(57)],
    ["a wide angle that was drawn as a narrow one", { s0: "5", s2: "5", a0: "150°" }, 10 * Math.sin((75 * Math.PI) / 180)],
  ])("%s", (_, sizes, third) => {
    const now = toScale(triangle, labels(sizes));
    const unit = len(now, "s1") / third;
    for (const [key, text] of Object.entries(sizes)) {
      if (key[0] === "a") expect(deg(now, key)).toBeCloseTo(parseFloat(text), 4);
      else expect(len(now, key) / unit).toBeCloseTo({ "√41 ס״מ": Math.sqrt(41) }[text] ?? parseFloat(text), 4);
    }
    // the base stays level, and the drawing stays about where it was and as big
    expect(now[0].y).toBeCloseTo(now[1].y, 6);
    expect(now[1].x).toBeGreaterThan(now[0].x);
    expect(len(now, "s0") + len(now, "s1") + len(now, "s2")).toBeCloseTo(len(triangle, "s0") + len(triangle, "s1") + len(triangle, "s2"), 4);
    expect(now[3]).toEqual(now[0]);
  });
  it("changes as little as it can when sizes are missing", () => {
    const now = toScale(triangle, labels({ s0: "5", s2: "6" }));
    expect(len(now, "s0") / len(now, "s2")).toBeCloseTo(5 / 6, 5);
    expect(Math.abs(deg(now, "a0") - deg(triangle, "a0"))).toBeLessThan(8);
  });
  it("one size alone only sets the unit", () => {
    toScale(triangle, labels({ s0: "5" })).forEach((p, i) => { expect(p.x).toBeCloseTo(triangle[i].x, 4); expect(p.y).toBeCloseTo(triangle[i].y, 4); });
  });
  it("knows lines, marks and letters", () => {
    const height = new Map([...toggled(triangle, new Map(), "h2.0"), ["h2.0s", "4"], ["s0", "10"]]);
    const now = toScale(triangle, height);
    expect(len(now, "h2.0s") / len(now, "s0")).toBeCloseTo(0.4, 5);
    const legs = toScale(triangle, labels({ s1: "x", s2: "x", a2: "40°" }));
    expect(len(legs, "s1")).toBeCloseTo(len(legs, "s2"), 3);
    expect(deg(legs, "a0")).toBeCloseTo(70, 3);
    const four = shape([100, 300], [420, 300], [330, 120], [150, 100]);
    const trapezoid = toScale(four, labels({ "/s0": "1", "/s2": "1", "=s1": "1", "=s3": "1", s0: "10", s2: "4", s1: "5" }));
    expect(trapezoid[2].y).toBeCloseTo(trapezoid[3].y, 3);
    expect(len(trapezoid, "s3") / len(trapezoid, "s0")).toBeCloseTo(0.5, 4);
  });
  it("keeps a rectangle and a diamond what they are", () => {
    const box = toScale(shape([0, 0], [100, 0], [100, 100], [0, 100]), labels({ s0: "8", s1: "3" }), "rectangle");
    expect([deg(box, "a0"), deg(box, "a2"), len(box, "s2") / len(box, "s1")].map((v) => Number(v.toFixed(4)))).toEqual([90, 90, 2.6667]);
    const diamond = toScale(shape([50, 0], [100, 50], [50, 100], [0, 50]), labels({ a0: "60°" }), "diamond");
    expect(deg(diamond, "a1")).toBeCloseTo(120, 4);
    expect(len(diamond, "s0")).toBeCloseTo(len(diamond, "s1"), 4);
  });
  it("works on lines that aren't closed", () => {
    const now = toScale([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 150, y: -80 }], labels({ s0: "2", s1: "1", a1: "90°" }));
    expect([deg(now, "a1"), len(now, "s0") / len(now, "s1")].map((v) => Number(v.toFixed(4)))).toEqual([90, 2]);
  });
  it("an open line of several parts, whose ends don't meet", () => {
    const now = toScale([[0, 0], [100, 0], [150, 80], [260, 100]].map(([x, y]) => ({ x, y })), labels({ s0: "1", s1: "2", s2: "3", a2: "100°" }));
    expect([len(now, "s1") / len(now, "s0"), len(now, "s2") / len(now, "s0"), deg(now, "a2")].map((v) => Number(v.toFixed(3)))).toEqual([2, 3, 100]);
  });
  it("accepts sizes that were rounded", () => {
    for (const angles of [{ a0: "90", a1: "53.13", a2: "36.87" }, { a1: "53°" }] as Record<string, string>[]) {
      const now = toScale(triangle, labels({ s0: "3", s2: "4", s1: "5", ...angles }));
      expect(len(now, "s1") / len(now, "s0")).toBeCloseTo(5 / 3, 3);
      expect(deg(now, "a0")).toBeCloseTo(90, 1);
    }
    expect(() => toScale(triangle, labels({ s0: "3", s2: "4", s1: "5", a1: "50°" }))).toThrow("סותרות");
    expect(() => toScale(triangle, labels({ a0: "60", a1: "70", a2: "51" }))).toThrow(/180°.*181°/);
  });
  it("reads units", () => {
    const now = toScale(triangle, labels({ s0: "2 m", s2: "150 ס״מ" }));
    expect(len(now, "s0") / len(now, "s2")).toBeCloseTo(4 / 3, 4);
    expect(() => toScale(triangle, labels({ s0: "2 m", s2: "3" }))).toThrow("חלק בלי");
  });
  it.each<[string, Record<string, string>, RegExp]>([
    ["angles", { a0: "60°", a1: "70°", a2: "80°" }, /180°.*210°/],
    ["sides", { s0: "1", s1: "2", s2: "5" }, /צלע אחת/],
    ["sides with dimension lines", { "-s0": "1", s1: "2", "-s2": "5" }, /צלע אחת/],
    ["a right angle", { s0: "3", s1: "9", s2: "4", a0: "90°" }, /סותרות|צלע/],
    ["no sizes", { v0: "A", s0: "x+2" }, /כותבים קודם/],
    ["zero", { s0: "0" }, /חיובי/],
  ])("says what is wrong: %s", (_, sizes, message) => {
    expect(() => toScale(triangle, labels(sizes))).toThrow(message);
  });
});
