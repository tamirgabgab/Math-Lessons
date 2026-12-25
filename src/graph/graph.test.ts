import { describe, expect, it } from "vitest";
import { graphExpressions, mergeExpressions } from "./fromLatex";
import { desmosNumber } from "./seed";

const s = String.raw;
const draw = (latex: string) => graphExpressions(latex).map((e) => e.latex.replace(/\\left|\\right|\s/g, ""));

describe("an equation from the board as a graph", () => {
  it("draws functions", () => {
    expect(draw(s`f(x)=x^2-4`)).toEqual(["f(x)=x^{2}-4"]);
    expect(draw(s`y=\frac{1}{x}`)).toEqual([s`y=\frac{1}{x}`]);
    expect(draw(s`\sin x+2`)).toEqual([s`y=\sin(x)+2`]);
    expect(draw(s`s(t)=5t^2`)).toEqual([s`y=5x^{2}`]);
    expect(draw(s`f'(x)=2x`)).toEqual(["y=2x"]);
    expect(draw(s`g(x)=e^{x}`)).toEqual(["g(x)=e^{x}"]);
  });

  it("gives a letter a slider", () => {
    expect(draw(s`f(x)=ax^2+b`)).toEqual(["f(x)=ax^{2}+b", "a=1", "b=1"]);
    expect(draw(s`y=mx+3`)).toEqual(["y=mx+3", "m=1"]);
    expect(draw(s`y=\alpha x`)).toEqual([s`y=\alphax`, s`\alpha=1`]);
  });

  it("draws equations, systems and inequalities", () => {
    expect(draw(s`x^2+y^2=9`)).toEqual(["x^{2}+y^{2}=9"]);
    expect(draw(s`2x+3=x^2`)).toEqual(["y=2x+3", "y=x^{2}"]);
    expect(draw(s`x^2-5x+6=0`)).toEqual(["y=x^{2}-5x+6"]);
    expect(draw(s`x=3`)).toEqual(["x=3"]);
    expect(draw(s`\begin{cases}x+y=5\\2x-y=1\end{cases}`)).toEqual(["x+y=5", "2x-y=1"]);
    expect(draw(s`x^2-4\le 0`)).toEqual([s`x^{2}-4\le0`]);
    expect(draw(s`y>x+1`)).toEqual(["y>x+1"]);
  });

  it("draws points", () => {
    expect(draw(s`\left(2,-3\right)`)).toEqual(["(2,-3)"]);
    expect(graphExpressions("A(1,2)")).toEqual([{ latex: s`\left(1,2\right)`, label: "A" }]);
  });

  it("says no in Hebrew", () => {
    for (const latex of [s`\begin{pmatrix}1&2\\3&4\end{pmatrix}`, "5", "3+4=7", s`\lim_{x\to0}\frac{\sin x}{x}`, "", s`\text{שלום}`]) expect(() => graphExpressions(latex), latex).toThrow(/אי אפשר להציג/);
  });
});

describe("adding to a graph that has expressions", () => {
  it("keeps names and sliders unique, and changes the colour", () => {
    const next = mergeExpressions([s`f\left(x\right)=x^{2}`, "a=2"], [{ latex: s`f\left(x\right)=ax` }, { latex: "a=1" }, { latex: "b=1" }]);
    expect(next.map((e) => e.latex)).toEqual(["y=ax", "b=1"]);
    expect(next[0].color).toBe("#c74440");
  });
  it("doesn't draw the same thing twice", () => {
    expect(mergeExpressions(["y=x"], [{ latex: "y=x" }])).toEqual([]);
    expect(mergeExpressions(["y=x"], [{ latex: "y=2x" }]).map((e) => e.latex)).toEqual(["y=2x"]);
  });
});

describe("numbers for Desmos", () => {
  it("never uses the e notation", () => {
    expect([0.1 + 0.2, -2, 1e-7, 2.5e-9, 1.5e21].map((v) => desmosNumber(v))).toEqual(["0.3", "-2", s`1\cdot10^{-7}`, s`2.5\cdot10^{-9}`, s`1.5\cdot10^{21}`]);
  });
});
