import { describe, expect, it } from "vitest";
import type { Answer } from "../draw/answers";
import { parseExpr, toNotebook } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { jointDensity, jointTable } from "./joint";
import { sideTex, swap, type Region, type Side } from "./region";

const e = parseExpr;
const R = (outer: "x" | "y", a: number, b: number, low: string, high: string): Region => {
  const side = (s: string): Side => (s === "inf" ? Infinity : s === "-inf" ? -Infinity : e(s));
  return { outer, a, b, low: side(low), high: side(high) };
};
const valid = (answers: Answer[]) => {
  for (const { answer, question } of answers) {
    expect(answer).not.toMatch(/NaN|undefined|Infinity/);
    for (const latex of mathFragments(parseParagraph(`${answer}\n${question ?? ""}`))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  }
};
const triangle = R("y", 0, 1, "0", "y"); // 0 < x < y < 1

describe("the order of integration", () => {
  const zones = (r: Region) => swap(r)?.map((z) => [z.from, z.to, z.parts.map((p) => `${sideTex(p.low)}..${sideTex(p.high)}`).join(" | ")]);
  it.each([
    ["triangle", triangle, [[0, 1, "x..1"]]],
    ["y from x² to x", R("x", 0, 1, "x^2", "x"), [[0, 1, "y..\\sqrt{y}"]]],
    ["two zones", R("x", 0, 2, "0", "2-x"), [[0, 2, "0..2-y"]]],
    ["infinite", R("x", 0, Infinity, "x", "inf"), [[0, Infinity, "0..y"]]],
    ["a parabola gives two branches", R("x", -1, 1, "0", "x^2"), [[0, 1, "-1..-\\sqrt{y} | \\sqrt{y}..1"]]],
    ["a trapezoid splits", R("y", 0, 1, "y", "3-y"), [[0, 1, "0..x"], [1, 2, "0..1"], [2, 3, "0..3-x"]]],
  ] as [string, Region, unknown[]][])("%s", (_, r, expected) => expect(zones(r)).toEqual(expected));
});

describe("a joint density", () => {
  it("f = 2 on the triangle", () => {
    const r = jointDensity(e("2"), triangle);
    expect(toNotebook(r.fx.zones![0].f)).toMatch(/^2-2 x$|^-2 x\+2$/);
    expect(toNotebook(r.fy.zones![0].f)).toBe("2 y");
    expect([r.ex, r.ey, r.cov, r.rho]).toEqual([1 / 3, 2 / 3, 1 / 36, 1 / 2].map((v) => expect.closeTo(v, 9)));
    expect(r.independent).toBe(false);
    expect(r.answers.find((a) => a.id === "cov")!.answer).toContain("=\\frac{1}{36}");
    expect(r.answers.find((a) => a.id === "given-y")!.answer).toContain("E(X\\mid Y=y)=\\frac{1}{2} y");
    expect(r.answers.find((a) => a.id === "given-x")!.answer).toMatch(/E\(Y\\mid X=x\)=\\frac\{1\}\{2\} x\+\\frac\{1\}\{2\}/);
    expect(r.answers.find((a) => a.id === "given-x")!.answer).toContain("=\\frac{1}{1-x}$");
    valid(r.answers);
    const whole = r.answers.filter((a) => /^(mean-of|parts-of)/.test(a.id));
    expect(whole.map((a) => [a.id, a.verified])).toEqual([["mean-of-Y", true], ["parts-of-VY", true], ["mean-of-X", true], ["parts-of-VX", true]]);
    expect(whole[2].answer).toContain("$E(X\\mid Y)=\\frac{1}{2} Y$");
    expect(whole[1].answer).toContain("V(Y\\mid X)=\\frac{1}{12} X^{2}-\\frac{1}{6} X+\\frac{1}{12}");
  });
  it("independent exponentials, and a dependent pair on a rectangle", () => {
    const r = jointDensity(e("2ℯ^(-x-2y)"), R("x", 0, Infinity, "0", "inf"));
    expect(r.independent).toBe(true);
    expect([r.ex, r.ey, r.cov]).toEqual([1, 0.5, 0].map((v) => expect.closeTo(v, 8)));
    valid(r.answers);
    const s = jointDensity(e("x+y"), R("x", 0, 1, "0", "1"));
    expect(s.independent).toBe(false);
    expect(s.cov).toBeCloseTo(-1 / 144, 9);
    expect(toNotebook(s.fx.zones![0].f)).toBe("x+\\frac{1}{2}");
    valid(s.answers);
  });
  it.each([
    ["e^(-y), 0 < x < y", "ℯ^(-y)", R("x", 0, Infinity, "x", "inf"), 1, 2],
    ["1/x, 0 < y < x < 1", "1/x", R("x", 0, 1, "0", "x"), 0.5, 0.25],
    ["trapezoid", "1/2", R("y", 0, 1, "y", "3-y"), 1.5, 5 / 12],
    ["unit disc", "1/π", R("x", -1, 1, "-sqrt(1-x^2)", "sqrt(1-x^2)"), 0, 0],
  ] as [string, string, Region, number, number][])("%s", (_, f, r, ex, ey) => {
    const j = jointDensity(e(f), r);
    expect(j.fx.zones && j.fy.zones, JSON.stringify(j.answers, null, 1)).toBeTruthy();
    expect(j.ex).toBeCloseTo(ex, 7);
    expect(j.ey).toBeCloseTo(ey, 7);
    expect(j.independent).toBe(false);
    for (const a of j.answers) expect(a.verified, a.id).not.toBe(false);
    valid(j.answers);
  });
  it("x e^(-x(y+1)): a coefficient that has the other letter", () => {
    const j = jointDensity(e("x*ℯ^(-x*(y+1))"), R("x", 0, Infinity, "0", "inf"));
    expect(toNotebook(j.fx.zones![0].f)).toBe("e^{-x}");
    expect(j.fy.zones, JSON.stringify(j.answers.map((a) => a.answer))).not.toBeNull();
    valid(j.answers); // E(Y) is infinite, and it is said so
  });
  it("finds the constant, and explains a wrong one", () => {
    const j = jointDensity(e("c*x*y"), triangle, "c");
    expect(toNotebook(j.f)).toBe("8 x y");
    expect(j.answers[0].answer).toContain("c=8");
    expect(() => jointDensity(e("1"), triangle)).toThrow("1/2 ולא 1. כדי שיצא 1 צריך לכפול ב-2");
    expect(() => jointDensity(e("2"), R("x", 0, 1, "1", "x"))).toThrow(/גדול מהעליון/);
  });
});

describe("a joint table", () => {
  it("marginals, covariance and dependence", () => {
    const r = jointTable({ xs: [0, 1], ys: [0, 1, 2], p: [[1 / 8, 1 / 4, 1 / 8], [1 / 4, 1 / 8, null]], fractions: true });
    expect(r.p[1][2]).toBeCloseTo(1 / 8, 12);
    expect(r.cov).toBeCloseTo(3 / 8 - 0.5 * (3 / 8 + 0.5), 12);
    expect(r.independent).toBe(false);
    valid(r.answers);
    const answer = (id: string) => r.answers.find((a) => a.id === id)!;
    for (const id of ["mean-of-Y", "parts-of-VY", "mean-of-X", "parts-of-VX"]) expect(answer(id).verified, id).toBe(true);
    expect(answer("mean-of-Y").answer).toContain("=\\frac{7}{8}$");
    expect(answer("parts-of-VY").answer).toContain("=\\frac{19}{32}+\\frac{1}{64}=\\frac{39}{64}$");
    // a value of X that never happens is left out
    valid(jointTable({ xs: [-2, 0, 1], ys: [-1, 3], p: [[0.2, 0.3], [0, 0], [0.1, 0.4]], fractions: false }).answers);
    expect(jointTable({ xs: [0, 1], ys: [0, 1], p: [[0.12, 0.28], [0.18, 0.42]], fractions: false }).independent).toBe(true);
    // zero covariance without independence
    const z = jointTable({ xs: [-1, 0, 1], ys: [0, 1], p: [[0, 1 / 3], [1 / 3, 0], [0, 1 / 3]], fractions: true });
    expect([z.cov, z.independent]).toEqual([0, false]);
    expect(z.answers.find((a) => a.id === "cov")!.answer).toContain("ובכל זאת");
    expect(() => jointTable({ xs: [0], ys: [0, 1], p: [[0.5, 0.4]], fractions: false })).toThrow("0.9 ולא 1");
  });
});
