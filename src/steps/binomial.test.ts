import { describe, expect, it } from "vitest";
import { parseExpr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { binomialOf, choose, solveBinomial, type Asked } from "./binomial";
import { broken } from "./broken";

const r = String.raw;
const read = (latex: string) => binomialOf(parseExpr(latexToGgb(latex).ggb));
const answer = (latex: string, asked: Asked) => {
  const s = solveBinomial(read(latex)!, asked, "x");
  expect(s.verified, latex).toBe(true);
  expect(broken(s), latex).toEqual([]);
  return s.answer;
};
const power = (k: number): Asked => ({ how: "power", power: k });

describe("the binomial theorem", () => {
  it("expands", () => {
    expect(answer("(1+2x)^5", { how: "expand" })).toBe("1+10x+40x^{2}+80x^{3}+80x^{4}+32x^{5}");
    expect(answer("(2x-3y)^4", { how: "expand" })).toBe("16x^{4}-96x^{3} y+216x^{2} y^{2}-216x y^{3}+81y^{4}");
    expect(answer("(2-x)(1+3x)^4", { how: "expand" })).toBe("2+23x+96x^{2}+162x^{3}+54x^{4}-81x^{5}");
  });
  it("finds a coefficient, also when a factor stands beside the power", () => {
    expect(answer("(1+2x)^5", power(3))).toBe("80");
    expect(answer("(2-x)(1+3x)^6", power(2))).toBe("252");
    expect(answer("(1+x)^4(1-x)^6", power(3))).toBe("8");
    expect(answer("(ax-1)^7", power(4))).toBe("-35a^{4}");
  });
  it("finds the free term, or says that there is none", () => {
    expect(answer(r`\left(x+\frac{1}{x}\right)^6`, power(0))).toBe("20");
    expect(answer(r`\left(x+\frac{1}{x}\right)^7`, power(0))).toBe("0");
    expect(answer(r`\left(\frac{x}{2}-\frac{3}{x^2}\right)^{12}`, power(0))).toBe(r`\frac{40095}{256}`);
  });
  it("finds a term by its place", () => {
    expect(answer(r`\left(x+\frac{2}{\sqrt{x}}\right)^8`, { how: "place", place: 5 })).toBe("T_{5}=1120x^{2}");
    expect(choose(12, 4)).toBe(495);
  });
  it("leaves other expressions alone", () => {
    for (const latex of ["x^5", r`(1+\sin x)^3`, "(1+x+x^2)^4"]) expect(read(latex), latex).toBeNull();
  });
});
