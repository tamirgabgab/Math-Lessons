import { describe, expect, it } from "vitest";
import { solveParameter, type Ask } from "./solve";

const r = String.raw;
const solve = (latex: string, ask: Partial<Ask> = {}) => solveParameter(latex, { task: "count", where: "positive", relation: "squares", k: 0, ...ask });
const Q = r`x^2-(m+1)x+m=0`;
const W = r`(m-1)x^2-2mx+m+3=0`;

describe("a parameter in an equation", () => {
  it.each<[string, Partial<Ask>, string]>([
    [r`(m^2-4)x=m-2`, { task: "solve" }, r`m\ne -2,\ m\ne 2:\quad x=\frac{1}{m+2};\ m=-2:\quad \varnothing;\ m=2:\quad x\in\mathbb{R}`],
    [r`mx+3=2x+m`, { task: "bigger", k: 2 }, "1<m<2"],
    [Q, { task: "solve" }, r`x_1=m,\quad x_2=1`],
    [Q, { task: "signs" }, r`0<m<1\ \lor\ m>1`],
    [Q, { task: "signs", where: "opposite" }, "m<0"],
    [Q, { task: "signs", where: "above", k: 2 }, "אין ערך מתאים"],
    [Q, { task: "root", k: 3 }, r`m=3,\ x_2=1`],
    [Q, { task: "relation", k: 10 }, r`m=-3\ \lor\ m=3`],
    [Q, { task: "relation", relation: "ratio", k: 3 }, r`m=\frac{1}{3}\ \lor\ m=3`],
    [W, { task: "signs" }, r`m<-3\ \lor\ 1<m<\frac{3}{2}`],
    [W, { task: "signs", where: "between", k: 1 }, "m<1"],
    [W, { task: "relation", relation: "inverse", k: 1 }, "אין ערך מתאים"],
    [W, { task: "solve" }, r`m\le \frac{3}{2}:\ x_{1,2}=\frac{m\pm \sqrt{-2 m+3}}{m-1}`],
    [r`x^2-4x+m=0`, { task: "relation", relation: "difference", k: 2 }, "m=3"],
  ])("%s %o", (latex, ask, answer) => {
    const s = solve(latex, ask);
    expect([s.answer, s.verified]).toEqual([answer, true]);
  });

  it("counts the solutions, also where the equation stops being quadratic", () => {
    const s = solve(W);
    expect(s.verified).toBe(true);
    expect(s.answer).toContain(r`שני פתרונות: }m<1\ \lor\ 1<m<\frac{3}{2}`);
    expect(s.answer).toContain(r`פתרון אחד: }m=1\ \lor\ m=\frac{3}{2}`);
  });

  it.each([
    [r`x^4-2mx^2+m+2=0`, "4 פתרונות: }m>2"], [r`4^x-2m\cdot 2^x+m+2=0`, r`פתרון אחד: }m<-2\ \lor\ m=2`], [r`x-2\sqrt{x}+m=0`, r`שני פתרונות: }0\le m<1`],
    [r`x^2-4|x|+m=0`, "3 פתרונות: }m=0"], [r`2^x=m-3`, "פתרון אחד: }m>3"], [r`\ln^2 x-2\ln x+m=0`, "שני פתרונות: }m<1"],
  ])("counts through a substitution: %s", (latex, part) => {
    const s = solve(latex);
    expect(s.answer).toContain(part);
    expect(s.verified).toBe(true);
  });
});

describe("a parameter in an inequality", () => {
  it.each<[string, Partial<Ask>, string]>([
    [r`(m-1)x^2-2mx+m+3>0`, { task: "always" }, r`m>\frac{3}{2}`],
    [r`mx^2+4x+m<0`, { task: "never" }, r`m\ge 2`],
    [r`mx^2+4x+m\le 0`, { task: "always" }, r`m\le -2`],
    [r`mx^2+2mx+1>0`, { task: "always" }, r`0\le m<1`],
    [r`x^2-(m+1)x+m<0`, { task: "solve" }, r`m>1:\quad 1<x<m;\ m<1:\quad m<x<1;\ m=1:\quad \varnothing`],
    [r`mx-1>x+m`, { task: "solve" }, r`m>1:\quad x>\frac{m+1}{m-1};\ m<1:\quad x<\frac{m+1}{m-1};\ m=1:\quad \varnothing`],
    // through a substitution: t = 2^x is positive, and t = x² isn't negative
    [r`4^x-2m\cdot 2^x+9>0`, { task: "always" }, "m<3"],
    [r`4^x-2m\cdot 2^x+9>0`, { task: "never" }, "אין ערך מתאים"],
    [r`4^x-2m\cdot 2^x+9\ge 0`, { task: "always" }, r`m\le 3`],
    [r`x^4-2mx^2+m+2>0`, { task: "always" }, "-2<m<2"],
    [r`m\cdot 4^x+2^x+m<0`, { task: "always" }, r`m<-\frac{1}{2}`],
    [r`m\cdot 4^x+2^x+m<0`, { task: "never" }, r`m\ge 0`],
    [r`m\cdot 2^x+m-3>0`, { task: "always" }, r`m\ge 3`],
    [r`m\cdot 2^x+m-3>0`, { task: "never" }, r`m\le 0`],
    [r`4^x-(m+1)2^x+m<0`, { task: "never" }, "m=1"],
    [r`4^x-(m+1)2^x+m<0`, { task: "solve" }, r`m\le 0:\quad x<0;\ 0<m<1:\quad \log_{2}\left(m\right)<x<0;\ m=1:\quad \varnothing;\ m>1:\quad 0<x<\log_{2}\left(m\right)`],
  ])("%s %o", (latex, ask, answer) => {
    const s = solve(latex, ask);
    expect([s.answer, s.verified]).toEqual([answer, true]);
  });

  it.each([
    [r`4^x-2m\cdot 2^x+m^2\le 0`, r`m>0:\quad x=\log_{2}\left(m\right)`], [r`x^4-mx^2\le 0`, r`m\le 0:\quad x=0`],
    [r`x-(m+1)\sqrt{x}+m<0`, r`m<0:\quad 0\le x<1;\ 0\le m<1:\quad m^{2}<x<1`], [r`x^4-(m+1)x^2+m\le 0`, "m"], [r`x^2-(m+2)|x|+2m>0`, "m"],
    [r`\ln^2 x-(m+1)\ln x+m<0`, "e"], [r`(\frac12)^x>m`, r`m>0:\quad x<\log_{\frac{1}{2}}\left(m\right)`], [r`e^{2x}-2me^x+m^2-1>0`, r`x>\ln\left(m+1\right)`],
  ])("solves through a substitution by the parameter: %s", (latex, part) => {
    const s = solve(latex, { task: "solve" });
    expect(s.answer).toContain(part);
    expect(s.verified).toBe(true);
  });

  it("explains what it doesn't solve", () => {
    expect(() => solve(r`4^x-2m\cdot 2^x+9>0`, { task: "solve" })).toThrow("השורשים כאן לא נכתבים בלי שורש");
    expect(() => solve("x^2-5x+6=0")).toThrow("אין כאן פרמטר");
    expect(() => solve("ax^2+bx+1=0")).toThrow("יותר מפרמטר אחד");
    expect(() => solve("x^3+mx+1=0")).toThrow("גבוהה");
    expect(() => solve("x^2+m")).toThrow(/[א-ת]/);
  });
});
