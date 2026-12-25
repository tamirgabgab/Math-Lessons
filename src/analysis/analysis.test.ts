import { describe, expect, it } from "vitest";
import { parseExpr } from "../investigate/expr";
import { growth, limitOf } from "./asymptotic";
import { taylor } from "./jet";

describe("Taylor coefficients", () => {
  const t = (s: string, at: number, n: number) => taylor(parseExpr(s), "x", at, n);
  it("match the known expansions", () => {
    t("exp(x)", 0, 6).forEach((c, k) => expect(c).toBeCloseTo([1, 1, 1 / 2, 1 / 6, 1 / 24, 1 / 120, 1 / 720][k], 12));
    t("tan(x)", 0, 5).forEach((c, k) => expect(c).toBeCloseTo([0, 1, 0, 1 / 3, 0, 2 / 15][k], 12));
    t("ln(1+x)", 0, 4).forEach((c, k) => expect(c).toBeCloseTo([0, 1, -1 / 2, 1 / 3, -1 / 4][k], 12));
    t("atan(x)", 0, 5).forEach((c, k) => expect(c).toBeCloseTo([0, 1, 0, -1 / 3, 0, 1 / 5][k], 12));
    t("asin(x)", 0, 5).forEach((c, k) => expect(c).toBeCloseTo([0, 1, 0, 1 / 6, 0, 3 / 40][k], 12));
    t("sqrt(x)", 4, 3).forEach((c, k) => expect(c).toBeCloseTo([2, 1 / 4, -1 / 64, 1 / 512][k], 12));
    t("sin(x)/x", 0, 4).forEach((c, k) => expect(c).toBeCloseTo([1, 0, -1 / 6, 0, 1 / 120][k], 12));
    expect(t("abs(x)", 0, 2)[0]).toBeNaN();
  });
});

describe("limits", () => {
  const at = (s: string, to: number, side: 1 | -1 = 1) => limitOf(parseExpr(s), "x", { at: to, side });
  const seq = (s: string) => limitOf(parseExpr(s), "n", { at: Infinity, whole: true });

  it.each([
    ["sin(x)/x", 0, 1], ["(1-cos(x))/x^2", 0, 0.5], ["(x-sin(x))/x^3", 0, 1 / 6], ["(tan(x)-sin(x))/x^3", 0, 0.5], ["(ℯ^x-1-x)/x^2", 0, 0.5],
    ["(x^2-4)/(x-2)", 2, 4], ["ln(x)/(x-1)", 1, 1], ["sin(x)/(x-π)", Math.PI, -1], ["x*ln(x)", 0, 0], ["x^x", 0, 1], ["(1+x)^(1/x)", 0, Math.E], ["(cos(x))^(1/x^2)", 0, Math.exp(-0.5)],
    ["x*sin(1/x)", 0, 0], ["atan(1/x)", 0, Math.PI / 2], ["1/ln(x)", 0, 0], ["ℯ^(-1/x)", 0, 0], ["ℯ^(1/x)", 0, Infinity], ["(sqrt(x+9)-3)/x", 0, 1 / 6],
    ["(x+sin(x))/x", Infinity, 1], ["sqrt(x^2+x)-x", Infinity, 0.5], ["(1+2/x)^x", Infinity, Math.exp(2)], ["x^10/ℯ^x", Infinity, 0], ["ln(x)/x^0.1", Infinity, 0], ["(2x^2+1)/(3x^2-x)", Infinity, 2 / 3], ["tanh(x)", Infinity, 1], ["ln(ln(x))/ln(x)", Infinity, 0],
    ["x*(π/2-atan(x))", Infinity, 1], ["(x^3+1)/(x^2+1)", -Infinity, -Infinity], ["ℯ^x", -Infinity, 0],
  ])("%s at %s", (s, to, value) => expect(at(s, to)).toBeCloseTo(value, 8));

  it("one-sided and missing limits", () => {
    expect(at("abs(x)/x", 0, 1)).toBe(1);
    expect(at("abs(x)/x", 0, -1)).toBe(-1);
    expect(at("ℯ^(1/x)", 0, -1)).toBe(0);
    expect(at("sin(1/x)", 0)).toBe("none");
    expect(at("ln(x)", 0, -1)).toBeNull();
  });

  it.each([
    ["(2n+1)/(n+3)", 2], ["(1+1/n)^n", Math.E], ["n^(1/n)", 1], ["(n!)^(1/n)/n", 1 / Math.E], ["nroot(3^n+5^n,n)", 5], ["(-1)^n/n", 0], ["n!/n^n", 0], ["2^n/n!", 0], ["sin(n)/n", 0],
    ["(1-1/n)^(n^2)", 0], ["sqrt(n)*(sqrt(n+1)-sqrt(n))", 0.5], ["(n+(-1)^n)/(n+1)", 1], ["nCr(2n,n)/4^n*sqrt(n)", 1 / Math.sqrt(Math.PI)], ["n*ln(1+1/n)", 1],
  ])("sequence %s", (s, value) => expect(seq(s)).toBeCloseTo(value, 8));

  it("sequences without a limit", () => {
    expect(seq("(-1)^n*n/(n+1)")).toBe("none");
    expect(seq("cos(π*n)")).toBe("none");
    expect(seq("sin(n)")).toBe("none");
    expect(seq("sin(n^2)")).toBeNull();
    expect(growth(parseExpr("1/(sqrt(n)+(-1)^n)"), "n", { at: Infinity, whole: true })!.smooth).toBe(false);
  });
});
