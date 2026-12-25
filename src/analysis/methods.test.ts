import { describe, expect, it } from "vitest";
import { evaluate, parseExpr, toNotebook as toLatex } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { antiderivativeAnswers, newtonLeibniz, swappedAnswers } from "./applications";
import { FEYNMAN, feynmanAnswers } from "./feynman";
import { integrate } from "./integrate";
import { nonElementary } from "./nonElementary";
import { quad } from "./quadrature";

const readable = (text: string) => {
  expect(text).not.toMatch(/NaN|undefined|null|\d\.\d{5}|--|\+-/);
  for (const latex of mathFragments(parseParagraph(text))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
};
/** Solved, checked by differentiating (integrate does it), and every step can be shown. */
const solved = (s: string) => {
  const r = integrate(parseExpr(s), "x");
  expect(r, "no antiderivative found").not.toBeNull();
  r!.steps.forEach((x) => readable(x.text));
  readable(`$${toLatex(r!.F)}$`);
  return r!;
};
const F = (s: string) => toLatex(solved(s).F);

describe("roots of quadratics", () => {
  it.each([
    "sqrt(1-x^2)", "x^2*sqrt(1-x^2)", "x^2/sqrt(1-x^2)", "1/(x^2*sqrt(1-x^2))", "sqrt(1-x^2)/x^2", "sqrt(1-x^2)/x", "(1-x^2)^(3/2)", "1/(1-x^2)^(3/2)", "1/(1+sqrt(1-x^2))", "1/(x+sqrt(1-x^2))",
    "sqrt(x^2+1)", "1/(x^2*sqrt(x^2+4))", "1/(x^2+1)^(3/2)", "x^2/sqrt(x^2+1)", "1/(x^2+2)^(5/2)", "sqrt(9x^2+4)", "1/(x^2*sqrt(9-4x^2))",
    "sqrt(x^2-1)", "sqrt(x^2-1)/x", "1/(x^2*sqrt(x^2-1))", "1/(x*sqrt(x^2-1))", "x^2/sqrt(x^2-9)", "sqrt(4x^2-9)/x",
  ])("%s", (s) => {
    const steps = solved(s).steps;
    expect(steps.map((x) => x.title).join()).toContain("הצבה טריגונומטרית");
    expect(steps.filter((x) => x.triangle)).toHaveLength(1);
  });
  it.each(["sqrt(2x-x^2)", "1/sqrt(x^2+2x+5)", "1/sqrt(3-2x-x^2)", "x/sqrt(x^2+2x+5)", "(x+3)/sqrt(4x-x^2)", "1/(x^2+4x+13)^(3/2)"])("completes the square: %s", (s) => {
    expect(solved(s).steps[0].title).toBe("השלמה לריבוע");
  });
  it("reads the sides of the triangle", () => {
    const side = (s: string) => solved(s).steps.find((x) => x.triangle)!.triangle;
    expect(side("sqrt(4-x^2)")).toEqual({ angle: "t", opposite: "x", adjacent: "√(4 − x²)", hypotenuse: "2" });
    expect(side("sqrt(x^2+1)")).toEqual({ angle: "t", opposite: "x", adjacent: "1", hypotenuse: "√(x² + 1)" });
    expect(side("sqrt(x^2-9)/x")).toEqual({ angle: "t", opposite: "√(x² − 9)", adjacent: "3", hypotenuse: "x" });
  });
  it("the board gets the triangle", () => {
    const { answers } = antiderivativeAnswers(parseExpr("sqrt(4-x^2)"), "x");
    const figures = answers.flatMap((a) => (a.figure ? [JSON.stringify(a.figure.shapes)] : []));
    expect(figures).toHaveLength(1);
    expect(figures[0]).toContain("√(4 − x²)");
  });
});

describe("sin and cos", () => {
  it.each([
    "tan(x)^4", "tan(3x)^4", "cot(x)^3", "1/cos(x)", "1/cos(x)^3", "1/cos(2x)^3", "1/cos(x)^4", "1/cos(x)^5", "1/sin(x)", "1/sin(2x)", "1/sin(x)^3", "1/sin(3x)^4", "tan(x)^2/cos(x)", "1/(sin(x)*cos(x))", "1/(sin(x)*cos(x)^2)", "cos(x)^2/sin(x)", "cos(x)^4/sin(x)^2", "sin(x)^2/cos(x)^4",
    "sin(2x)*cos(3x)", "sin(x)*sin(2x)", "sin(2x)^2*cos(3x)", "x*sin(x)^2", "x^2*cos(x)^2", "x*tan(x)^2", "ℯ^x*sin(x)*cos(x)",
    "1/(1+cos(x))", "1/(1-cos(x))", "1/(1+sin(x))", "1/(1+sin(x))^2", "1/(2-2*sin(x))", "sin(x)/(1+sin(x))", "cos(x)/(2-cos(x))", "1/(sin(x)+sin(x)*cos(x))", "cos(x)^3/(1+sin(x)^2)", "1/(1+sin(x)^2)", "1/(1+tan(x))", "1/(4*cos(x)^2+9*sin(x)^2)",
    "1/(2+cos(x))", "1/(5+4*cos(x))", "1/(3*sin(x)+4*cos(x))", "1/(1+sin(x)+cos(x))", "1/(sin(x)+cos(x))", "1/(3+sin(2x))",
  ])("%s", (s) => void solved(s));
  it("the universal substitution is the last resort", () => {
    const titles = (s: string) => solved(s).steps.map((x) => x.title);
    expect(titles("1/(2+cos(x))")).toContain("ההצבה האוניברסלית");
    for (const s of ["1/(1+cos(x))", "sin(x)/(1+sin(x))", "1/(1+sin(x)^2)", "cos(x)/(1+sin(x)^2)"]) expect(titles(s), s).not.toContain("ההצבה האוניברסלית");
  });
  it("isn't used across a point where tan(x/2) jumps", () => {
    const f = parseExpr("1/(2+cos(x))");
    const whole = quad((x) => evaluate(f, { x }), 0, 6);
    expect(newtonLeibniz(solved("1/(2+cos(x))").F, "x", 0, 6, whole)).toBeNull();
    expect(newtonLeibniz(solved("1/(2+cos(x))").F, "x", 0, 3, quad((x) => evaluate(f, { x }), 0, 3))).not.toBeNull();
  });
});

describe("other integrals", () => {
  it.each([
    "1/(sqrt(x)+x^(1/3))", "1/(1+x^(1/3))", "sqrt((1-x)/(1+x))", "sqrt((x-1)/(x+1))", "1/sqrt(x*(1-x))", "sqrt(ℯ^x-1)", "1/sqrt(ℯ^(2x)+1)", "1/(x*(x^5+1))", "1/(x^2+1)^3", "1/(x^2-4x+8)^2",
    "x*asin(x)", "asin(x)^2", "x^2*asin(x)", "ln(x+sqrt(x^2+1))", "x/cos(x)^2", "x*sin(x)/cos(x)^2", "x*cos(x)/sin(x)^3", "x*ℯ^x/(x+1)^2", "x*3^x", "x*sinh(x)", "sinh(x)^2", "1/cosh(x)",
  ])("%s", (s) => void solved(s));
});

describe("integration by parts", () => {
  const rounds = (s: string) => solved(s).steps.filter((x) => x.letters);
  it("one round, two rounds, each with its table, and the formula once", () => {
    expect(rounds("x*ℯ^x").map((x) => x.title)).toEqual(["אינטגרציה בחלקים"]);
    const two = rounds("x^2*sin(x)");
    expect(two.map((x) => x.title)).toEqual(["אינטגרציה בחלקים, סבב 1", "אינטגרציה בחלקים, סבב 2"]);
    expect(two.map((x) => x.text.includes("לפי הנוסחה"))).toEqual([true, false]);
    for (const { text } of two) expect(text).toContain(String.raw`\boxed`);
  });
  it.each(["ℯ^x*sin(x)", "ℯ^x*cos(x)", "ℯ^(2x)*cos(3x)", "ℯ^x*(sin(x)+cos(x))", "ℯ^x*cos(x)+ℯ^x*sin(x)", "sin(ln(x))", "cos(ln(x))"])("%s comes back to itself after two rounds", (s) => {
    const r = solved(s);
    expect(r.steps.filter((x) => x.letters)).toHaveLength(2);
    expect(r.steps[r.steps.length - 1].title).toBe("העברת אגף וחילוץ");
  });
  it("the answers", () => {
    expect(F("ℯ^x*sin(x)")).toBe(String.raw`\frac{1}{2} e^{x} \left(\sin x-\cos x\right)`);
    expect(F("ℯ^x*(sin(x)+cos(x))")).toBe(String.raw`e^{x} \sin x`);
    expect(F("ℯ^(2x)*cos(3x)")).toBe(String.raw`\frac{1}{13} e^{2 x} \left(3 \sin\left(3 x\right)+2 \cos\left(3 x\right)\right)`);
    expect(F("x^2*ℯ^x")).toBe("x^{2} e^{x}-2 x e^{x}+2 e^{x}");
    solved("x*ℯ^x*sin(x)");
    solved("x^2*ℯ^x*sin(x)");
  });
  it("u and v' can change places", () => {
    const swap = (s: string) => {
      const e = parseExpr(s);
      const { choice } = antiderivativeAnswers(e, "x");
      const answers = swappedAnswers(e, "x", choice!);
      answers.forEach((a) => readable(a.answer));
      return answers;
    };
    expect(swap("x*ℯ^x")[0].answer).toContain(String.raw`\frac{1}{2} x^{2} e^{x}-\frac{1}{2}\int x^{2} e^{x}\,dx`);
    expect(swap("x*ℯ^x")[0].answer).toContain("מסובך יותר");
    expect(swap("x*ln(x)")[0].answer).toContain("דורש שיטה משלו");
    expect(swap("ln(x)")[0].answer).toContain("בדיוק האינטגרל שמחפשים");
    // here both choices work, as long as the second round keeps to the first one
    expect(swap("ℯ^x*sin(x)")).toHaveLength(3);
    expect(antiderivativeAnswers(parseExpr("x*ℯ^(x^2)"), "x").choice).toBeUndefined();
  });
});

describe("no elementary antiderivative", () => {
  it.each(["ℯ^(x^2)", "ℯ^(-x^2/2)", "x^2*ℯ^(x^2)", "ℯ^x/x", "ℯ^(1/x)", "ℯ^(ℯ^x)", "sin(x)/x", "cos(x)/x^2", "sin(x^2)", "1/ln(x)", "x/ln(x)", "ln(x)/(x+1)", "sqrt(1+x^3)", "1/sqrt(1-x^4)", "x*tan(x)", "x/sin(x)", "sqrt(sin(x))", "x^x", "x+ℯ^(x^2)"])("%s", (s) => {
    expect(integrate(parseExpr(s), "x")).toBeNull();
    const { F: none, answers } = antiderivativeAnswers(parseExpr(s), "x");
    expect(none).toBeNull();
    expect(answers[0].title).toBe("אין קדומה אלמנטרית");
    readable(answers[0].answer);
  });
  it("never says so about a function that has one", () => {
    for (const s of ["x*ℯ^(x^2)", "x^3*ℯ^(x^2)", "(2x^2+1)*ℯ^(x^2)", "ℯ^x", "1/(x*ln(x))", "x*sin(x^2)", "sqrt(1+x^2)", "x/sqrt(1-x^4)", "ln(x)/x", "x*sin(x)", "sin(x)/cos(x)^2", "1/(x^4+1)", "sqrt(x^3)"]) expect(nonElementary(parseExpr(s), "x"), s).toBe(false);
    expect(antiderivativeAnswers(parseExpr("1/(x^4+1)"), "x").answers[0].title).toBe("הפירוק לא נלמד");
  });
});

describe("Feynman's method", () => {
  const VALUES: Record<string, number[]> = { power: [0, 0.5, 2, 3], "power-ln": [0, 1, 2, 0.5], sinc: [0, 1, Math.sqrt(3)], "sinc-exp": [0, 1, -1, 2], arctan: [0, 1, 2], ln: [0, 1, 3], square: [1, 2, 4, 1 / 3] };
  it.each(FEYNMAN)("$id", (x) => {
    expect(Object.keys(VALUES)).toContain(x.id);
    for (const a of VALUES[x.id]) {
      const answers = feynmanAnswers(x, a);
      expect(answers.length).toBe(x.steps.length + 1);
      for (const { answer, question, verified } of answers) {
        readable(answer);
        if (question) readable(question);
        expect(verified, `a=${a}`).toBeUndefined();
      }
    }
  });
  it("the derivative of I(a) is what the solution says", () => {
    const dI: Record<string, (a: number) => number> = { power: (a) => 1 / (a + 1), sinc: (a) => -1 / (1 + a * a), "sinc-exp": (a) => 1 / (1 + a * a), arctan: (a) => Math.PI / 2 / (1 + a), ln: (a) => Math.PI / (1 + a) };
    for (const [id, d] of Object.entries(dI)) {
      const x = FEYNMAN.find((y) => y.id === id)!;
      const I = (a: number) => quad((t) => x.f(t, a), 0, x.to);
      expect((I(1.301) - I(1.299)) / 0.002, id).toBeCloseTo(d(1.3), 5);
    }
    const cube = quad((t) => 1 / (t * t + 2) ** 3, 0, Infinity);
    expect(cube).toBeCloseTo((3 * Math.PI) / (16 * 4 * Math.sqrt(2)), 9);
  });
  it("the classic results", () => {
    const last = (id: string, a: number) => feynmanAnswers(FEYNMAN.find((x) => x.id === id)!, a).at(-1)!.answer;
    expect(last("sinc", 0)).toContain(String.raw`\frac{\pi}{2}`);
    expect(last("power", 2)).toContain(String.raw`\ln\left(3\right)`);
    expect(() => feynmanAnswers(FEYNMAN[0], -1)).toThrow("a > -1");
  });
});
