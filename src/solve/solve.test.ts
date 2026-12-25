import { describe, expect, it } from "vitest";
import { byLikelyUnknown, definitionParts, denominators, findVariables, integralParts, latexToGgb } from "./latexToGgb";
import { ggbToLatex } from "./ggbToLatex";
import { absoluteLogs, planSolve, runPlan } from "./quickSolve";

describe("latexToGgb", () => {
  const g = (latex: string) => latexToGgb(latex).ggb;

  it("converts fractions, roots and powers", () => {
    expect(g("\\frac{x^2-4}{x+2}")).toBe("((x^(2)-4)/(x+2))");
    expect(g("\\sqrt{x}+\\sqrt[3]{x}")).toBe("sqrt(x)+nroot(x,3)");
    expect(g("x^{10}")).toBe("x^(10)");
  });

  it("converts functions with and without parentheses", () => {
    expect(g("\\sin\\left(x\\right)")).toBe("sin(x)");
    expect(g("\\sin x")).toBe("sin(x)");
    expect(g("\\sin^2x+\\cos^{2}x")).toBe("(sin(x))^(2)+(cos(x))^(2)");
    expect(g("\\ln(2x)")).toBe("ln(2x)");
    expect(g("\\log x")).toBe("lg(x)");
    expect(g("\\log_{2}8")).toBe("log(2,8)");
  });

  it("handles constants, operators, abs and spacing", () => {
    expect(g("e^{2x}")).toBe("ℯ^(2x)");
    expect(g("2\\pi r")).toBe("2pi*r");
    expect(g("3\\cdot x\\times2")).toBe("3*x*2");
    expect(g("\\left|x-1\\right|")).toBe("abs(x-1)");
    expect(g("x\\le 3")).toBe("x<=3");
    expect(g("x^2\\,y")).toBe("x^(2)*y");
  });

  it("converts a system of equations", () => {
    const p = latexToGgb("\\begin{cases}x+y=1\\\\x-y=3\\end{cases}");
    expect(p.rows).toEqual(["x+y=1", "x-y=3"]);
    expect(p.ggb).toBe("{x+y=1, x-y=3}");
    expect(p.variables).toEqual(["x", "y"]);
  });

  it("rejects unsupported commands with a Hebrew message", () => {
    expect(() => g("\\mathbb{R}")).toThrow(/לא נתמך/);
  });

  it("finds variables, x first, ignoring function names", () => {
    expect(findVariables("sin(t)+a*x")).toEqual(["x", "a", "t"]);
    expect(findVariables("sqrt(2)+pi")).toEqual([]);
  });

  it("splits definitions", () => {
    expect(definitionParts("f(x)=x^2+1")).toEqual({ lhs: "f(x)", rhs: "x^2+1" });
    expect(definitionParts("y=3x")).toEqual({ lhs: "y", rhs: "3x" });
    expect(definitionParts("x^2-4=0")).toBeNull();
  });
});

describe("products are written explicitly (GeoGebra reads kx as one name)", () => {
  const g = (latex: string) => latexToGgb(latex).ggb;
  const cases: [string, string][] = [
    ["kx^3-3x^2+8kx", "k*x^(3)-3x^(2)+8k*x"],
    ["ax^3+bx^2", "a*x^(3)+b*x^(2)"],
    ["x^2-ax=0", "x^(2)-a*x=0"],
    ["ax=5", "a*x=5"],
    ["mx+n=0", "m*x+n=0"],
    ["a(x-1)=2", "a*(x-1)=2"],
    ["a\\left(x-1\\right)", "a*(x-1)"],
    ["(x-1)(x+2)", "(x-1)*(x+2)"],
    ["2(x+1)", "2(x+1)"],
    ["x\\ln x", "x*ln(x)"],
    ["x\\left(3-\\ln x\\right)", "x*(3-ln(x))"],
    ["\\sqrt{5x^2-kx}", "sqrt(5x^(2)-k*x)"],
    ["\\frac{\\sqrt{5x^2-kx}}{x^3}", "((sqrt(5x^(2)-k*x))/(x^(3)))"],
    ["4e^x-x+9\\ln(4-e^x)", "4ℯ^(x)-x+9ln(4-ℯ^(x))"],
    ["xe^{x}", "x*ℯ^(x)"],
    ["\\sin 2x\\cos x", "sin(2x)*cos(x)"],
    ["\\sin kx", "sin(k*x)"],
    ["\\cos x^2", "cos(x^(2))"],
    ["\\ln\\left|x\\right|", "ln(abs(x))"],
    ["\\ln\\sqrt{x}", "ln(sqrt(x))"],
    ["\\sin\\frac{x}{2}", "sin(((x)/(2)))"],
    ["\\sin^{-1}\\left(x\\right)", "asin(x)"],
    ["|x-3|<5", "abs(x-3)<5"],
    ["x|x-1|", "x*abs(x-1)"],
    ["||x|-2|=1", "abs(abs(x)-2)=1"],
    ["a_1q^2", "a_{1}*q^(2)"],
    ["f(x)+g(x)", "f(x)+g(x)"],
    ["\\frac{1}{x}\\left(a+\\frac{1}{\\ln^2x}\\right)", "((1)/(x))*(a+((1)/((ln(x))^(2))))"],
  ];
  it.each(cases)("%s", (latex, ggb) => expect(g(latex)).toBe(ggb));

  it("chooses the unknown, not the parameter", () => {
    expect(byLikelyUnknown(["a", "x"])).toEqual(["x", "a"]);
    expect(byLikelyUnknown(["k", "t"])).toEqual(["t", "k"]);
    expect(findVariables("2pi*x")).toEqual(["x"]);
    expect(findVariables("f(x)+a")).toEqual(["x", "a"]);
  });

  it("reads whole integrals and denominators", () => {
    expect(integralParts("\\int_{0}^{2} x^2\\,dx")).toEqual({ body: "x^2", variable: "x", from: "0", to: "2" });
    expect(integralParts("\\int\\frac{1}{t}dt")).toMatchObject({ body: "\\frac{1}{t}", variable: "t" });
    expect(denominators("\\frac{x^2-4}{x+2}+\\frac{1}{x}")).toEqual(["x+2", "x"]);
  });
});

