import { describe, expect, test } from "vitest";
import { BUILTIN } from "../library/content";
import { mathFragments, parseParagraph } from "../para/parse";
import { latexToSvg } from "./latexToSvg";
import { atRelation, ladder, paint, readParts, rowAt, withIds, withoutColors, write, type Row } from "./parts";

const r = String.raw;
const size = (latex: string) => {
  const { width, height } = latexToSvg(latex, { fontSize: 20, color: "#000" });
  return [width, height].map((x) => x.toFixed(1)).join(" ");
};
/** What each click on the same place marks, from the first one on. */
const clicks = (latex: string, path: number[]) => {
  const root = readParts(latex);
  return ladder(root, path).map((x) => write(rowAt(root, x.path).slice(x.from, x.to)));
};
/** Every part of the equation, by its path. */
const every = (row: Row, path: number[] = []): number[][] => row.flatMap((p, i) => [[...path, i], ...p.kids.flatMap((k, j) => every(k, [...path, i, j]))]);

describe("the parts of an equation", () => {
  test("every formula of the library is read, and looks the same when it's written back", () => {
    const formulas = [...new Set(BUILTIN.flatMap((x) => (x.kind === "formula" ? [x.body] : mathFragments(parseParagraph(x.body)))))];
    expect(formulas.length).toBeGreaterThan(1000);
    const different: string[] = [];
    for (const latex of formulas) {
      const back = write(readParts(latex));
      const was = size(latex);
      // the picture that is clicked lies exactly on the one that is seen
      if (write(readParts(back)) !== back || size(back) !== was || size(withIds(latex, "p")).split(" ")[0] !== was.split(" ")[0]) different.push(latex);
    }
    expect(different).toEqual([]);
  }, 60_000);

  test("another click on the same place marks more", () => {
    expect(clicks("2x^2-3x=5", [1, 0, 0])).toEqual(["x", "x^{2}", "2x^{2}", "2x^{2}-3x", "2x^{2}-3x=5"]);
    expect(clicks("2x^2-3x=5", [4])).toEqual(["x", "3x", "-3x", "2x^{2}-3x", "2x^{2}-3x=5"]);
    expect(clicks("2x^2-3x=5", [2])).toEqual(["-", "-3x", "2x^{2}-3x", "2x^{2}-3x=5"]);
    expect(clicks(r`\frac{(x+1)(x-2)}{x}+1`, [0, 0, 0, 0, 0])).toEqual(["x", "x+1", "(x+1)", "(x+1)(x-2)", r`\frac{(x+1)(x-2)}{x}`, r`\frac{(x+1)(x-2)}{x}+1`]);
    expect(clicks(r`3\sin(2x)`, [2, 0, 1])).toEqual(["x", "2x", "(2x)", r`\sin(2x)`, r`3\sin(2x)`]);
    // the sign of a sum goes with its limits
    expect(clicks(r`\sum_{k=1}^{n}k`, [0, 0, 0])).toEqual([r`\sum_{k=1}^{n}`, r`\sum_{k=1}^{n}k`]);
  });

  test("a colour is written once around neighbours, moves, and is taken away from the middle", () => {
    const root = readParts("x+3x=5");
    const red = paint(root, { path: [], from: 1, to: 4 }, "#e03131");
    expect(write(red)).toBe(r`x\textcolor{#e03131}{+3x}=5`);
    expect(write(paint(red, { path: [], from: 2, to: 3 }, null))).toBe(r`x\textcolor{#e03131}{+}3\textcolor{#e03131}{x}=5`);
    const half = paint(readParts(r`\frac{a+b}{c}`), { path: [], from: 0, to: 1 }, "#1971c2");
    expect(write(paint(half, { path: [0, 0], from: 0, to: 1 }, "#e03131"))).toBe(r`\textcolor{#1971c2}{\frac{\textcolor{#e03131}{a}+b}{c}}`);
    expect(write(paint(half, { path: [0, 0], from: 0, to: 1 }, null))).toBe(r`\frac{a\textcolor{#1971c2}{+b}}{\textcolor{#1971c2}{c}}`);
    expect(withoutColors(r`x\textcolor{#e03131}{+3x}=\textcolor{#1971c2}{\frac{\textcolor{#e03131}{1}}{2}}`)).toBe(r`x+3x=\frac{1}{2}`);
  });

  test("a coloured part doesn't move anything", () => {
    for (const latex of ["x^2-3x+2=0", r`\int_0^1 2x\,dx=\left[x^2\right]_0^1`, r`\lim_{x\to0}\frac{\sin x}{x}=1`, r`\sum_{k=1}^{n}k^2`, r`f'(x)=3(2x+1)^2\cdot2`, r`\sqrt{x^2+1}\le|x|+1`, r`\begin{cases}x+y=3\\2x-y=0\end{cases}`, r`P(A\mid B)=\frac{P(A\cap B)}{P(B)}`]) {
      const root = readParts(latex);
      const [width, height] = size(latex).split(" ").map(Number);
      for (const path of every(root))
        for (const x of ladder(root, path)) {
          const painted = write(paint(root, x, "#e03131"));
          const [w, h] = size(painted).split(" ").map(Number);
          // a power on coloured brackets stands one pixel higher
          expect([painted, w, Math.abs(h - height) < 1.5]).toEqual([painted, width, true]);
        }
    }
  });
});

test("the first relation sign that isn't inside something", () => {
  expect(atRelation("2x+1=5")).toEqual({ left: "2x+1", right: "=5", gap: true });
  expect(atRelation("=5")).toEqual({ left: "", right: "=5", gap: false });
  expect(atRelation(r`\Rightarrow x\le 3`)).toEqual({ left: r`\Rightarrow x`, right: r`\le3`, gap: true });
  expect(atRelation(r`\Rightarrow f(x)`)).toEqual({ left: "", right: r`\Rightarrow f(x)`, gap: false });
  expect(atRelation(r`\sum_{k=1}^{n}k`)).toBeNull();
  expect(atRelation(r`\textcolor{#e03131}{x=2}`)).toEqual({ left: r`\textcolor{#e03131}{x}`, right: r`\textcolor{#e03131}{=2}`, gap: true });
});
