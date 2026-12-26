import { describe, expect, it } from "vitest";
import { parseExpr } from "../investigate/expr";
import { exerciseWays } from "../ways/algebra";
import { broken } from "./broken";
import { readExercise, solveExercise, solverFor, type Exercise } from "./read";

const r = String.raw;
const read = (latex: string): Exercise => {
  const e = readExercise(latex);
  return e.kind === "function" ? { kind: "simplify", f: e.f } : e;
};
const solve = (latex: string) => {
  const s = solveExercise(read(latex));
  expect(s.verified).toBe(true);
  expect(broken(s)).toEqual([]);
  return s;
};

describe("factorials and binomials", () => {
  it.each([
    [r`\frac{(n+1)!}{(n-1)!}=30`, "n=5"],
    [r`\binom{n}{2}=\binom{n}{3}`, "n=5"],
  ])("%s", (latex, answer) => expect(solve(latex).answer).toContain(answer));
});

describe("limits with letters", () => {
  it.each([
    [r`\lim_{x\to a}\frac{x^3-a^3}{x-a}`, "3 a^{2}"],
    [r`\lim_{h\to 0}\frac{\sin(x+h)-\sin x}{h}`, r`\cos`],
    [r`\lim_{x\to 0}\frac{e^{ax}-1}{x}`, "a"],
  ])("%s", (latex, answer) => expect(solve(latex).answer).toContain(answer));
});

describe("the derivative from its definition", () => {
  const define = (f: string, at: string | null, form: "h" | "x" = "h") => {
    const s = solveExercise({ kind: "definition", f: parseExpr(f), v: "x", name: "f", at: at === null ? null : parseExpr(at), form });
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
    return s;
  };
  it.each(["x^2", "3x^2-5x+7", "1/x", "sqrt(x)", "sin(x)", "x*sin(x)", "x^2+ln(x)"])("everywhere: %s", (f) => void define(f, null));
  it("at a point, both ways", () => {
    expect(define("x^2", "3").answer).toContain("6");
    expect(define("x^2", "3", "x").answer).toContain("6");
  });
  it("a corner has no derivative", () => expect(define("abs(x)", "0").answer).toContain("לא גזירה"));
});

describe("dividing polynomials", () => {
  it.each([
    [r`(x^3-2x^2-5x+6):(x-3)`, "x^{2}+x-2"],
    [r`(x^3+1):(x-1)`, "2"],
  ])("%s", (latex, answer) => {
    for (const layout of ["top", "side"] as const) {
      const e = read(latex);
      const s = solveExercise(e.kind === "division" ? { ...e, layout } : e);
      expect(s.verified).toBe(true);
      expect(broken(s)).toEqual([]);
      expect(s.answer).toContain(answer);
    }
  });
  it.each(["(5x+1)/((x-1)(x+2))", "(x^2+1)/(x(x-1)^2)", "1/(x^3+x)", "x^3/(x^2-4)"])("partial fractions: %s", (f) => {
    const s = solveExercise({ kind: "fractions", f: parseExpr(f), v: "x" });
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
  });
});

describe("exact values", () => {
  it.each([
    [r`\sin 15^\circ`, r`\frac{\sqrt{6}-\sqrt{2}}{4}`],
    [r`\cos\frac{7\pi}{12}`, r`\frac{\sqrt{2}-\sqrt{6}}{4}`],
    [r`\tan 105^\circ`, r`-2-\sqrt{3}`],
    [r`\sin 22.5^\circ`, r`\frac{\sqrt{2-\sqrt{2}}}{2}`],
    [r`\cos 36^\circ`, r`\frac{1+\sqrt{5}}{4}`],
    [r`\sin(-150^\circ)`, r`-\frac{1}{2}`],
    [r`\arccos\left(-\frac{\sqrt2}{2}\right)`, r`\frac{3\pi}{4}`],
    [r`\tan(\arcsin\frac35)`, r`\frac{3}{4}`],
    [r`\arctan 2+\arctan 3`, r`\frac{3\pi}{4}`],
    [r`\arcsin(\sin\frac{5\pi}{7})`, r`\frac{2\pi}{7}`],
    [r`\cos(\arcsin x)`, r`\sqrt{1-x^{2}}`],
  ])("%s", (latex, answer) => expect(solve(latex).answer).toBe(answer));
  it.each([[r`\sin 20^\circ`, "אין ערך מדויק"], [r`\arcsin 2`, "בין $-1$ ל-$1$"], [r`\tan 90^\circ`, "לא מוגדר"]])("%s has none", (latex, message) => {
    expect(() => solveExercise(read(latex))).toThrow(message);
  });
  it("15° also by the half of 30°", () => {
    const e = read(r`\sin 15^\circ`);
    const ways = exerciseWays(e, solveExercise(e));
    expect(ways).toHaveLength(1);
    expect(ways[0].verified).toBe(true);
  });
});

describe("equations with arcsin, arccos and arctan", () => {
  it.each([
    [r`\arcsin x=\frac{\pi}{6}`, r`x=\frac{1}{2}`],
    [r`\arcsin x=2`, "אין פתרון"],
    [r`\arcsin x=\arccos x`, r`x=\frac{\sqrt{2}}{2}`],
    [r`\arcsin x+x=0`, "x=0"],
    [r`\arctan x+\arctan(2x)=\frac{\pi}{4}`, r`x=\frac{-3+\sqrt{17}}{4}`],
    [r`\arcsin x=\arcsin(x^2)`, r`x_{1}=0,\quad x_{2}=1`],
    [r`\arcsin x>\frac{\pi}{6}`, r`\frac{1}{2}<x\le 1`],
  ])("%s", (latex, answer) => expect(solve(latex).answer).toBe(answer));
});

it("the board opens the tool that solves", () => {
  expect(solverFor(r`\sin 15^\circ`)).toBe("steps");
  expect(solverFor(r`\arcsin x=\arccos x`)).toBe("steps");
  expect(solverFor(r`(x^3-1):(x-1)`)).toBe("steps");
  expect(solverFor(r`\sum_{k=1}^{20}(3k-1)`)).toBe("progression");
  expect(solverFor(r`\sum_{n=1}^{\infty}\frac{1}{n^2}`)).toBe("series");
});
