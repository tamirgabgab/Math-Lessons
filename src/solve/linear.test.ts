import { describe, expect, it } from "vitest";
import { findVariables, latexToGgb } from "./latexToGgb";
import { ggbToLatex } from "./ggbToLatex";
import { planSolve, runPlan, SOLVE_GROUPS } from "./quickSolve";

const r = String.raw;
const g = (latex: string) => latexToGgb(latex).ggb;
const l = (ggb: string) => ggbToLatex(ggb).latex;

describe("latexToGgb: matrices, sums and limits", () => {
  it.each([
    [r`\begin{pmatrix}1&2\\3&4\end{pmatrix}`, "{{1,2},{3,4}}"],
    [r`\begin{bmatrix} 1 & -2 \\ \frac{1}{2} & 0 \\ \end{bmatrix}`, "{{1,-2},{((1)/(2)),0}}"],
    [r`\begin{pmatrix}ab&2k\\0&1\end{pmatrix}`, "{{a*b,2k},{0,1}}"],
    [r`\left(\begin{array}{cc|c}1&2&5\\3&4&6\end{array}\right)`, "({{1,2,5},{3,4,6}})"],
    [r`\begin{vmatrix}1&2\\3&4\end{vmatrix}`, "Determinant({{1,2},{3,4}})"],
    [r`\det\begin{pmatrix}1&2\\3&4\end{pmatrix}`, "Determinant({{1,2},{3,4}})"],
    [r`\det\left(\begin{pmatrix}1&2\\3&4\end{pmatrix}\right)`, "Determinant({{1,2},{3,4}})"],
    [r`\det A`, "Determinant(A)"],
    [r`\begin{pmatrix}1&2\\3&4\end{pmatrix}^{T}`, "Transpose({{1,2},{3,4}})"],
    [r`\begin{pmatrix}1&2\\3&4\end{pmatrix}^{-1}`, "Invert({{1,2},{3,4}})"],
    [r`\begin{pmatrix}1&2\\3&4\end{pmatrix}\begin{pmatrix}1\\1\end{pmatrix}`, "{{1,2},{3,4}}*{{1},{1}}"],
    [r`2\begin{pmatrix}1&2\\3&4\end{pmatrix}+\begin{pmatrix}1&0\\0&1\end{pmatrix}`, "2{{1,2},{3,4}}+{{1,0},{0,1}}"],
    ["A^{T}", "A^(T)"],
    [r`\sum_{k=1}^{n} k^2`, "Sum(k^(2),k,1,n)"],
    [r`\sum^{n}_{k=1} k + 5`, "Sum(k+5,k,1,n)"],
    [r`\sum\limits_{k=1}^{\infty}\frac{1}{k^2}`, "Sum(((1)/(k^(2))),k,1,infinity)"],
    [r`\prod_{i=1}^{n} i`, "Product(i,i,1,n)"],
    [r`\left(\sum_{k=1}^{n} k\right)^2`, "(Sum(k,k,1,n))^(2)"],
    [r`\sum_{k=1}^{n} k = \frac{n(n+1)}{2}`, "Sum(k,k,1,n)=((n*(n+1))/(2))"],
    [r`\dbinom{5}{2}`, "nCr(5,2)"],
    [r`\lim_{x\to 0^{+}}\frac{1}{x}`, "LimitAbove(((1)/(x)),x,0)"],
    [r`\lim_{x\to 2^-} x`, "LimitBelow(x,x,2)"],
    [r`\lim\limits_{n \to \infty} \frac{1}{n}`, "Limit(((1)/(n)),n,infinity)"],
    [r`\lim_{x\rightarrow-\infty} x`, "Limit(x,x,-infinity)"],
  ])("%s", (latex, ggb) => expect(g(latex)).toBe(ggb));

  it("keeps an augmented system of equations a system", () => {
    expect(latexToGgb(r`\begin{array}{l}x+y=1\\x-y=3\end{array}`).rows).toEqual(["x+y=1", "x-y=3"]);
  });

  it("explains what is missing", () => {
    expect(() => g(r`\begin{pmatrix}1&2`)).toThrow(/חסר/);
    expect(() => g(r`\sum k`)).toThrow(/גבולות/);
    expect(() => g(r`\lim x`)).toThrow(/שואף/);
  });

  it("does not take command names for variables", () => {
    expect(findVariables("Determinant({{1,2},{3,4}})+nCr(5,2)")).toEqual([]);
    expect(findVariables("LimitAbove(((1)/(x)),x,0)")).toEqual(["x"]);
    expect(findVariables("Sum(k^(2),k,1,n)").sort()).toEqual(["k", "n"]);
  });
});

