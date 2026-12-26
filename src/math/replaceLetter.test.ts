import { describe, expect, it } from "vitest";
import { framed, roomOf } from "./frame";
import { latexToSvg } from "./latexToSvg";
import { lettersIn, readLetter, replaceLetter } from "./replaceLetter";

const r = String.raw;
describe("another letter", () => {
  const cases: [string, string, string, string][] = [
    [r`x^2-5x+6=0`, "x", "t", r`t^{2}-5t+6=0`],
    [r`f'(x)=\sin x+\cos(2x)`, "x", r`\alpha`, r`f'(\alpha)=\sin\alpha+\cos(2\alpha)`],
    [r`\int x\,dx`, "x", "t", r`\int t\,dt`],
    [r`f'(x)`, "f", "g", r`g'(x)`],
    [r`\vec{a}+\bar{a}'`, "a", "k", r`\vec{k}+\bar{k}'`],
    [r`\alpha x`, r`\alpha`, "a", r`ax`],
    [r`\pi r^2`, "r", "R", r`\pi R^{2}`],
    [r`\text{max x}=x`, "x", "t", r`\text{max x}=t`],
    [r`a_1+a_n`, "a", "b", r`b_{1}+b_{n}`],
    [r`\begin{pmatrix}x&1\\2&x\end{pmatrix}`, "x", "t", r`\begin{pmatrix}t&1\\2&t\end{pmatrix}`],
    [r`\textcolor{#e03131}{x}+1`, "x", "t", r`\textcolor{#e03131}{t}+1`],
  ];
  it.each(cases)("%s: %s → %s", (latex, from, to, want) => {
    expect(replaceLetter(latex, from, to)).toBe(want);
    expect(() => latexToSvg(want, { fontSize: 20, color: "#000" })).not.toThrow();
  });
  it("an equation without the letter stays as it was written", () => {
    expect(replaceLetter(r`\frac12 y^2`, "x", "t")).toBe(r`\frac12 y^2`);
    expect(replaceLetter(r`\max(a,b)\to\infty`, "x", "t")).toBe(r`\max(a,b)\to\infty`);
  });
  it("counts letters, and not words or signs", () => {
    expect([...lettersIn(r`\ln x+x^{n}\cdot\text{abc}\to\infty,\ \mathbb{R}`)]).toEqual([["x", 2], ["n", 1]]);
  });
  it("reads what was typed", () => {
    expect(["t", " α ", "alpha", r`\beta`, "ab", "1", "", "infty", "ש"].map(readLetter)).toEqual(["t", r`\alpha`, r`\alpha`, r`\beta`, null, null, null, null, null]);
  });
});

describe("frame", () => {
  const picture = { svg: '<svg xmlns="x" width="300" height="90"></svg>', width: 100, height: 30 };
  const opts = { fontSize: 20, color: "#1e1e1e", from: 0, to: 100, scale: 3 };
  it("grows around the equation", () => {
    const out = framed(picture, "box", opts);
    const room = roomOf("box", 20);
    expect([out.width, out.height, out.shift]).toEqual([100 + room.left + room.right, 30 + room.top + room.bottom, room.left]);
    expect(out.svg).toContain('stroke="#1e1e1e"');
    expect(framed(picture, "color", opts).svg).toContain("#ebfbee");
  });
  it("the number and the operation stay outside", () => {
    const out = framed(picture, "box", { ...opts, from: 40, to: 80 });
    expect([out.width, out.shift]).toEqual([100, 0]);
  });
  it("two lines under it don't move it", () => {
    const out = framed(picture, "double", opts);
    expect([out.width, out.shift]).toEqual([100, 0]);
    expect(out.height).toBeGreaterThan(30);
    expect(out.svg.match(/<path/g)).toHaveLength(2);
  });
});