describe("ggbToLatex (real GeoGebra outputs)", () => {
  const l = (s: string) => ggbToLatex(s).latex;

  it("solutions", () => {
    expect(l("{x = -2, x = 2}")).toBe("x = -2,\\quad x = 2");
    expect(l("{x = -sqrt(2), x = sqrt(2)}")).toBe("x = -\\sqrt{2},\\quad x = \\sqrt{2}");
    expect(l("{x < -2, x > 2}")).toBe(String.raw`x < -2\;\text{ או }\;x > 2`);
    expect(l("{(-1, 2), (1, -2)}")).toBe(String.raw`\left(-1, 2\right),\quad \left(1, -2\right)`);
    expect(l("{{x = 2, y = -1}}")).toBe("x = 2,\\; y = -1");
    expect(ggbToLatex("{}").empty).toBe(true);
  });

  it("calculus results", () => {
    expect(l("1 / 3 x³ - 4x + c_{1}")).toBe("\\frac{x^{3}}{3} - 4 x + C");
    expect(l("-16 / 3")).toBe("-\\frac{16}{3}");
    expect(l("3x² sin(x) + x³ cos(x)")).toBe("3 x^{2} \\sin\\left(x\\right) + x^{3} \\cos\\left(x\\right)");
    expect(l("1 / 2 / sqrt(x) + 1 / x")).toBe("\\frac{1}{2 \\sqrt{x}} + \\frac{1}{x}");
    expect(l("1 / (x ln(10))")).toBe("\\frac{1}{x \\ln\\left(10\\right)}");
    expect(l("ln(abs(x)) + c_{1}")).toBe("\\ln\\left(\\left|x\\right|\\right) + C");
    expect(l("ℯ")).toBe("e");
  });

  it("algebra results", () => {
    expect(l("(x - 2) (x - 3)")).toBe("\\left(x - 2\\right) \\left(x - 3\\right)");
    expect(l("x³ + 3x² + 3x + 1")).toBe("x^{3} + 3 x^{2} + 3 x + 1");
    expect(l("{x = 2k_{1} π + 1 / 6 π, x = 2k_{1} π + 5 / 6 π}")).toBe(
      "x = 2 k \\pi + \\frac{\\pi}{6},\\quad x = 2 k \\pi + \\frac{5 \\pi}{6}",
    );
    expect(l("{x = (-n) / m}")).toBe("x = -\\frac{n}{m}");
    expect(l("5 * 1 (k - 4x)")).toBe("5 \\left(k - 4 x\\right)");
    expect(l("sin⁻¹(k)")).toBe("\\arcsin\\left(k\\right)");
    expect(l("(x + 1)^(1 / 2)")).toBe("\\left(x + 1\\right)^{\\frac{1}{2}}");
  });
});

