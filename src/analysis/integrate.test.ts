import { describe, expect, it } from "vitest";
import { parseExpr, toNotebook as toLatex } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { integrate, type IntegralStep } from "./integrate";
import { factorise } from "./poly";

describe("integrate", () => {
  const CASES: [string, IntegralStep["rule"]?][] = [
    ["x^3-2x+5"], ["1/x"], ["1/(2x+3)"], ["ℯ^(3x)"], ["sin(2x+1)"], ["sqrt(x)"], ["1/sqrt(x)"], ["(3x+1)^7"], ["2^x"], ["1/cos(x)^2"], ["1/(x^2+4)"], ["1/sqrt(9-x^2)"], ["(x+1)/x"],
    ["x*ℯ^(x^2)", "substitution"], ["x/(x^2+1)", "substitution"], ["ln(x)/x", "substitution"], ["1/(x*ln(x))", "substitution"], ["sin(x)^2*cos(x)", "substitution"], ["x*sqrt(x^2+1)", "substitution"], ["cos(sqrt(x))/sqrt(x)", "substitution"], ["ℯ^x/(1+ℯ^(2x))", "substitution"], ["x/sqrt(1-x^4)", "substitution"], ["atan(x)/(1+x^2)", "substitution"], ["x^3*ℯ^(x^2)", "substitution"], ["1/(1+ℯ^x)", "substitution"],
    ["x*sqrt(x+1)", "substitution"], ["ℯ^(sqrt(x))", "substitution"], ["1/(1+sqrt(x))", "substitution"],
    ["(x+5)/((x-1)*(x+2))", "fractions"], ["(x^3+1)/(x^2-1)", "fractions"], ["1/(x^2*(x+1))", "fractions"], ["(2x+3)/(x^2+2x+5)", "table"], ["1/(x*(x^2+1))", "fractions"], ["1/(x^3-1)", "fractions"], ["1/(x^2+1)^2", "fractions"], ["1/(x^4+5x^2+4)", "fractions"],
    ["sin(x)^2", "trig"], ["sin(x)^3", "trig"], ["cos(x)^4", "trig"], ["sin(x)^2*cos(x)^3", "trig"], ["tan(x)", "trig"], ["tan(x)^2", "trig"], ["sqrt(4-x^2)", "trig"], ["sin(x)^2*cos(x)^2", "trig"],
    ["x*ℯ^x", "parts"], ["x^2*sin(x)", "parts"], ["ln(x)", "parts"], ["x*ln(x)", "parts"], ["atan(x)", "parts"], ["x*atan(x)", "parts"], ["ℯ^(2x)*sin(3x)", "parts"], ["ln(x)^2", "parts"], ["asin(x)", "parts"], ["(x+1)*ℯ^(-x)", "parts"], ["ln(x)/x^2", "parts"],
    ["(x+1)*sqrt(x)"], ["x^2+sin(x)-3/x"],
  ];
  it.each(CASES)("%s", (s, rule) => {
    const r = integrate(parseExpr(s), "x");
    expect(r, "no antiderivative found").not.toBeNull();
    if (rule) expect(r!.steps.map((x) => x.rule), r!.steps.map((x) => x.text).join("\n")).toContain(rule);
    for (const { text } of r!.steps) {
      expect(text).not.toMatch(/NaN|undefined|\d\.\d{5}/);
      for (const latex of mathFragments(parseParagraph(text))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
    }
    expect(toLatex(r!.F)).not.toMatch(/\d\.\d{5}/);
  });

  it("the results read like in a notebook", () => {
    const F = (s: string) => toLatex(integrate(parseExpr(s), "x")!.F);
    expect(F("(x+5)/((x-1)*(x+2))")).toBe(String.raw`2 \ln\left|x-1\right|-\ln\left|x+2\right|`);
    expect(F("x*ℯ^x")).toBe("x e^{x}-e^{x}");
    expect(F("x*ℯ^(x^2)")).toBe(String.raw`\frac{1}{2} e^{x^{2}}`);
    expect(F("ln(x)")).toBe(String.raw`x \ln x-x`);
  });

  it("says nothing when there is no elementary way", () => {
    for (const s of ["ℯ^(x^2)", "sin(x)/x", "1/ln(x)", "1/(x^4+1)"]) expect(integrate(parseExpr(s), "x"), s).toBeNull();
    expect(factorise([1, 0, 0, 0, 1])).toBeNull();
  });
});