describe("ggbToLatex: matrices", () => {
  it.each([
    ["{{1, 2}, {3, 4}}", r`\begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}`],
    ["{{-2, 1}, {3 / 2, -1 / 2}}", r`\begin{pmatrix} -2 & 1 \\ \frac{3}{2} & -\frac{1}{2} \end{pmatrix}`],
    ["{{1}, {2}}", r`\begin{pmatrix} 1 \\ 2 \end{pmatrix}`],
    ["{2, 3}", r`2,\quad 3`],
    ["{{x = 2, y = -1}}", r`x = 2,\; y = -1`],
    ["{{x = 1, y = 2}, {x = 3, y = 4}}", r`\left(x = 1,\; y = 2\right),\quad \left(x = 3,\; y = 4\right)`],
    ["∞", r`\infty`],
    ["-Infinity", r`-\infty`],
  ])("%s", (ggb, latex) => expect(l(ggb)).toBe(latex));
});

describe("quick solve: linear algebra, series and Taylor", () => {
  const answers: Record<string, string> = {
    "Determinant({{1,2},{3,4}})": "-2",
    "Invert({{1,2},{3,4}})": "{{-2, 1}, {3 / 2, -1 / 2}}",
    "MatrixRank({{1,2},{3,4}})": "2",
    "ReducedRowEchelonForm({{1,2},{3,4}})": "{{1, 0}, {0, 1}}",
    "Eigenvalues({{2,0},{0,3}})": "{2, 3}",
    "Eigenvectors({{2,0},{0,3}})": "{{1, 0}, {0, 1}}",
    "Transpose({{1,2},{3,4}})": "{{1, 3}, {2, 4}}",
    "TaylorPolynomial(ℯ^(x), x, 0, 3)": "1 + x + 1 / 2 x² + 1 / 6 x³",
    "Sum(((1)/(k^(2))),k,1,infinity)": "π² / 6",
    "Sum(k^(2), k, 1, n)": "1 / 3 n³ + 1 / 2 n² + 1 / 6 n",
    "Numeric(Sum(((1)/(k^(3))),k,1,infinity))": "1.202056903159",
    "LimitAbove(((1)/(x)),x,0)": "∞",
  };
  const run = (...args: Parameters<typeof planSolve>) => runPlan(planSolve(...args), (cmd) => answers[cmd] ?? "?", args[0]);
  const M = r`\begin{pmatrix}1&2\\3&4\end{pmatrix}`;
  const D = r`\begin{pmatrix}2&0\\0&3\end{pmatrix}`;

  it("matrices", () => {
    expect(run("det", M).line).toBe(`\\det ${M} = -2`);
    expect(run("det", M.replaceAll("pmatrix", "vmatrix")).line).toBe(`${M.replaceAll("pmatrix", "vmatrix")} = -2`);
    expect(run("inverse", M).line).toBe(r`${M}^{-1} = \begin{pmatrix} -2 & 1 \\ \frac{3}{2} & -\frac{1}{2} \end{pmatrix}`);
    expect(run("rank", M).line).toBe(r`\operatorname{rank} ${M} = 2`);
    expect(run("rref", M).line).toBe(r`${M} \sim \begin{pmatrix} 1 & 0 \\ 0 & 1 \end{pmatrix}`);
    expect(run("transpose", M).line).toBe(r`${M}^{T} = \begin{pmatrix} 1 & 3 \\ 2 & 4 \end{pmatrix}`);
    expect(run("eigenvalues", D).line).toBe(r`\lambda = 2,\quad 3`);
    expect(run("eigenvectors", D).line).toBe(r`v = \begin{pmatrix} 1 & 0 \\ 0 & 1 \end{pmatrix}`);
  });

  it("warns about special values of a parameter, and explains missing eigenvectors", () => {
    expect(planSolve("rank", r`\begin{pmatrix}1&k\\3&4\end{pmatrix}`).note).toContain("בנפרד");
    expect(planSolve("rank", M).note).toBeUndefined();
    expect(() => run("eigenvectors", M)).toThrow(/לכסינה/);
    expect(() => run("inverse", D)).toThrow(/אין הופכית/);
  });

  it("Taylor", () => {
    expect(run("taylor", "f(x)=e^x").line).toBe(r`T_{3}(x) = 1 + x + \frac{x^{2}}{2} + \frac{x^{3}}{6}`);
    expect(() => run("taylor", "e^x", { degree: "n" })).toThrow(/שלם/);
  });

  it("series and limits, from the editor or from the parameters", () => {
    const basel = r`\sum_{k=1}^{\infty}\frac{1}{k^2}`;
    expect(run("series", basel).line).toBe(r`${basel} = \frac{\pi^{2}}{6}`);
    expect(run("series", "k^2", { sumVar: "k", from: "1", to: "n" }).line).toContain(r`\sum_{k=1}^{n} k^2 = `);
    const approx = run("series", basel.replace("k^2", "k^3"));
    expect(approx.answer).toBe("1.202056903159");
    expect(approx.note).toContain("מקורב");
    expect(run("limit", r`\lim_{x\to 0^{+}}\frac{1}{x}`).line).toBe(r`\lim_{x\to 0^{+}}\frac{1}{x} = \infty`);
  });

  it("shows the matrix row only when there is a matrix", () => {
    const linear = SOLVE_GROUPS.find((x) => x.id === "linear")!;
    expect([M, r`\det A`, "x^2-4"].map(linear.when)).toEqual([true, true, false]);
  });
});
