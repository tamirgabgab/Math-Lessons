import { describe, expect, it, vi } from "vitest";
import { breakOf, renderEquation, signAt } from "./insertEquation";
import { breaksOf, inTwoRows, rowsOf, systemOf, withIds } from "./parts";

const r = String.raw;
vi.mock("@excalidraw/excalidraw", () => ({}));
const value = { fontSize: 28, color: "#000" };
const LONG = r`(x+1)(x-2)+3x^2-5x+7=x^3+2x^2-4x+9-\frac{1}{x}+\sqrt{x^2+1}`;

describe("a system from lines", () => {
  it("joins equations, also with a system among them", () => {
    expect(systemOf(["x+y=3", "x-y=1"])).toBe(r`\begin{cases}x+y=3\\x-y=1\end{cases}`);
    expect(systemOf([systemOf(["x+y=3", "x-y=1"]), "z=2"])).toBe(r`\begin{cases}x+y=3\\x-y=1\\z=2\end{cases}`);
  });
  it.each([
    [r`\begin{cases}x+y=3\\x-y=1\end{cases}`, ["x+y=3", "x-y=1"]],
    [r`\begin{aligned}x+y&=3\\[4pt]x-y&=1\end{aligned}`, ["x+y=3", "x-y=1"]],
    [r`\left\{\begin{array}{l}x+y=3\\x-y=1\\\end{array}\right.`, ["x+y=3", "x-y=1"]],
    [r`\textcolor{#e03131}{\begin{cases}x=3\\y=1\end{cases}}`, [r`\textcolor{#e03131}{x=3}`, r`\textcolor{#e03131}{y=1}`]],
  ])("takes %s apart", (latex, rows) => expect(rowsOf(latex)).toEqual(rows));
  it("keeps a row that begins with a square bracket", () => {
    const system = systemOf(["x=1", "[x+1]^2=4"]);
    expect(renderEquation({ latex: system, ...value }).rendered.height).toBeGreaterThan(40);
    expect(rowsOf(system)).toEqual(["x=1", "[x+1]^{2}=4"]);
  });
  it("leaves functions by cases, matrices and single lines", () => {
    for (const latex of [r`f(x)=\begin{cases}x&x>0\\1&x\le0\end{cases}`, r`\begin{pmatrix}1&2\\3&4\end{pmatrix}`, r`\begin{array}{cc}1&2\\3&4\end{array}`, "x=1", r`\begin{cases}x=1\end{cases}`, r`\frac{`]) expect(rowsOf(latex)).toBeNull();
  });
});

describe("a long line in two rows", () => {
  it("breaks only between terms", () => {
    expect(breaksOf("-x+1=-2+y").map((b) => b.at)).toEqual([2, 4, 7]);
    expect(breaksOf(r`\frac{x+1}{2}`)).toEqual([]);
    expect(breaksOf(r`\sum_{k=1}^n -k`)).toEqual([]);
    expect(breaksOf(r`x+`)).toEqual([]);
    expect(breaksOf("y=|x-3|^2+2").map((b) => b.at)).toEqual([1, 7]);
    expect(breaksOf(r`\left|x-3\right|+2`)).toHaveLength(1);
  });
  it("prefers an = that comes later, and otherwise the more even place", () => {
    expect(inTwoRows("a+b=c+d=e+f", breakOf("a+b=c+d=e+f")!.at)).toBe(r`\begin{aligned}a+b&=c+d\\&=e+f\end{aligned}`);
    expect(inTwoRows("y=a+b+c+d", breakOf("y=a+b+c+d")!.at)).toBe(r`\begin{aligned}y&=a+b\\&\phantom{{}={}}+c+d\end{aligned}`);
    expect(inTwoRows("a+b+c+d", 3)).toBe(r`\begin{aligned}&a+b\\&\qquad{}+c+d\end{aligned}`);
    expect(breakOf("xy")).toBeNull();
  });
  it("is narrower and still has the same LaTeX, its number and its sign in place", () => {
    const [one, two] = [false, true].map((broken) => renderEquation({ latex: LONG, ...value, number: 2, broken }));
    expect(two.data.latex).toBe(LONG);
    expect(two.data.broken).toBe(true);
    expect(two.rendered.width).toBeLessThan(one.rendered.width * 0.75);
    expect(two.rendered.height).toBeGreaterThan(one.rendered.height * 1.5);
  });
  it("knows where the = is, unless the second row begins with it", () => {
    const sign = (latex: string, broken: boolean) => signAt(renderEquation({ latex, ...value, number: 2, broken }).data);
    const long = r`y=x^4-3x^3+2x^2-5x+7+\frac{1}{x}`;
    expect(sign(long, true)).toBeCloseTo(sign(long, false)!, 0);
    expect(sign(LONG, true)).toBeNull();
  });
  it("has the same picture with ids, and the paths of the line itself", () => {
    const math = { latex: LONG, ...value, broken: true };
    const [plain, ids] = [renderEquation(math).rendered, renderEquation(math, "p0_").rendered];
    expect([ids.width, ids.height]).toEqual([plain.width, plain.height]);
    const paths = (svg: string) => [...svg.matchAll(/id="(p0_[\d-]+b?)"/g)].map((m) => m[1]).sort();
    expect(paths(ids.svg)).toEqual(paths(renderEquation({ ...math, broken: false }, "p0_").rendered.svg));
    expect(withIds("x=1", "p")).not.toContain("aligned");
  });
  it("draws a short line as usual when the place is gone", () => {
    expect(renderEquation({ latex: "xy", ...value, broken: true }).rendered).toEqual(renderEquation({ latex: "xy", ...value }).rendered);
  });
});
