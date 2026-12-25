import { describe, expect, it } from "vitest";
import { parseExpr } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { antiderivativeAnswers, applications, newtonLeibniz } from "./applications";
import { functionEpsilon, sequenceEpsilon } from "./epsilon";
import { analyseIntegral } from "./improper";
import { describe as words, discontinuities } from "./points";
import { quad } from "./quadrature";
import { riemann } from "./riemann";
import { taylorLab } from "./taylor";

const e = parseExpr;
const valid = (answers: { answer: string }[]) => {
  for (const { answer } of answers) {
    expect(answer).not.toMatch(/NaN|undefined|Infinity/);
    for (const latex of mathFragments(parseParagraph(answer))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  }
};

describe("epsilon", () => {
  it("finds N and writes a proof", () => {
    const r = sequenceEpsilon(e("(2n+1)/(n+3)"), 0.01, null);
    expect(r.found).toBe(497);
    expect(r.answers[1].answer).toContain("\\frac{5}{n}");
    valid(r.answers);
    expect(sequenceEpsilon(e("(-1)^n/sqrt(n)"), 0.1, null).found).toBe(100);
    expect(() => sequenceEpsilon(e("(-1)^n"), 0.1, null)).toThrow(/לא קיים/);
    expect(() => sequenceEpsilon(e("1/n"), 0.1, 1)).toThrow(/לא הגבול/);
  });
  it("finds δ and writes a proof", () => {
    const r = functionEpsilon(e("x^2"), "x", 3, 0.1, null);
    expect(r.found).toBeCloseTo(Math.sqrt(9.1) - 3, 8);
    expect(r.answers[1].answer).toContain("\\frac{\\varepsilon}{7}");
    valid(r.answers);
    expect(functionEpsilon(e("x*sin(1/x)"), "x", 0, 0.1, null).found).toBeGreaterThan(0.1);
    expect(() => functionEpsilon(e("abs(x)/x"), "x", 0, 0.1, null)).toThrow(/שונים/);
  });
});

describe("Taylor lab", () => {
  it("polynomial, bound and smallest order", () => {
    const r = taylorLab({ f: e("exp(x)"), v: "x", at: 0, order: 3, x: 1, error: 0.001 });
    expect(r.needed).toBe(6);
    expect(r.answers[1].answer).toContain("1+x+\\frac{1}{2}x^{2}+\\frac{1}{6}x^{3}");
    valid(r.answers);
    valid(taylorLab({ f: e("sin(x)"), v: "x", at: Math.PI / 4, order: 4, x: 1, error: 0.01 }).answers);
    expect(() => taylorLab({ f: e("abs(x)"), v: "x", at: 0, order: 2, x: null, error: null })).toThrow(/לא גזירה/);
  });
});

describe("discontinuities", () => {
  const at0 = (s: string) => discontinuities(e(s), "x", -5, 5).find((d) => d.at === 0)!;
  it("tells the kinds apart", () => {
    expect(at0("sin(x)/x").kind).toBe("removable");
    expect(at0("abs(x)/x").kind).toBe("jump");
    expect(at0("sin(1/x)").kind).toBe("essential");
    expect(at0("ℯ^(1/x)").kind).toBe("essential");
    expect(at0("1/(1+ℯ^(1/x))")).toMatchObject({ kind: "jump", left: 1, right: 0 });
    expect(discontinuities(e("(x^2-4)/(x^2-x-2)"), "x", -5, 5).map((d) => [d.at, d.kind])).toEqual([[-1, "essential"], [2, "removable"]]);
    expect(discontinuities(e("abs(x)+sqrt(x+2)+ln(x+3)"), "x", -10, 10)).toEqual([]);
    valid([at0("sin(1/x)"), at0("abs(x)/x"), at0("sin(x)/x")].map((d) => ({ answer: words(d) })));
  });
});

describe("integrals over problem points", () => {
  it.each([
    ["1/(sqrt(x)*(1+x))", 0, Infinity, "converges", Math.PI],
    ["1/x^2", 1, Infinity, "converges", 1],
    ["1/x", 1, Infinity, "diverges", null],
    ["1/x^2", -1, 1, "diverges", null],
    ["1/sqrt(x)", 0, 1, "converges", 2],
    ["ln(x)", 0, 1, "converges", -1],
    ["ℯ^(-x^2)", -Infinity, Infinity, "converges", Math.sqrt(Math.PI)],
    ["1/(x*ln(x)^2)", 2, Infinity, "converges", null],
    ["1/(x*ln(x))", 2, Infinity, "diverges", null],
    ["sin(x)/x", 1, Infinity, "conditional", null],
    ["sin(x)/x", 0, 1, "proper", 0.946083070367],
    ["1/sqrt(4-x^2)", 0, 2, "converges", Math.PI / 2],
    ["x^2", 0, 3, "proper", 9],
    ["1/(x^2-1)", 0, 2, "diverges", null],
    ["1/cbrt(x-1)", 0, 3, "converges", 1.5 * (2 ** (2 / 3) - 1)],
  ] as const)("%s on (%s, %s): %s", (s, a, b, verdict, value) => {
    const r = analyseIntegral(e(s), "x", a, b);
    expect(r.verdict).toBe(verdict);
    if (value !== null) expect(r.value).toBeCloseTo(value, 6);
    valid(r.answers);
  });
  it("splits a double problem and recognises π", () => {
    const r = analyseIntegral(e("1/(sqrt(x)*(1+x))"), "x", 0, Infinity);
    expect(r.answers.map((a) => a.id)).toEqual(["points", "split", "tests", "verdict"]);
    expect(r.answers[3].answer).toContain("=\\pi$");
    expect(quad((x) => Math.cos(x), 0, Math.PI / 2)).toBeCloseTo(1, 11);
  });
});

describe("Riemann sums and uses of the integral", () => {
  it("sums, their limit and the picture", () => {
    const r = riemann({ e: e("x^2"), v: "x", a: 0, b: 2, n: 4, kind: "left" });
    expect(r.sums.left).toBeCloseTo(1.75, 12);
    expect(r.sums.lower).toBeCloseTo(r.sums.left, 12);
    expect(r.sums.upper).toBeCloseTo(3.75, 12);
    expect(r.integral).toBeCloseTo(8 / 3, 10);
    expect(r.answers[2].answer).toContain("=\\frac{8}{3}$");
    valid(r.answers);
    expect(() => riemann({ e: e("1/x"), v: "x", a: -1, b: 1, n: 4, kind: "mid" })).toThrow(/לא מוגדרת/);
  });
  it("volumes and arc length", () => {
    const of = (s: string, a: number, b: number) => applications(e(s), "x", a, b);
    const root = of("sqrt(x)", 0, 4);
    expect(root.find((a) => a.id === "vx")!.answer).toContain("=8 \\pi$");
    expect(root.find((a) => a.id === "vy")!.answer).toContain("=\\frac{128 \\pi}{5}$");
    expect(of("2/3*x^(3/2)", 0, 3).find((a) => a.id === "arc")!.answer).toContain("=\\frac{14}{3}$");
    expect(of("sin(x)", 0, 2 * Math.PI)[0].answer).toContain("=4$");
    valid(root);
  });
  it("Newton–Leibniz, only when it is allowed", () => {
    const { F, answers } = antiderivativeAnswers(e("x*ℯ^x"), "x");
    valid(answers);
    expect(newtonLeibniz(F!, "x", 0, 1, 1)!.answer).toContain("=1$");
    expect(newtonLeibniz(antiderivativeAnswers(e("1/x^2"), "x").F!, "x", -1, 1, 5)).toBeNull();
  });
});
