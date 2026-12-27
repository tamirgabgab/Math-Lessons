import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { hasSigns, signsOf } from "./signs";

const r = String.raw;
/** The rows of the table, without the way it's drawn. */
const rows = (latex: string, full = true) => signsOf(latex, full).split("\\hline").slice(1, -1).map((row) => row.replace(/\\\\/g, "").split("&").map((c) => c.replace(/\\quad|\\phantom\{\\max\}/g, "").trim()));

describe("a sign table from one formula", () => {
  it("a derivative has the arrows of the function under it", () => {
    expect(rows("f'(x)=(x-1)(x+2)")).toEqual([["x", "", "-2", "", "1", ""], ["f'(x)", "+", "0", "-", "0", "+"], ["f(x)", r`\nearrow`, r`\max`, r`\searrow`, r`\min`, r`\nearrow`]]);
    expect(rows(r`y^{\prime}=x^2(x-3)`)).toEqual([["x", "", "0", "", "3", ""], ["y'", "-", "0", "-", "0", "+"], ["y", r`\searrow`, "", r`\searrow`, r`\min`, r`\nearrow`]]);
    expect(rows(r`g'(t)=\frac{t-1}{t}`)[2]).toEqual(["g(t)", r`\nearrow`, "", r`\searrow`, r`\min`, r`\nearrow`]);
  });
  it("a second derivative has concavity", () => {
    expect(rows("f''(x)=6x-12")).toEqual([["x", "", "2", ""], ["f''(x)", "-", "0", "+"], ["f(x)", r`\cap`, r`\text{פיתול}`, r`\cup`]]);
  });
  it("a function and an inequality have only signs", () => {
    expect(rows(r`f(x)=x^2-2`)).toEqual([["x", "", r`-\sqrt{2}`, "", r`\sqrt{2}`, ""], ["f(x)", "+", "0", "-", "0", "+"]]);
    expect(rows(r`\frac{x-1}{x+2}>0`)[1]).toEqual([r`\frac{x-1}{x+2}`, "+", r`\times`, "-", "0", "+"]);
    expect(rows(r`f'(x)=\ln x`)).toEqual([["x", "0", "", "1", ""], ["f'(x)", r`\times`, "-", "0", "+"], ["f(x)", "", r`\searrow`, r`\min`, r`\nearrow`]]);
  });
  it("an empty one has only the points", () => {
    expect(rows("f'(x)=(x-1)(x+2)", false)).toEqual([["x", "", "-2", "", "1", ""], ["f'(x)", "", "", "", "", ""], ["f(x)", "", "", "", "", ""]]);
  });
  it("is offered only where it means something", () => {
    for (const yes of ["f'(x)=(x-1)(x+2)", "y=x^2-1", "x^2-4<0", "(x-1)(x+2)", "f'(x)=e^x+1"]) expect(hasSigns(yes), yes).toBe(true);
    for (const no of ["x=3", "x^2-4=5", "x^2<4", "f'(x)=ax-1", "f'(x)=\\sin x", "f'(3)=5", "\\int x\\,dx", "x-1=0", "2+3", "f'(x)=3", "x-1\\ne 0"]) expect(hasSigns(no), no).toBe(false);
  });
  it("two marks as the visual field writes them", () => {
    expect(signsOf("f^{\\doubleprime}(x)=6x-12")).toBe(signsOf("f''(x)=6x-12"));
  });
  it("can be drawn", () => {
    for (const latex of ["f'(x)=(x-1)(x+2)", "f''(x)=6x-12"]) for (const full of [true, false]) expect(latexToSvg(signsOf(latex, full), { fontSize: 20, color: "#000" }).svg).not.toMatch(/merror/);
  });
});
