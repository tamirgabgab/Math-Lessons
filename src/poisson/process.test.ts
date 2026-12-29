import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import { writer, type Told } from "../stats/conditioning";
import { chance, chanceTex, count, counting, duration, given, merging, splitting, twoSegments, waiting } from "./process";

const w = writer(true);
function text(a: Told): string {
  expect(broken(a)).toEqual([]);
  for (const x of a.answers) {
    expect(x.verified, x.title).not.toBe(false);
    expect(broken({ steps: [{ text: x.answer }], question: x.question }), x.title).toEqual([]);
  }
  const all = [a.told, ...a.steps.map((s) => `${s.why ?? ""} ${s.text ?? ""} ${s.latex ?? ""}`), ...a.answers.map((x) => `${x.question ?? ""} ${x.answer}`)].join("\n");
  expect(all).not.toMatch(/undefined|NaN|null|==|\+ ?-|= ?\\approx/);
  return all;
}

describe("a Poisson process", () => {
  it("a small number isn't written as √0", () => { for (const v of [5e-5, 1 / 150 ** 2]) expect(w.eq(v)).toMatch(/^\\approx [\d.]+ \\cdot 10/); });
  // the values are from the formulas, calculated by hand
  it.each<[string, () => Told, string[]]>([
    ["exactly", () => counting(3, 2, "eq", 4, w), ["Pois(6)", "\\frac{6^{4}}{4!}\\approx 0.1339", "\\sqrt{6}", "\\approx 0.0025"]],
    ["at least", () => counting(3, 0.5, "ge", 2, w), ["1-P(N(\\frac{1}{2})\\le 1)", "\\approx 0.4422"]],
    ["at most, many", () => counting(4, 2, "le", 6, w), ["\\dots+\\frac{8^{6}}{6!}", "\\approx 0.3134"]],
    ["at least 0", () => counting(4, 2, "ge", 0, w), ["=1"]],
    ["at least 1", () => counting(1, 2, "ge", 1, w), ["1-e^{-2}\\approx 0.8647"]],
    ["a small chance", () => waiting(40, 1, 1, 0.5, w), ["P(T_{1}>1)\\approx 4.25 \\cdot 10^{-18}", "P(T_{1}\\le 1)=1-P(T_{1}>1)\\approx 1"]],
    ["at most 0 of many", () => counting(40, 1, "le", 0, w), ["e^{-40}\\approx 4.25 \\cdot 10^{-18}"]],
    ["a small variance", () => waiting(60, 1, 0.02, 0, w), ["\\lambda^2}\\approx 2.78 \\cdot 10^{-4}"]],
    ["split, many", () => splitting(400, 0.1, 1, 30, 5, w), ["\\approx 0.0185"]],
    ["apart, many", () => twoSegments(300, { from: 0, to: 1, k: 170 }, { from: 0, to: 2, k: 170 }, w), ["10^{-"]],
    ["inside, impossible", () => twoSegments(2, { from: 0, to: 1, k: 5 }, { from: 0, to: 2, k: 3 }, w), ["N_2=3)=0", "לא יכולות להיות יותר"]],
    ["exactly 0", () => counting(1, 2, "eq", 0, w), ["e^{-2}\\approx 0.1353"]],
    ["the first", () => waiting(2, 1, 1, 3, w), ["Exp(2)", "P(T_{1}>1)\\approx 0.1353", "חוסר זיכרון", "f(t)=2e^{-2t}"]],
    ["the third", () => waiting(2, 3, 1, 0, w), ["\\Gamma(3,\\ 2)", "P(T_{3}>1)\\approx 0.6767", "=\\frac{3}{2}", "=\\frac{3}{4}"]],
    ["the first, a rate of 1", () => waiting(1, 1, 2, 0, w), ["f(t)=e^{-t}"]],
    ["apart", () => twoSegments(2, { from: 0, to: 1, k: 1 }, { from: 1, to: 3, k: 2 }, w), ["בלתי תלויים", "\\approx 0.0397", "Cov(N_1,N_2)=0"]],
    // X ~ Pois(1), Y ~ Pois(1), Z ~ Pois(2): e^-4 (1·1·2 + 1·1·2)
    ["with a common part", () => twoSegments(1, { from: 0, to: 2, k: 1 }, { from: 1, to: 4, k: 2 }, w), ["תלויים", "\\approx 0.0733", "\\lambda\\cdot 1=1", "\\sum_{i=0}^{1}"]],
    ["one inside the other", () => twoSegments(1, { from: 0, to: 2, k: 3 }, { from: 0, to: 1, k: 1 }, w), ["Pois(0)", "\\approx 0.375"]],
    ["split", () => splitting(6, 1 / 3, 1, 2, 3, w), ["=2,\\qquad", "Pois(4)", "\\approx 0.0529", "\\binom{5}{2}", "\\approx 0.3292"]],
    ["merged", () => merging(2, 3, 1, "eq", 4, w), ["Pois(5)", "\\approx 0.1755", "=\\frac{2}{5}", "=\\frac{1}{5}"]],
    ["merged, at least", () => merging(2, 3, 1, "ge", 4, w), ["\\approx 0.735"]],
    ["given the total", () => given(3, 10, 5, 4, "eq", 2, w), ["B\\left(5,\\ \\frac{2}{5}\\right)", "\\left(\\frac{2}{5}\\right)^{2}", "\\approx 0.3456", "=\\frac{5}{3}"]],
    ["given, at least", () => given(3, 10, 5, 4, "ge", 1, w), ["\\sum_{i=1}^{5}", "\\approx 0.9222"]],
    ["given one arrival", () => given(3, 2, 1, 1, "eq", 1, w), ["הגעה אחת", "=\\frac{1}{2}"]],
  ])("%s", (_, run, parts) => {
    const all = text(run());
    for (const p of parts) expect(all).toContain(p);
  });
  it("decimals stay decimals", () => expect(text(counting(0.4, 5, "eq", 1, writer(false)))).toContain("\\lambda=0.4"));
  it("refuses what isn't possible", () => {
    expect(() => count(2.5, "k")).toThrow(/מספר שלם/);
    expect(() => duration(0, "t")).toThrow(/חיובי/);
    expect(() => given(1, 2, 3, 5, "eq", 1, w)).toThrow(/קטן/);
    expect(() => given(1, 2, 3, 1, "eq", 4, w)).toThrow(/מתוך/);
    expect(() => twoSegments(1, { from: 2, to: 1, k: 1 }, { from: 0, to: 1, k: 0 }, w)).toThrow(/הראשון/);
  });
  it("probabilities add up to 1, also very small ones are written", () => {
    expect(chance("le", 3, 2.5) + chance("ge", 4, 2.5)).toBeCloseTo(1, 12);
    expect(chance("eq", 3, 0)).toBe(0);
    expect(chanceTex(1.234e-7)).toBe("\\approx 1.23 \\cdot 10^{-7}");
  });
});
