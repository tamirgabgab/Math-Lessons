import { describe, expect, it } from "vitest";
import { at, type Arc } from "../instruments/geometry";
import { angleText, arcOf, between, drawingsOf, equationsOf, outlineOf, readAngle, rest, type SectorText } from "./sector";

const circle = { c: { x: 100, y: 100 }, r: 50 };
const arc: Arc = { ...circle, from: -90, sweep: 60 };
const text = (more: Partial<SectorText> = {}): SectorText => ({ segment: false, radians: false, angle: "", r: "r", ...more });

describe("a sector of a circle", () => {
  it("is read back from its outline, also after a reflection", () => {
    for (const segment of [false, true]) for (const sweep of [1, 60, 90, 180, 250, 355]) {
      const back = arcOf(outlineOf({ ...arc, sweep }, segment), segment)!;
      expect(back.sweep).toBeCloseTo(sweep);
      expect(back.r).toBeCloseTo(50);
      expect(back.c.x).toBeCloseTo(100);
      expect(back.from).toBeCloseTo(-90);
    }
    const mirrored = arcOf(outlineOf(arc, false).map((p) => ({ x: 200 - p.x, y: p.y })), false)!;
    expect([mirrored.sweep, mirrored.from].map(Math.round)).toEqual([60, -150]);
  });
  it("goes the short way between two places, and the rest is the other one", () => {
    expect(between(circle, 10, 100)).toMatchObject({ from: 10, sweep: 90 });
    expect(between(circle, 170, -170)).toMatchObject({ from: 170, sweep: 20 });
    expect(between(circle, 30, -30)).toMatchObject({ from: -30, sweep: 60 });
    expect(between(circle, 30, 30)).toBeNull();
    expect(rest(rest(arc)).sweep).toBe(60);
    expect(rest(arc)).toMatchObject({ from: -30, sweep: 300 });
  });
  it("the angle is a size or a letter", () => {
    expect(angleText(60, false)).toBe("60°");
    expect(angleText(60.0000000001, true)).toBe("π/3");
    expect(readAngle("72°", false)).toEqual({ sweep: 72, angle: "" });
    expect(readAngle("22,5", false).sweep).toBe(22.5);
    expect(readAngle("π/3", true).sweep).toBeCloseTo(60);
    expect(readAngle("alpha", false)).toEqual({ angle: "α" });
    expect(readAngle(" ", false)).toEqual({ angle: "" });
    for (const [bad, rad] of [["360", false], ["0", false], ["60", true]] as const) expect(() => readAngle(bad, rad)).toThrow("בין 0");
  });
  it("draws a square for 90, and the chord of a segment", () => {
    const { lines, marks } = drawingsOf({ ...arc, sweep: 90 }, text());
    expect(lines[0].lines).toHaveLength(2);
    expect(marks[0]).toMatchObject({ lines: [{ points: { length: 3 } }] });
    expect(marks[0].text).toBeUndefined();
    const segment = drawingsOf(arc, text({ segment: true, angle: "α", r: "" }));
    expect(segment.lines[0].lines.map((l) => Boolean(l.dashed))).toEqual([true, true, false]);
    expect(segment.lines[0].lines[2].points[1]).toEqual(at(circle.c, 50, -30));
    expect(segment.marks.map((m) => m.text?.value)).toEqual(["α"]);
  });
  it("writes the length of the arc and the area", () => {
    expect(equationsOf(60, text({ r: "6" }))).toEqual(["\\ell=\\frac{60}{360}\\cdot 2\\pi\\cdot 6=2 \\pi\\approx 6.283", "S=\\frac{60}{360}\\cdot \\pi\\cdot 6^{2}=6 \\pi\\approx 18.85"]);
    expect(equationsOf(60, text())).toEqual(["\\ell=\\frac{60}{360}\\cdot 2\\pi r=\\frac{\\pi}{3} r\\approx 1.047 r", "S=\\frac{60}{360}\\cdot \\pi r^{2}=\\frac{\\pi}{6} r^{2}\\approx 0.524 r^{2}"]);
    expect(equationsOf(60, text({ angle: "α", radians: true }))).toEqual(["\\ell=\\alpha r", "S=\\frac{1}{2}\\alpha r^{2}"]);
    expect(equationsOf(60, text({ r: "6", radians: true }))[1]).toBe("S=\\frac{1}{2}\\cdot \\frac{\\pi}{3}\\cdot 6^{2}=6 \\pi\\approx 18.85");
    expect(equationsOf(60, text({ angle: "α", r: "R1" }))[0]).toBe("\\ell=\\frac{\\alpha}{360}\\cdot 2\\pi R_{1}");
  });
  it("the area of a segment is without the triangle", () => {
    expect(equationsOf(60, text({ segment: true, r: "6" }))[1]).toBe("S=\\frac{60}{360}\\cdot \\pi\\cdot 6^{2}-\\frac{1}{2}\\cdot 6^{2}\\cdot \\sin 60^{\\circ}=6 \\pi-9\\sqrt{3}\\approx 3.261");
    expect(equationsOf(180, text({ segment: true, r: "2" }))[1]).toMatch(/=2 \\pi\\approx 6.283$/);
    // the triangle is added when the angle is over 180
    expect(equationsOf(270, text({ segment: true, r: "2" }))[1]).toMatch(/=3 \\pi\+2\\approx 11.425$/);
    expect(equationsOf(60, text({ segment: true }))[1]).toContain("=\\left(\\frac{\\pi}{6}-\\frac{\\sqrt{3}}{4}\\right) r^{2}\\approx 0.091 r^{2}");
  });
  it("what is typed with a sign or a coefficient gets brackets", () => {
    expect(equationsOf(60, text({ angle: "x+1", radians: true, segment: true }))).toEqual(["\\ell=\\left(x+1\\right) r", "S=\\frac{1}{2}\\left(x+1\\right) r^{2}-\\frac{1}{2} r^{2} \\sin \\left(x+1\\right)"]);
    expect(equationsOf(60, text({ r: "2R" }))).toEqual(["\\ell=\\frac{60}{360}\\cdot 2\\pi\\cdot 2R=\\frac{\\pi}{3}\\cdot 2R\\approx 1.047\\cdot 2R", "S=\\frac{60}{360}\\cdot \\pi\\cdot \\left(2R\\right)^{2}=\\frac{\\pi}{6}\\cdot \\left(2R\\right)^{2}\\approx 0.524\\cdot \\left(2R\\right)^{2}"]);
    expect(equationsOf(60, text({ r: "x+1", angle: "α" }))[0]).toBe("\\ell=\\frac{\\alpha}{360}\\cdot 2\\pi \\left(x+1\\right)");
    expect(equationsOf(60, text({ r: "2π" }))[1]).toContain("\\left(2\\pi\\right)^{2}");
    expect(equationsOf(60, text({ r: "2,5" }))[0]).toMatch(/2\.5.*\\approx 2\.618$/);
  });
  it("in radians the numbers that are written give what is after them", () => {
    expect(equationsOf(37, text({ r: "5", radians: true }))[0]).toBe("\\ell=\\frac{37\\pi}{180}\\cdot 5\\approx 3.229");
    expect(equationsOf(50, text({ r: "5", radians: true }))[0]).toMatch(/^\\ell=\\frac\{5 ?\\pi\}\{18\}/);
  });
  it("the sign says if it's in degrees or in radians", () => {
    expect(readAngle("π/3", false).sweep).toBeCloseTo(60);
    expect(readAngle("60°", true).sweep).toBe(60);
  });
  it("numbers that come from nothing known are only about equal", () => {
    expect(equationsOf(47.3, text({ segment: true, r: "√3" }))[1]).toMatch(/\\left\(\\sqrt\{3\}\\right\)\^\{2\}.*\\approx [\d.]+$/);
  });
});
