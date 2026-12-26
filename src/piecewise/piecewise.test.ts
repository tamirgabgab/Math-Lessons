import { describe, expect, it } from "vitest";
import { evaluate, parseExpr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { broken } from "../steps/broken";
import { solverFor } from "../steps/read";
import { findLetters } from "./find";
import { investigate } from "./investigate";
import { joinRows, ownValueAt, readPiecewise, typed } from "./read";
import { continuity, differentiability } from "./smooth";

const r = String.raw;
const f = (...rows: [string, string][]) => joinRows("f(x)", rows);
const words = (s: { steps: { why?: string; latex?: string; text?: string }[] }) => s.steps.map((x) => `${x.why ?? ""} ${x.latex ?? x.text ?? ""}`).join("\n");
const number = (latex: string) => evaluate(parseExpr(latexToGgb(latex).ggb), {});

describe("reading", () => {
  it("reads the conditions the way they are typed", () => {
    const m = readPiecewise(f(["1", "x<=-1"], ["2", "-1<x<π/2"], ["3", "x>=π/2"]));
    expect(m.seams.map((s) => s.value)).toEqual([-1, Math.PI / 2]);
    expect([-1, 0, 1.5707, 2].map((x) => ownValueAt(m, x))).toEqual([1, 2, 2, 3]);
    expect(m.rules.map((x) => x.condition)).toEqual([r`x\le -1`, r`-1<x<\frac{\pi}{2}`, r`x\ge \frac{\pi}{2}`]);
  });
  it("reads LaTeX, a hole, the rest and a turned condition", () => {
    const hole = readPiecewise(r`f(x)=\begin{cases}\frac{\sin x}{x}&x\neq0\\1&x=0\end{cases}`);
    expect(hole.rules.map((x) => x.condition)).toEqual([r`x\ne 0`, "x=0"]);
    expect(ownValueAt(readPiecewise(f(["x", "x<0"], ["7", "אחרת"])), 0)).toBe(7);
    expect(ownValueAt(readPiecewise(f(["x", "0>x"], ["7", "3>=x>=0"])), 3)).toBe(7);
  });
  it("refuses two rules for one point, and an empty part", () => {
    expect(() => readPiecewise(f(["x", "x<=1"], ["2", "x>=1"]))).toThrow("כלל אחד");
    expect(() => readPiecewise(f(["x", "x<2"], ["2", "x>1"]))).toThrow("כלל אחד");
    expect(() => readPiecewise(f(["x", "3<x<1"], ["2", "x>4"]))).toThrow("ריק");
    expect(() => readPiecewise(f(["x", ""], ["2", "x>4"]))).toThrow("חסר התחום");
    expect(() => readPiecewise(f(["x", "x>a"], ["2", "x<0"]))).toThrow();
  });
  it("turns a condition of the board into typed text", () => {
    expect([r`-1\le x<\frac{\pi}{2}`, r`x\neq 0`, r`x\geqslant\frac{1}{2}`].map(typed)).toEqual(["-1≤x<π/2", "x≠0", "x≥1/2"]);
  });
  it("opens from an equation on the board, but not for a system", () => {
    expect(solverFor(r`f(x)=\begin{cases}x^2&x<1\\2x-1&x\ge 1\end{cases}`)).toBe("piecewise");
    expect(solverFor(r`\begin{cases}x+y=3\\x-y=1\end{cases}`)).toBe("steps");
  });
});

describe("continuity", () => {
  it.each([
    [[["x^2", "x<1"], ["2x-1", "x>=1"]], ["continuous"]],
    [[["x+1", "x<0"], ["e^x+1", "x>=0"]], ["jump"]],
    [[[r`\frac{x^2-4}{x-2}`, "x!=2"], ["5", "x=2"]], ["removable"]],
    [[[r`\frac{x^2-4}{x-2}`, "x!=2"], ["4", "x=2"]], ["continuous"]],
    [[[r`\frac{1}{x}`, "x<0"], ["x", "0<=x<2"], ["4-x", "אחרת"]], ["essential", "continuous"]],
    [[[r`\sin\frac{1}{x}`, "x!=0"], ["0", "x=0"]], ["essential"]],
    [[[r`x\sin\frac{1}{x}`, "x!=0"], ["0", "x=0"]], ["continuous"]],
    [[["x", "x<1"], ["x", "x>1"]], ["removable"]],
  ] as [[string, string][], string[]][])("%j", (rows, kinds) => {
    const s = continuity(readPiecewise(f(...rows)));
    expect(s.seams.map((x) => x.kind)).toEqual(kinds);
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
  });
  it("finds a point inside a rule where it isn't defined", () => {
    const s = continuity(readPiecewise(f([r`\frac{1}{x+3}`, "x<0"], ["x", "x>=0"])));
    expect(s.holes.map((h) => h.value)).toEqual([-3]);
    expect(s.answer).toContain("-3");
  });
  it("names the kind only in calculus", () => {
    const m = readPiecewise(f(["x+1", "x<0"], ["5", "x>=0"]));
    expect(words(continuity(m))).toContain("קפיצה");
    expect(words(continuity(m, false))).not.toContain("קפיצה");
  });
});

describe("differentiability", () => {
  it.each([
    [[["x^2", "x<1"], ["2x-1", "x>=1"]], [true], 2],
    [[["x^2+1", "x<=1"], ["3-x", "x>1"]], [false], null],
    [[["x+1", "x<0"], ["e^x+1", "x>=0"]], [false], null],
    [[[r`\frac{\sin x}{x}`, "x!=0"], ["1", "x=0"]], [true], 0],
    [[[r`x^2\sin\frac{1}{x}`, "x!=0"], ["0", "x=0"]], [true], 0],
    [[[r`x\sin\frac{1}{x}`, "x!=0"], ["0", "x=0"]], [false], null],
    [[["|x|", "x<1"], [r`\sqrt{x}`, "x>=1"]], [false, false], null],
    [[[r`-\sqrt{-x}`, "x<0"], [r`\sqrt{x}`, "x>=0"]], [false], null],
  ] as [[string, string][], boolean[], number | null][])("%j", (rows, smooth, slope) => {
    for (const how of ["sides", "definition"] as const) {
      const s = differentiability(readPiecewise(f(...rows)), how);
      expect(s.points.map((p) => p.smooth)).toEqual(smooth);
      if (slope !== null) expect(s.points[0].left).toBeCloseTo(slope, 6);
      expect(s.verified).toBe(true);
      expect(broken(s)).toEqual([]);
    }
  });
  it("writes the definition, or compares the two sides", () => {
    const m = readPiecewise(f(["x^2", "x<1"], ["2x-1", "x>=1"]));
    expect(words(differentiability(m, "definition"))).toContain(r`f'_{-}\left(1\right)=\lim_{x\to 1^{-}}\frac{f(x)-f\left(1\right)}{x-1}=\lim_{x\to 1^{-}} \frac{x^{2}-1}{x-1}`);
    expect(words(differentiability(m, "sides"))).toContain(r`\lim_{x\to 1^{-}}f'(x)=2\cdot 1=2`);
  });
  it("goes to the definition when f' has no limit", () => {
    const s = differentiability(readPiecewise(f([r`x^2\sin\frac{1}{x}`, "x!=0"], ["0", "x=0"])), "sides");
    expect(words(s)).toContain("הולכים לפי ההגדרה");
  });
});

describe("finding the letters", () => {
  it.each([
    [[["ax+b", "x<1"], ["x^2", "x>=1"]], "smooth", "", [{ a: 2, b: -1 }]],
    [[["-2", "x<=-1"], ["ax+b", "-1<x<3"], ["6", "x>=3"]], "continuous", "", [{ a: 2, b: 0 }]],
    [[[r`\frac{\sin(ax)}{x}`, "x<0"], ["2x+3", "x>=0"]], "continuous", "", [{ a: 3 }]],
    [[["ae^x+b", "x<=0"], [r`\ln(x+1)`, "x>0"]], "smooth", "", [{ a: 1, b: -1 }]],
    [[["ax^2+bx+c", "x<1"], [r`\ln x`, "x>=1"]], "smooth", "f(0)=2", [{ a: 3, b: -5, c: 2 }]],
    [[["ax^2+b", "x<=1"], [r`\frac{c}{x}`, "1<x<2"], ["x+d", "x>=2"]], "smooth", "", [{ a: 2, b: -6, c: -4, d: -4 }]],
    [[["ax^2+b", "x<=1"], [r`\frac{c}{x}`, "1<x<2"], ["x+d", "x>=2"]], "continuous", "f(0)=1, f(3)=5", [{ a: 7, b: 1, c: 8, d: 2 }]],
    [[[r`\sqrt{x+a}`, "x>=1"], ["bx", "x<1"]], "smooth", "", [{ a: -0.5, b: Math.SQRT1_2 }]],
    [[["x^2+ax", "x<=2"], ["a^2x-4", "x>2"]], "continuous", "", [{ a: (1 - Math.sqrt(17)) / 2 }, { a: (1 + Math.sqrt(17)) / 2 }]],
    [[[r`a\sin x`, "x<π/2"], ["bx", "x=π/2"], [r`2+\cos x`, "x>π/2"]], "continuous", "", [{ a: 2, b: 4 / Math.PI }]],
    [[["x^2+a", "x<1"], ["5x", "x>=1"]], "smooth", "", []],
  ] as [[string, string][], "continuous" | "smooth", string, Record<string, number>[]][])("%j %s %s", (rows, goal, more, want) => {
    const s = findLetters(readPiecewise(f(...rows)), goal, more);
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
    expect(s.functions).toHaveLength(want.length);
    const cases = want.length ? s.answer.split(r`\text{או}`) : [];
    want.forEach((values, i) => {
      const got = Object.fromEntries(cases[i].replace(/\\quad/g, "").split(",").map((x) => x.replace(/^\\ /, "").split("=")).map(([l, e]) => [l.trim(), number(e)]));
      expect(Object.keys(got).sort()).toEqual(Object.keys(values).sort());
      for (const l of Object.keys(values)) expect(got[l]).toBeCloseTo(values[l], 6);
    });
    // the function that was found really does what was asked
    for (const latex of s.functions) {
      const m = readPiecewise(latex);
      expect(continuity(m).seams.every((x) => x.kind === "continuous")).toBe(true);
      if (goal === "smooth") expect(differentiability(m, "definition").points.every((p) => p.smooth)).toBe(true);
    }
  });
  it("says when a letter stays free", () => {
    const s = findLetters(readPiecewise(f(["ax+b", "x<1"], ["x^2", "x>=1"])), "continuous");
    expect(s.answer).toContain("b=");
    expect(words(s)).toContain("אינסוף");
  });
  it("needs the point itself to be in the domain", () => {
    expect(() => findLetters(readPiecewise(f(["ax", "x<1"], ["2", "x>1"])), "continuous")).toThrow("לא מוגדרת");
  });
});

describe("the whole investigation", () => {
  const section = (s: ReturnType<typeof investigate>, id: string) => words(s.sections.find((x) => x.id === id)!);
  it("counts a corner at the seam as an extremum", () => {
    const s = investigate(readPiecewise(f(["x^2+1", "x<=1"], ["3-x", "x>1"])), "sides");
    expect(section(s, "extrema")).toContain(r`$\left(0,\ 1\right)$ מינימום, $\left(1,\ 2\right)$ מקסימום`);
    expect(section(s, "intercepts")).toContain(r`\left(3,\ 0\right)`);
    expect(section(s, "monotonic")).toContain("0<x<1");
  });
  it("compares values at a jump", () => {
    const s = investigate(readPiecewise(f([r`\frac{x^2}{x+1}`, "x<1"], ["3", "x=1"], [r`\frac{\ln x}{x}`, "x>1"])), "sides");
    expect(section(s, "extrema")).toContain(r`$\left(1,\ 3\right)$ מקסימום`);
    expect(section(s, "extrema")).toContain(r`\left(e,\ \frac{1}{e}\right)`);
    expect(section(s, "asymptotes")).toContain("x=-1");
    // the jump isn't a part of one rising interval
    expect(section(s, "monotonic")).toContain(r`0<x<1\ \lor\ 1<x<e`);
  });
  it("throws out a zero of the wrong rule", () => {
    const s = investigate(readPiecewise(f(["x^2-4x", "x<3"], ["x-6", "x>=3"])), "sides");
    expect(section(s, "intercepts")).toContain(r`x=4\ \times`);
    expect(section(s, "intercepts")).toContain(r`\left(0,\ 0\right),\quad \left(6,\ 0\right)`);
  });
  it("writes the graph for Desmos with open circles", () => {
    const { seed } = investigate(readPiecewise(f(["x", "x<1"], ["5", "x>=1"])), "sides");
    expect(seed.expressions[0].latex).toBe(r`f\left(x\right)=\left\{x<1:x,x\ge 1:5\right\}`);
    expect(seed.expressions.filter((e) => e.open).map((e) => e.latex)).toEqual([r`\left(1,1\right)`]);
  });
  it("asks for a finite part for a wave", () => {
    expect(() => investigate(readPiecewise(f([r`\sin x`, "x<0"], ["x", "x>=0"])), "sides")).toThrow("סופי");
  });
  const list: [string, string][][] = [
    [["|x|", "x<1"], [r`\sqrt{x}`, "x>=1"]],
    [[r`e^{\frac{1}{x}}`, "x<0"], [r`x\ln x`, "x>0"]],
    [["x^3-3x", "x<=2"], [r`\frac{4}{x}`, "x>2"]],
    [[r`\sin x`, "0<=x<=π"], ["x-\\pi", "π<x<=5"]],
    [["-2", "x<=-1"], ["2x", "-1<x<3"], ["6", "x>=3"]],
    [["x^3", "x<0"], ["x^2", "x>=0"]],
    [["xe^x", "x<0"], ["x-x^2", "x>=0"]],
    [["2^x", "x<=1"], [r`\frac{2}{x}`, "x>1"]],
    [[r`\sqrt{4-x^2}`, "x<0"], ["2-x", "x>=0"]],
  ];
  it.each(list.map((x) => [f(...x)]))("%s", (latex) => {
    const m = readPiecewise(latex);
    for (const how of ["sides", "definition"] as const) {
      const s = investigate(m, how);
      expect(s.sections.filter((x) => !x.verified).map((x) => x.id)).toEqual([]);
      expect(s.sections.flatMap((x) => broken(x))).toEqual([]);
      expect(s.sketch.length).toBeGreaterThan(5);
    }
  });
});
