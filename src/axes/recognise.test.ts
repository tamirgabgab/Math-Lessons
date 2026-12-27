import { describe, expect, it } from "vitest";
import { toY } from "../sim/plane";
import { FIRST, readAxes } from "./axes";
import { recognise } from "./recognise";

const axes = readAxes(FIRST);
const r = String.raw;
/** Drawn by a hand that shakes: up to 3 on the picture, in a way that repeats itself. */
const by = (at: (t: number) => [number, number], a = axes, shake = 3, n = 90) =>
  Array.from({ length: n + 1 }, (_, i) => at(i / n)).map(([x, y], i) => ({ x: a.plane.X(x) + shake * Math.sin(i * 0.7), y: a.plane.Y(y) + shake * Math.cos(i * 0.45) }));
const graph = (f: (x: number) => number, from: number, to: number, a = axes, shake = 3) => by((t) => [from + (to - from) * t, f(from + (to - from) * t)], a, shake);
const circle = (x: number, y: number, radius: number, part = 1, a = axes) => by((t) => [x + radius * Math.cos(2 * Math.PI * part * t + 0.4), y + radius * Math.sin(2 * Math.PI * part * t + 0.4)], a);
const latex = (points: ReturnType<typeof by>, a = axes) => recognise(points, a).latex;

describe("the equation of what was drawn on axes", () => {
  it.each([
    [(x: number) => 2 * x + 1, -2.4, 1.6, "y=2x+1"],
    [(x: number) => -x + 3, -1.3, 5.2, "y=-x+3"],
    [(x: number) => x / 2 - 2, -4, 5, r`y=\frac{1}{2}x-2`],
    [(x: number) => 0.605 * x + 0.97, -4.6, 5, r`y=\frac{3}{5}x+1`],
    [(x: number) => (-2 * x) / 3, -5, 5, r`y=-\frac{2}{3}x`],
    [(x: number) => 3 * x - 1.1, -1.1, 1.8, "y=3x-1"],
    [(x: number) => 0.03 * x + 2.1, -4, 4, "y=2"],
    [(x: number) => 2 * x + 0.5, -2, 1.5, r`y=2x+\frac{1}{2}`],
    [(x: number) => 3 * x + 0.5, -1.5, 1.3, r`y=3x+\frac{1}{2}`],
    [(x: number) => -2 * x + 1.5, -1.5, 3, r`y=-2x+\frac{3}{2}`],
  ])("finds a line (%#)", (f, from, to, answer) => expect(latex(graph(f, from, to))).toBe(answer));
  it("finds an upright line", () => expect(latex(by((t) => [-2.9, -3 + 6 * t]))).toBe("x=-3"));
  it.each([
    [(x: number) => x * x, -2.1, 2.1, "y=x^{2}"],
    [(x: number) => (x - 1) ** 2 - 4, -1.8, 3.9, r`y=\left(x-1\right)^{2}-4`],
    [(x: number) => -((x + 2) ** 2) / 2 + 3, -5.8, 1.6, r`y=-\frac{1}{2}\left(x+2\right)^{2}+3`],
    [(x: number) => 2.1 * (x - 0.1) ** 2 - 2.9, -1.8, 1.9, "y=2x^{2}-3"],
    [(x: number) => x * x - 3, -0.2, 2.8, "y=x^{2}-3"],
    [(x: number) => (x * x) / 4, -4.2, 4.2, r`y=\frac{1}{4}x^{2}`],
  ])("finds a parabola (%#)", (f, from, to, answer) => expect(latex(graph(f, from, to))).toBe(answer));
  it.each([
    [0, 0, 3, "x^{2}+y^{2}=9"],
    [2.1, -1.1, 1.9, r`\left(x-2\right)^{2}+\left(y+1\right)^{2}=4`],
    [-1, 1, 2.5, r`\left(x+1\right)^{2}+\left(y-1\right)^{2}=\frac{25}{4}`],
  ])("finds a circle (%#)", (x, y, radius, answer) => expect(latex(circle(x, y, radius))).toBe(answer));

  it("moves the drawing to the exact place, inside its own range", () => {
    const { shape } = recognise(graph((x) => 2.05 * x + 0.9, -2, 1.5), axes);
    const back = "points" in shape ? shape.points.map((p) => [axes.plane.toX(p.x), toY(axes.plane, p.y)]) : [];
    expect(back).toHaveLength(2);
    for (const [x, y] of back) expect(y).toBeCloseTo(2 * x + 1, 9);
    expect(Math.abs(back[0][0] + 2)).toBeLessThan(0.3);
    const round = recognise(circle(0, 0, 3), axes).shape;
    expect("box" in round && round.box.width).toBeCloseTo(axes.plane.X(6) - axes.plane.X(0), 6);
  });
  it("reads axes with other scales: a circle there is wide, and the marks are multiples of π", () => {
    const wide = readAxes({ ...FIRST, left: "-10", right: "10", bottom: "-5", top: "5", equal: false, stepX: "2" });
    expect(latex(circle(0, 0, 4, 1, wide), wide)).toBe("x^{2}+y^{2}=16");
    const pi = readAxes({ ...FIRST, left: "-2π", right: "2π", stepX: "π/2", equal: false });
    expect(latex(by((t) => [Math.PI / 2, -3 + 6 * t], pi), pi)).toMatch(/^x=\\frac\{\s*\\pi\}\{2\}$/);
    expect(latex(graph((x) => x / 2, -6, 6, pi), pi)).toBe(r`y=\frac{1}{2}x`);
    expect(latex(graph((x) => (2 * x) / Math.PI, -6, 6, pi), pi)).toBe(r`y=\frac{2}{\pi}x`);
    expect(latex(graph((x) => (x * x) / 4 - 3, -5.5, 5.5, pi), pi)).toBe(r`y=\frac{1}{4}x^{2}-3`);
  });
  it("says why when it's something else", () => {
    expect(() => latex(by((t) => [-3 + 6 * t, 2 * Math.sin(6 * t)]))).toThrow("לא זיהיתי");
    expect(() => latex(by((t) => [(4 * t - 2) ** 2, 4 * t - 2]))).toThrow("למעלה או למטה");
    expect(() => latex(by((t) => [4 * Math.cos(2 * Math.PI * t), 1.5 * Math.sin(2 * Math.PI * t)]))).toThrow("אליפסה");
    expect(() => latex(graph((x) => (x + 4) ** 2 / 4 - 3, -3, 1))).toThrow("קודקוד");
  });
});
