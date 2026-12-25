import { describe, expect, it } from "vitest";
import { parseExpr, toNotebook } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { extreme, transform, type Density, type TransformResult } from "./transform";

const X = (f: string, a: number, b: number, ...parameters: string[]): Density => ({ f: parseExpr(f), a, b, parameters });
const U = X("1", 0, 1);
const EXP = X("λ*ℯ^(-λ*x)", 0, Infinity, "λ");
const NORMAL = X("1/sqrt(2π)*ℯ^(-x^2/2)", -Infinity, Infinity);
const show = (r: TransformResult) => r.parts?.map((p) => [toNotebook(p.f), p.from, p.to]);
const valid = (r: TransformResult) => {
  for (const { answer, question } of r.answers) {
    expect(answer).not.toMatch(/NaN|undefined|Infinity/);
    for (const latex of mathFragments(parseParagraph(`${answer}\n${question ?? ""}`))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  }
};

describe("transformations", () => {
  it.each([
    ["uniform to exponential", U, "-ln(x)/λ", [["λ e^{-λ y}", 0, Infinity]]],
    ["linear", U, "2x+3", [["\\frac{1}{2}", 3, 5]]],
    ["square of a uniform", U, "x^2", [["\\frac{1}{2} \\cdot \\frac{1}{\\sqrt{y}}", 0, 1]]],
    ["exponential of an exponential", X("ℯ^(-x)", 0, Infinity), "exp(x)", [["\\frac{1}{y^{2}}", 1, Infinity]]],
    ["absolute value", X("1/2", -1, 1), "abs(x)", [["1", 0, 1]]],
    ["two different zones", X("1/3", -1, 2), "x^2", [["\\frac{1}{3} \\cdot \\frac{1}{\\sqrt{y}}", 0, 1], ["\\frac{1}{6} \\cdot \\frac{1}{\\sqrt{y}}", 1, 4]]],
  ] as [string, Density, string, unknown[]][])("%s", (_, d, g, expected) => {
    const parameters = g.includes("λ") ? ["λ"] : d.parameters;
    const r = transform({ ...d, parameters }, parseExpr(g));
    expect(show(r), JSON.stringify(r.answers, null, 1)).toEqual(expected);
    valid(r);
  });

  it("the square of a normal, a scaled exponential and a logarithm", () => {
    for (const [d, g] of [[NORMAL, "x^2"], [NORMAL, "ℯ^x"], [NORMAL, "3x-1"], [EXP, "2x"], [EXP, "sqrt(x)"], [U, "(x-1/2)^2"], [U, "1/(x+1)"], [X("2x", 0, 1), "x^2-x"], [X("1/π", -Math.PI / 2, Math.PI / 2), "tan(x)"]] as const) {
      const r = transform(d, parseExpr(g));
      expect(r.parts, `${g}: ${JSON.stringify(r.answers)}`).not.toBeNull();
      valid(r);
    }
    expect(transform(NORMAL, parseExpr("x^2")).answers.find((a) => a.id === "cdf")!.answer).toContain("P\\left(-\\sqrt{y}\\le X\\le \\sqrt{y}\\right)");
  });

  it("maximum and minimum", () => {
    expect(show(extreme(U, "max", 3))).toEqual([["3 y^{2}", 0, 1]]);
    expect(show(extreme(U, "min", 3))).toEqual([["3 \\left(1-y\\right)^{2}", 0, 1]]);
    expect(extreme(EXP, "min", null).answers[2].answer).toContain("λ");
    for (const r of [extreme(EXP, "min", null), extreme(NORMAL, "max", 5), extreme(U, "max", null), extreme(X("2x", 0, 1), "min", 2)]) valid(r);
  });

  it("explains a function that isn't a density", () => {
    expect(() => transform(X("x", 0, 1), parseExpr("x^2"))).toThrow("1/2 ולא 1. כדי שיצא 1 צריך לכפול ב-2");
    expect(() => transform(X("x", -1, 1), parseExpr("x^2"))).toThrow(/לא שלילית/);
  });
});
