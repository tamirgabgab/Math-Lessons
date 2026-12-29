import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import { odeKind, readPoint, readSeriesOde, solveSeriesOde } from "./series";

const r = String.raw;
function solve(latex: string, x0 = "0"): string {
  const a = solveSeriesOde(readSeriesOde(latex), readPoint(x0));
  expect(a.verified, latex).toBe(true);
  expect(broken(a)).toEqual([]);
  const text = a.steps.map((s) => `${s.why ?? ""} ${s.text ?? ""} ${s.latex ?? ""}`).join("\n");
  expect(text).not.toMatch(/undefined|NaN|\[object|\+-|--|\+0(?!\.)/);
  return text;
}

describe("a differential equation by a power series", () => {
  it.each<[string, ReturnType<typeof odeKind>]>([["y'=xy", "first"], ["y''+y=e^x", "second"], [r`y''-2xy'+\lambda y=0`, "series"], ["y''+y=0", null], ["x+1", null]])("%s opens %s", (latex, kind) => expect(odeKind(latex)).toBe(kind));
  it("writes a long polynomial whole", () => {
    const text = solve(r`y''-2xy'+12y=0`);
    expect(text).toContain(r`y_1=1-6x^{2}+4x^{4}-\frac{8}{15}x^{6} $`.slice(0, -2));
    expect(text).not.toContain(r`\frac{8}{15}x^{6}+\cdots`);
    expect(solve(r`y''-2xy'+20y=0`)).toMatch(/y_1=[^\n]*x\^\{10\}$/m);
  });
  it.each(["(1-x^2)y''-2xy'+n(n+1)y=0", "y''+ty=0", "y''+ay=0"])("%s has a letter of the solution", (latex) => expect(() => readSeriesOde(latex)).toThrow(/כבר בשימוש/));
  it.each<[string, string, string[]]>([
    // Airy
    [r`y''-xy=0`, "0", [r`a_{2}=0`, r`a_{n+2}=\frac{1}{(n+1)(n+2)}a_{n-1},\qquad n\ge 1`, r`1+\frac{1}{6}x^{3}+\frac{1}{180}x^{6}`, r`x+\frac{1}{12}x^{4}+\frac{1}{504}x^{7}`, r`2\cdot 5\cdots`, "לכל $x$"]],
    // Hermite and Legendre
    [r`y''-2xy'+\lambda y=0`, "0", [r`\frac{2n-\lambda}{(n+1)(n+2)}`, r`$\lambda=2n$`, r`$\lambda=4$: $1-2x^{2}$`, r`$\lambda=6$: $x-\frac{2}{3}x^{3}$`, r`\frac{2-\lambda}{6}x^{3}`]],
    [r`(1-x^2)y''-2xy'+\lambda y=0`, "0", [r`$\lambda=n(n+1)$`, r`$\lambda=6$: $1-3x^{2}$`, r`$\lambda=20$: $1-10x^{2}+\frac{35}{3}x^{4}$`, "|x|<1"]],
    // the known functions
    [r`y''+y=0`, "0", [r`=\cos x`, r`=\sin x`, r`\frac{(-1)^{k}}{(2k+1)!}`]],
    [r`y''-9y=0`, "0", [r`\cosh\left(3x\right)`, r`\frac{1}{3}\sinh\left(3x\right)`]],
    [r`y''-xy'-y=0`, "0", [r`a_{n+2}=\frac{1}{n+2}a_{n}`, r`=e^{\frac{x^{2}}{2}}`, r`3\cdot 5\cdots \left(2k+1\right)`]],
    [r`y''+(x-1)y'+y=0`, "1", [r`e^{-\frac{\left(x-1\right)^{2}}{2}}`]],
    // one solution is a polynomial
    [r`(x^2+1)y''+xy'-y=0`, "0", ["הטור נגמר, וזה פולינום  y_2=x", "|x|<1"]],
    // three terms, and a point that isn't 0
    [r`y''-xy=0`, "1", [r`$t=x-1$`, r`\frac{a_{n}+a_{n-1}}{(n+1)(n+2)}`, r`1+\frac{1}{2}\left(x-1\right)^{2}+\frac{1}{6}\left(x-1\right)^{3}`]],
    [r`xy''+y=0`, "1", ["|x-1|<1", r`-\frac{1}{2}\left(x-1\right)^{2}`]],
    [r`y''-xy=0`, "-1", [r`$t=x+1$`, r`\left(x+1\right)`]],
    // denominators, a common factor, an equation that isn't in order
    [r`y''-\frac{x}{x-2}y'+y=0`, "0", [r`\left(x-2\right)y''-xy'+\left(x-2\right)y`, "|x|<2", r`a_{2}=-\frac{1}{2}a_{0}`]],
    [r`x^2y''+x^2y=0`, "0", [r`y''+y = 0`]],
    [r`y''=x^2y'+xy`, "0", [r`1\cdot 4\cdots \left(3k-2\right)`]],
    [r`y''-x^2y=0`, "0", [r`\frac{1}{12}x^{4}`]],
    [r`y''=0`, "0", ["y_1=1", "y_2=x"]],
    // a distance to complex zeros
    [r`(x^2+1)y''+y=0`, "1", [r`$\sqrt{2}$`]],
  ])("%s around %s", (latex, x0, parts) => {
    const text = solve(latex, x0);
    for (const p of parts) expect(text).toContain(p);
  });
  it("conditions choose the point and the first two coefficients", () => {
    const text = solve(r`y''-xy'-y=0,\ y(0)=1,\ y'(0)=2`, "5");
    expect(text).toContain(r`y=1+2x+\frac{1}{2}x^{2}+\frac{2}{3}x^{3}`);
    expect(solve(r`xy''+y=0,\ y(1)=3`)).toContain("צריך תנאי נוסף");
    expect(solve(r`y''+y=0,\ y(0)=0,\ y'(0)=0`)).toContain("y=0");
    expect(() => readSeriesOde(r`y''+y=0,\ y(0)=1,\ y'(1)=0`)).toThrow(/באותה נקודה/);
    expect(() => readSeriesOde(r`y''+y=0,\ y(0)=1,\ y(0)=0`)).toThrow(/שני תנאים/);
  });
  it.each([
    [r`xy''+y=0`, /סינגולרית/], [r`y''+\sin(x)y=0`, /פולינומים/], [r`y''+e^{x}y=0`, /פולינומים/], [r`y''+y=x`, /הומוגנית/], [r`y''+yy'=0`, /לא לינארית/], [r`y'=xy`, /מסדר שני/],
    [r`ay''+by=0`, /כמה פרמטרים/], [r`cy''+y=0`, /ליד y/], [r`y''+\frac{1}{k}y=0`, /במונה|ליד y/], ["", /חסרה/], ["x+1=2", /לא משוואה דיפרנציאלית/],
  ])("%s says why not", (latex, why) => expect(() => solve(latex)).toThrow(why));
  it("a point that isn't a number", () => expect(() => readPoint("a")).toThrow(/מספר או שבר/));
  it("the curves of a graph, only without a letter", () => {
    expect(solveSeriesOde(readSeriesOde(r`y''+y=0`), readPoint("0")).curves[0]).toBe(r`1-\frac{1}{2}x^{2}+\frac{1}{24}x^{4}-\frac{1}{720}x^{6}`);
    expect(solveSeriesOde(readSeriesOde(r`y''+ky=0`), readPoint("0")).curves).toEqual([]);
  });
});