describe("planSolve / runPlan", () => {
  // a fake CAS that answers a few known commands
  const answers: Record<string, string> = {
    "Solve(x^(2)-4 = 0, x)": "{x = -2, x = 2}",
    "Solve(x^(2)-4=0, x)": "{x = -2, x = 2}",
    "Solve(x^(2)+1=0, x)": "{}",
    "NSolve(x^(2)+1=0, x)": "{}",
    "Solve(x^(5)-x-1=0, x)": "?",
    "NSolve(x^(5)-x-1=0, x)": "{x = 1.167303978261}",
    "Derivative(x^(3), x)": "3x²",
    "Integral(x^(2)-4, x)": "1 / 3 x³ - 4x + c_{1}",
    "Integral(x^(2)-4, x, 0, 2)": "-16 / 3",
    "Limit(((sin(x))/(x)), x, 0)": "1",
    "Integral(((1)/(x)), x)": "ln(abs(x)) + c_{1}",
    "Solve({x+y=1, x-y=3}, {x, y})": "{{x = 2, y = -1}}",
    "Solve(x^(2)-a*x=0, x)": "{x = 0, x = a}",
    "Solve(x^(2)-a*x=0, a)": "{a = x}",
    "CSolve(z^(2)+2z+5=0, z)": "{z = -1 + 2ί, z = -1 - 2ί}",
    "Simplify(((x^(2)-4)/(x+2)))": "x - 2",
    "Solve(x+2 = 0, x)": "{x = -2}",
    "Solve(sin(x)=k, x)": "{x = 2k_{1} π + asin(k)}",
    "Factor(Derivative(((x^(2)-4)/(x-1)), x))": "(x² - 2x + 4) / (x - 1)²",
  };
  const cas = (cmd: string) => answers[cmd] ?? "?";
  const run = (...args: Parameters<typeof planSolve>) => runPlan(planSolve(...args), cas, args[0]);

  it("solves, treating an expression as '= 0'", () => {
    expect(run("solve", "x^2-4").line).toBe("x = -2,\\quad x = 2");
    expect(run("solve", "x^2-4=0").answer).toBe("x = -2,\\quad x = 2");
  });

  it("reports no real solution and falls back to numeric solving", () => {
    expect(run("solve", "x^2+1=0").note).toBe("אין פתרון ממשי");
    const approx = run("solve", "x^5-x-1=0");
    expect(approx.answer).toBe("x = 1.167303978261");
    expect(approx.note).toContain("מקורב");
  });

  it("solves systems", () => {
    expect(run("solve", "\\begin{cases}x+y=1\\\\x-y=3\\end{cases}").answer).toBe("x = 2,\\; y = -1");
  });

  it("derivative of a definition keeps the function name", () => {
    expect(run("derivative", "f(x)=x^3").line).toBe("f'(x) = 3 x^{2}");
  });

  it("indefinite and definite integrals", () => {
    expect(run("integral", "x^2-4").line).toBe("\\int \\left(x^2-4\\right)\\,dx = \\frac{x^{3}}{3} - 4 x + C");
    expect(run("integral", "x^2-4", { from: "0", to: "2" }).line).toBe(
      "\\int_{0}^{2} \\left(x^2-4\\right)\\,dx = -\\frac{16}{3}",
    );
  });

  it("only parenthesises integrands that are sums", () => {
    expect(run("integral", String.raw`\frac{1}{x}`).line).toBe(String.raw`\int \frac{1}{x}\,dx = \ln\left(\left|x\right|\right) + C`);
  });

  it("keeps parameters apart from the unknown", () => {
    expect(run("solve", "x^2-ax=0").answer).toBe("x = 0,\\quad x = a");
    expect(run("solve", "x^2-ax=0", { variable: "a" }).answer).toBe("a = x");
    expect(planSolve("derivative", "f(x)=kx^3-3x^2+8kx").commands[0]).toBe("Derivative(k*x^(3)-3x^(2)+8k*x, x)");
  });

  it("does not confuse a parameter k with the integer of a general solution", () => {
    expect(run("solve", "\\sin x=k").line).toContain("n\\in\\mathbb{Z}");
  });

  it("solves over the complex numbers for z, and offers it otherwise", () => {
    expect(run("solve", "z^2+2z+5=0").answer).toBe("z = -1 + 2 i,\\quad z = -1 - 2 i");
    expect(run("solve", "x^2+1=0").tryComplex).toBe(true);
  });

  it("keeps the domain when a denominator cancels", () => {
    expect(run("simplify", "\\frac{x^2-4}{x+2}").line).toBe("\\frac{x^2-4}{x+2} = x - 2,\\quad x \\ne -2");
  });

  it("factors the derivative of a quotient", () => {
    expect(run("derivative", "\\frac{x^2-4}{x-1}").answer).toBe("\\frac{x^{2} - 2 x + 4}{\\left(x - 1\\right)^{2}}");
  });

  it("adds the absolute value that GeoGebra drops", () => {
    const evaluate = (cmd: string) => (cmd === "Solve(x² + 1 <= 0, x)" ? "{}" : "{x < 1}");
    expect(absoluteLogs("-ln(ln(x) - 3) + c_{1}", "((1)/(x*(3-ln(x))))", evaluate, "x")).toBe("-ln(abs(ln(x) - 3)) + c_{1}");
    expect(absoluteLogs("ln(x² + 1)", "((2x)/(x^(2)+1))", evaluate, "x")).toBe("ln(x² + 1)");
    expect(absoluteLogs("x ln(x) - x", "ln(x)", evaluate, "x")).toBe("x ln(x) - x");
  });

  it("limits", () => {
    expect(run("limit", "\\frac{\\sin x}{x}", { limitTo: "0" }).line).toBe("\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1");
  });
});

