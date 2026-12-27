import { describe, expect, it } from "vitest";
import { derive, evaluate, parseExpr, toGgb } from "./expr";
import { checkLimit, findRoots, guessLimit, recognize, samplePoints } from "./numeric";

const at = (s: string, x: number) => evaluate(parseExpr(s), { x });
it("reads sec and csc", () => {
  expect(at("sec(x)", 1)).toBeCloseTo(1 / Math.cos(1));
  expect(at("csc²(2x)", 1)).toBeCloseTo(1 / Math.sin(2) ** 2);
});

describe("expression tree", () => {
  it("reads our syntax and the CAS output", () => {
    expect(at("((x^(2)-4)/(x+1))", 3)).toBeCloseTo(5 / 4);
    expect(at("1 / 3 x³ - 4x + 2", 3)).toBeCloseTo(-1);
    expect(at("2 sin²(x) cos(x)", 1)).toBeCloseTo(2 * Math.sin(1) ** 2 * Math.cos(1));
    expect(at("ℯ^(2x) / ln(x)", 2)).toBeCloseTo(Math.exp(4) / Math.log(2));
    expect(at("-x²", 3)).toBe(-9);
    expect(at("2 π / 3", 0)).toBeCloseTo((2 * Math.PI) / 3);
    expect(at("log(2,x)", 8)).toBeCloseTo(3);
    expect(at("nroot(x,3)", -8)).toBeCloseTo(-2);
    expect(at("x^(-2)", 0)).toBeNaN();
    expect(at("(-3 + sqrt(5)) / 2", 0)).toBeCloseTo((-3 + Math.sqrt(5)) / 2);
  });

  it("writes something that reads back the same", () => {
    for (const s of ["-x²+3x-1", "ℯ^(-x)*(x-2)/sqrt(x+5)", "ln(abs(x-3))^2"]) {
      expect(evaluate(parseExpr(toGgb(parseExpr(s))), { x: 1.7 })).toBeCloseTo(at(s, 1.7));
    }
  });

  it("differentiates (compared with a difference quotient)", () => {
    for (const s of [
      "sqrt(5x²-8x)/x³", "sin(x)^2+cos(x)-1", "ℯ^(1/x)*x", "1/(x*(3-ln(x)))", "x^x", "abs(x-3)*x", "2^x*lg(x)", "tan(x)/x",
      "log(3,x)", "nroot(x,3)", "atan(x)+asin(x/9)", "4ℯ^(x)-x+9ln(80-ℯ^(x))",
    ]) {
      const e = parseExpr(s);
      const x = 2.3;
      const h = 1e-5;
      const slope = (evaluate(e, { x: x + h }) - evaluate(e, { x: x - h })) / (2 * h);
      expect(evaluate(derive(e, "x"), { x }), s).toBeCloseTo(slope, 4);
    }
  });
});

describe("numeric checks", () => {
  const f = (s: string) => {
    const e = parseExpr(s);
    return (x: number) => evaluate(e, { x });
  };
  const roots = (s: string, lo = -Infinity, hi = Infinity) =>
    findRoots(f(s), (x) => evaluate(derive(parseExpr(s), "x"), { x }), samplePoints(lo, hi));

  it("finds roots, touching roots, and ignores poles and underflow", () => {
    expect(roots("x²-5x+6").map((r) => +r.toFixed(6))).toEqual([2, 3]);
    expect(roots("(x-1)²").map((r) => +r.toFixed(5))).toEqual([1]);
    expect(roots("1/(x-2)")).toEqual([]);
    expect(roots("(x+1)*ℯ^(x)").map((r) => +r.toFixed(6))).toEqual([-1]);
    expect(roots("sin(2x)", 0, 2 * Math.PI)).toHaveLength(3);
  });

  it("limits", () => {
    expect(guessLimit(f("1/(x-2)"), 2, 1)).toBe(Infinity);
    expect(guessLimit(f("1/(x-2)"), 2, -1)).toBe(-Infinity);
    expect(guessLimit(f("ln(x)"), 0, 1)).toBe(-Infinity);
    expect(guessLimit(f("(x²-4)/(x-2)"), 2, 1)).toBeCloseTo(4, 4);
    expect(guessLimit(f("3x²/(x²+1)"), Infinity, 1)).toBeCloseTo(3, 4);
    expect(guessLimit(f("x*ℯ^(x)"), -Infinity, 1)).toBeCloseTo(0);
    expect(checkLimit(f("1/ln(x)"), 0, 1, 0)).toBe(true);
    expect(checkLimit(f("1/(x*(3-ln(x)))"), 0, 1, Infinity)).toBe(true);
    expect(checkLimit(f("1/(x*(3-ln(x)))"), 0, 1, 0)).toBe(false);
  });

  it("recognises simple numbers", () => {
    expect(recognize(2 / 3)).toBe("2 / 3");
    expect(recognize(-4)).toBe("-4");
    expect(recognize((2 * Math.PI) / 3)).toBe("2 π / 3");
    expect(recognize(Math.PI)).toBe("π");
    expect(recognize(Math.sqrt(2))).toBeNull();
  });
});
