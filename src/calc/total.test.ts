import { describe, expect, it } from "vitest";
import { totalOf, valuesIn } from "./total";

const both = (...lines: string[]) => { const v = valuesIn(lines); return v && (["sum", "product"] as const).map((how) => totalOf(v, how).replace(/(?<=\d) /g, "")); };

describe("the sum and the product of what is selected", () => {
  it("works with numbers, and keeps fractions and roots exact", () => {
    expect(both("3", "5", "7")).toEqual(["15", "105"]);
    expect(both(String.raw`\frac{1}{2}`, String.raw`\frac{1}{3}`)).toEqual([String.raw`\frac{5}{6}`, String.raw`\frac{1}{6}`]);
    expect(both("0.1", "0.2")).toEqual(["0.3", "0.02"]);
    expect(both(String.raw`\sqrt{2}`, String.raw`3\sqrt{2}`)).toEqual([String.raw`4\sqrt{2}`, "6"]);
    expect(both("-4", "3")).toEqual(["-1", "-12"]);
    expect(both(String.raw`\ln 2`, "1")?.[0]).toMatch(/approx|ln/);
  });
  it("takes the last value of a line that has a name", () => {
    expect(both("x=3", "S_{1}=2+2=4", String.raw`f(2)=\frac{\sqrt{4}}{2}\approx 1`)).toEqual(["8", "12"]);
    expect(both(String.raw`\alpha=30`, "P(A)=0.5")).toEqual(["30.5", "15"]);
    expect(both("AB=5", "BC=7")?.[0]).toBe("12");
    expect(both(String.raw`\bar{x}=2\frac{1}{2}`, "1")?.[0]).toBe(String.raw`\frac{7}{2}`);
  });
  it("adds angles in degrees, and only with one another", () => {
    const v = valuesIn([String.raw`\angle ABC=30^{\circ}`, String.raw`\alpha=45^\circ`])!;
    expect(v.degrees).toBe(true);
    expect(totalOf(v, "sum")).toBe(String.raw`75^{\circ}`);
    expect(valuesIn([String.raw`30^{\circ}`, "5"])).toBeNull();
    expect(both(String.raw`\sin 30^{\circ}`, "1")?.[0]).toBe(String.raw`\frac{3}{2}`);
  });
  it("simplifies expressions with letters", () => {
    expect(both("2x", "3x+1")).toEqual(["5x+1", "6x^{2}+2x"]);
    expect(both("f(x)=x^2", "g(x)=x+1")?.[0]).toBe("x^{2}+x+1");
    expect(both(String.raw`\frac{1}{2}`, "2x+1", "3x")?.[0]).toBe(String.raw`5x+\frac{3}{2}`);
    expect(both(String.raw`\frac{x}{x+1}`, String.raw`\frac{1}{x+1}`)?.[0]).toBe("1");
    expect(both("x(x+1)", "x+1")?.[0]).toBe("x^{2}+2x+1");
    expect(both("a", "-a")?.[0]).toBe("0");
    expect(both(String.raw`\frac{1}{x}`, "x")?.[1]).toBe("1");
  });
  it("keeps very small and very large numbers", () => {
    expect(both("0.00002", "0.00003")?.[1]).toBe(String.raw`6\cdot 10^{-10}`);
    expect(both(String.raw`1.6\cdot10^{-19}`, String.raw`3\cdot10^{8}`)?.[1]).toBe(String.raw`4.8\cdot 10^{-11}`);
    expect(both(String.raw`M=6\cdot10^{24}`, String.raw`m=7\cdot10^{22}`)?.[1]).toBe(String.raw`4.2\cdot 10^{47}`);
    expect(both(String.raw`\pi`, String.raw`2\pi`)).toEqual([String.raw`3\pi`, String.raw`2\pi^{2}`]);
    expect(both("0.00001x", "0.00001x")?.[1]).not.toBe("0");
  });
  it("takes an approximate value only when there is no other, and says so", () => {
    expect(both(String.raw`x_1\approx 3.2`, String.raw`x_2\approx 1.5`)).toEqual([String.raw`\approx 4.7`, String.raw`\approx 4.8`]);
    expect(both(String.raw`x=\frac{1}{3}\approx 0.33`, "1")?.[0]).toBe(String.raw`\frac{4}{3}`);
  });
  it("adds a calculation in degrees", () => {
    for (const line of [String.raw`180^{\circ}-30^{\circ}`, String.raw`\alpha=180^{\circ}-30^{\circ}=150^{\circ}`]) expect(both(line, String.raw`20^{\circ}`)?.[0]).toBe(String.raw`170^{\circ}`);
    expect(valuesIn([String.raw`180^{\circ}-30`, String.raw`20^{\circ}`])).toBeNull();
  });
  it("leaves a long product in its factors, at once", () => {
    const lines = Array.from({ length: 30 }, (_, i) => `x^{2}+${i + 1}x+1`);
    const start = performance.now();
    expect(both(...lines)?.[1]).toContain("(");
    expect(both(...lines.map((l) => String.raw`\frac{1}{${l}}`))?.[0]).toContain("frac");
    expect(performance.now() - start).toBeLessThan(4000);
  });
  it("has nothing to say about equations, inequalities, two values and one line", () => {
    for (const lines of [["x+y=5", "x-y=1"], ["2x=6", "3"], ["x(x+1)=6", "8"], ["x(x-2)=8", "1"], [String.raw`\sqrt{x}=3`, "2"], [String.raw`\ln(x)=3`, "2"], [String.raw`\sin(x)=1`, "2"], ["x<3", "4"], ["x=2,x=3", "1"], [String.raw`x=\pm 2`, "1"], ["3"], [String.raw`\int x dx`, "1"], [String.raw`\begin{pmatrix}1&2\\3&4\end{pmatrix}`, "2"], [String.raw`x\to 3`, "2"]]) expect(valuesIn(lines), lines.join(" ; ")).toBeNull();
  });
});