describe("matrices, sums and limits", () => {
  const g = (latex: string) => latexToGgb(latex).ggb;
  const M = String.raw`\begin{pmatrix}1&2\\3&4\end{pmatrix}`;

  it("converts matrices, determinants, transpose and inverse", () => {
    expect(g(M)).toBe("{{1,2},{3,4}}");
    expect(g(String.raw`\begin{vmatrix}a&b\\c&d\end{vmatrix}`)).toBe("Determinant({{a,b},{c,d}})");
    expect(g(`\\det${M}`)).toBe("Determinant({{1,2},{3,4}})");
    expect(g(`${M}^{T}`)).toBe("Transpose({{1,2},{3,4}})");
    expect(g(`${M}^{-1}`)).toBe("Invert({{1,2},{3,4}})");
    expect(g(`${M}${M}`)).toBe("{{1,2},{3,4}}*{{1,2},{3,4}}");
    expect(g(`2${M}^2`)).toBe("2{{1,2},{3,4}}^(2)");
    expect(g(String.raw`\begin{pmatrix}\frac{1}{2}&kx\end{pmatrix}`)).toBe("{{((1)/(2)),k*x}}");
    expect(() => g(String.raw`\begin{pmatrix}1&\\3&4\end{pmatrix}`)).toThrow("תא ריק");
  });

  it("converts sums, products and limits, up to a relation or a closing bracket", () => {
    expect(g(String.raw`\sum_{k=1}^{n}k^2`)).toBe("Sum(k^(2),k,1,n)");
    expect(g(String.raw`3\sum_{n=1}^{\infty}\left(\frac12\right)^n=6`)).toBe("3Sum((((1)/(2)))^(n),n,1,infinity)=6");
    expect(g(String.raw`\left(\sum_{k=1}^{3}k\right)+1`)).toBe("(Sum(k,k,1,3))+1");
    expect(g(String.raw`\prod_{k=1}^{4}k`)).toBe("Product(k,k,1,4)");
    expect(g(String.raw`\lim_{x\to 0^{+}}\frac{1}{x}`)).toBe("LimitAbove(((1)/(x)),x,0)");
    expect(g(String.raw`\lim\limits_{n\to\infty}\frac1n`)).toBe("Limit(((1)/(n)),n,infinity)");
    expect(() => g(String.raw`\sum k`)).toThrow("חסרים גבולות");
  });

  it("shows matrices and eigenvalues", () => {
    expect(ggbToLatex("{{1, 2}, {3, 4}}").latex).toBe(String.raw`\begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}`);
    expect(ggbToLatex("{2, 5}").latex).toBe(String.raw`2,\quad 5`);
    expect(ggbToLatex("{{x = 1, y = 2}, {x = 3, y = 4}}").latex).toBe(String.raw`\left(x = 1,\; y = 2\right),\quad \left(x = 3,\; y = 4\right)`);
  });

  it("plans the matrix and series commands", () => {
    const run = (op: Parameters<typeof planSolve>[0], latex: string, answer: string, opts = {}) => {
      const plan = planSolve(op, latex, opts);
      return { command: plan.commands[0], ...runPlan(plan, (c) => (c === plan.commands[0] ? answer : "?"), op) };
    };
    expect(run("det", M, "-2")).toMatchObject({ command: "Determinant({{1,2},{3,4}})", line: `\\det ${M} = -2` });
    expect(run("rank", M, "2").note).toBeUndefined();
    expect(run("rank", String.raw`\begin{pmatrix}1&a\\a&1\end{pmatrix}`, "2").note).toContain("הפרמטר");
    expect(run("taylor", "e^x", "1 + x", { degree: "1" })).toMatchObject({ command: "TaylorPolynomial(ℯ^(x), x, 0, 1)", line: "T_{1}(x) = 1 + x" });
    expect(run("series", String.raw`\frac{1}{2^n}`, "1", { from: "1", to: "∞" })).toMatchObject({
      command: "Sum(((1)/(2^(n))), n, 1, infinity)",
      line: String.raw`\sum_{n=1}^{\infty} \frac{1}{2^n} = 1`,
    });
    expect(run("series", String.raw`\sum_{k=1}^{3}k`, "6").line).toBe(String.raw`\sum_{k=1}^{3}k = 6`);
    expect(() => planSolve("taylor", "e^x", { degree: "x" })).toThrow("מספר שלם");
  });
});
