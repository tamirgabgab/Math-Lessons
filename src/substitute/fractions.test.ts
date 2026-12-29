import { describe, expect, it } from "vitest";
import { evaluate, parseExpr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { broken } from "../steps/broken";
import type { Step } from "../linalg/answers";
import { canSplit, splitFrom, splitLines, type Way } from "./fractions";

const r = String.raw;
const lines = (of: string, way: Way = "roots") => splitLines({ of, way }).map((l) => l.latex);
const last = (of: string, way?: Way) => lines(of, way).at(-1)!;
const value = (latex: string, x: number) => evaluate(parseExpr(latexToGgb(latex.replace(/^f\(x\)=/, "")).ggb), { x });

describe("partial fractions of a line on the board", () => {
  it("writes every line, by roots and by coefficients", () => {
    const of = r`\int\frac{2x+3}{x^2-x-2}dx`;
    expect(lines(of)).toEqual([
      r`=\int \frac{2 x+3}{\left(x+1\right)\left(x-2\right)}\,dx`,
      r`\frac{2 x+3}{\left(x+1\right)\left(x-2\right)}=\frac{A}{x+1}+\frac{B}{x-2}`,
      r`2 x+3=A\left(x-2\right)+B\left(x+1\right)`,
      r`x=-1:\quad 1=-3A\ \Rightarrow\ A=-\frac{1}{3}`,
      r`x=2:\quad 7=3B\ \Rightarrow\ B=\frac{7}{3}`,
      r`\int\frac{2x+3}{x^2-x-2}dx=-\frac{1}{3}\int \frac{1}{x+1}\,dx+\frac{7}{3}\int \frac{1}{x-2}\,dx`,
    ]);
    expect(lines(of, "powers").slice(3, 6)).toEqual([r`2 x+3=\left(A+B\right)x+\left(-2A+B\right)`, r`\begin{cases} 2=A+B \\ 3=-2A+B \end{cases}`, r`A=-\frac{1}{3},\quad B=\frac{7}{3}`]);
  });
  it("both ways end at the same fractions, which are equal to the first one", () => {
    for (const of of [r`f(x)=\frac{x^2+1}{x(x-1)^2}`, r`f(x)=\frac{1}{x^3+x}`, r`f(x)=\frac{x^3}{x^2-4}`, r`f(x)=\frac{5}{2x^2-2}`, r`f(x)=\frac{x}{(2x-1)(x+3)}`, r`f(x)=\frac{x+1}{x^2(x^2+1)^2}`, r`f(x)=\frac{x^4}{x^4-1}`]) {
      const [a, b] = [last(of), last(of, "powers")];
      expect(a).toBe(b);
      for (const x of [0.3, 1.7, -2.4]) expect(value(a, x), of).toBeCloseTo(value(of, x), 8);
      for (const way of ["roots", "powers"] as const) expect(broken({ steps: lines(of, way).map((latex) => ({ latex })) as Step[] }), of).toEqual([]);
    }
  });
  it("keeps a name, a number in front and the limits", () => {
    expect(last(r`I=3\int\frac{x}{(2x-1)(x+3)}dx`)).toBe(r`I=3\left(\frac{1}{7}\int \frac{1}{2 x-1}\,dx+\frac{3}{7}\int \frac{1}{x+3}\,dx\right)`);
    expect(last(r`I=\int_0^1\frac{x^3}{x^2-4}\,dx`)).toBe(r`I=\int_{0}^{1} x\,dx+2\int_{0}^{1} \frac{1}{x-2}\,dx+2\int_{0}^{1} \frac{1}{x+2}\,dx`);
    expect(last(r`Y(s)=\frac{s+3}{s^2+3s+2}`)).toBe(r`Y(s)=\frac{2}{s+1}-\frac{1}{s+2}`);
  });
  it("doesn't glue two numbers", () => {
    expect(last(r`I=3\int\frac{2x-2}{x^2-1}dx`)).toBe(r`I=3\left(2\int \frac{1}{x+1}\,dx\right)`);
    expect(last(r`2\int\frac{x-1}{2x^2-2}dx`)).toContain(r`2\left(\frac{1}{2}\int`);
  });
  it("doesn't split an integral whose parts may diverge", () => {
    expect(last(r`\int_1^\infty\frac{dx}{x(x+1)}`)).toBe(r`\int_1^\infty\frac{dx}{x(x+1)}=\int_{1}^{\infty} \left(\frac{1}{x}-\frac{1}{x+1}\right)\,dx`);
    expect(last(r`\int_1^b\frac{1}{x(x+1)}dx`)).toContain(r`\left(\frac{1}{x}-\frac{1}{x+1}\right)`);
    expect(last(r`\int_0^1\frac{x-1}{x^2-1}dx`)).not.toMatch(/\\int.*\\int.*\\int/);
  });
  it("goes on from its own lines, and the way can change until the constants are looked for", () => {
    const of = r`\frac{1}{x^2-1}`;
    let from = splitFrom(of, undefined, "roots")!;
    const seen: string[] = [];
    let latex = of;
    for (let state: typeof from | null = from; state; state = splitFrom(latex, state.mark, "roots")) { latex = state.next[0].latex; seen.push(latex); }
    expect(seen).toEqual(lines(of));
    // the line without denominators is the last place to choose
    from = splitFrom(seen[2], { of, way: "roots" }, "powers")!;
    expect([from.open, from.mark.way, from.next[0].latex]).toEqual([true, "powers", lines(of, "powers")[3]]);
    from = splitFrom(seen[3], { of, way: "roots" }, "powers")!;
    expect([from.open, from.mark.way]).toEqual([false, "roots"]);
    // a line that was changed by hand starts again from itself
    expect(splitFrom(r`\frac{1}{x^2-4}`, { of, way: "roots" }, "roots")!.mark.of).toBe(r`\frac{1}{x^2-4}`);
  });
  it("is offered only where there is something to split", () => {
    for (const latex of [r`\int\frac{x}{x^2+1}dx`, r`y=\frac{x}{2}`, r`\frac{1}{x}+\frac{1}{x+1}`, r`\frac{1}{x}`, r`\int\frac{\sin x}{x^2-1}dx`, r`\frac{a}{x^2-1}`, r`\frac{1}{x^2-1}<2`, "x^2", r`\frac{1}{x`, r`\lim_{x\to1}\frac{x}{x^2-1}`]) expect(canSplit(latex), latex).toBe(false);
    for (const latex of [r`\int\frac{1}{x^2-1}dx`, r`\frac{1}{n(n+1)}`, r`\int\frac{x^2-1}{x-1}dx`]) expect(canSplit(latex), latex).toBe(true);
    const of = r`\frac{1}{x^2-1}`;
    expect(canSplit(last(of), { of, way: "roots" })).toBe(false);
  });
});
