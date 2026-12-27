import { describe, expect, it } from "vitest";
import { readParts, rowAt, write, type Range } from "../math/parts";
import { changesBetween } from "./diff";

const r = String.raw;
const show = (latex: string, list: Range[]) => {
  const root = readParts(latex);
  return list.map(({ path, from, to }) => write(rowAt(root, path).slice(from, to)).replace(/\\left|\\right|\\,| /g, ""));
};

/** Two lines, and what is marked in each of them. */
const LINES: [string, string, string[], string[]][] = [
  ["2(x+3)-5=7", "2x+6-5=7", ["2(x+3)"], ["2x+6"]],
  ["2x-3=7", "2x=10", ["-3", "7"], ["10"]],
  ["2x=10", "x=5", ["2", "10"], ["5"]],
  ["5x=2x+9", "5x-2x=9", ["2x"], ["-2x"]],
  ["3x+2x-5=0", "5x-5=0", ["3x+2x"], ["5x"]],
  ["x+3=5", "3+x=5", [], []],
  [r`\frac{x^2-9}{x-3}=4`, r`\frac{(x-3)(x+3)}{x-3}=4`, ["x^{2}-9"], ["(x-3)(x+3)"]],
  ["(x+2)^2=9", "(x+3)^2=9", ["+2"], ["+3"]],
  ["3x^2=12", "3x^4=12", ["2"], ["4"]],
  [r`-2x\lt 6`, r`x\gt -3`, ["-2x", "6", r`\lt`], ["x", "-3", r`\gt`]],
  [r`2\cdot x=4`, "2x=4", [], []],
  [r`f(x)=(x+1)^2-4`, "=x^2+2x+1-4", ["(x+1)^{2}"], ["x^{2}+2x+1"]],
  [r`\Rightarrow 2x=4`, "2x=6", ["4"], ["6"]],
  [r`\frac{x^2-9}{x-3}=4`, r`x+3=4,x\ne 3`, [r`\frac{x^{2}-9}{x-3}`], ["x+3", "x", "3"]],
  ["x^2-4=0", "(x-2)(x+2)=0", ["x^{2}-4"], ["(x-2)(x+2)"]],
  [r`\sqrt{x+1}+x=5`, r`\sqrt{x+2}+x=5`, ["+1"], ["+2"]],
  // another number of relation signs
  ["-1<x<3", "x<3", ["-1"], []],
  ["2x=4", "4", ["2x"], []],
  ["x+1", "x+1=5", [], ["5"]],
  [r`x\le 3`, r`\ge 3`, [r`\le`], [r`\ge`]],
];

describe("what changed between two lines", () => {
  it.each(LINES)("%s → %s", (before, after, from, to) => {
    const out = changesBetween(before, after);
    expect([show(before, out.from), show(after, out.to)]).toEqual([from, to]);
  });
  it("doesn't see colours", () => {
    const out = changesBetween(r`2x=\textcolor{red}{4}`, "2x=6");
    expect([out.from, out.to]).toEqual([[{ path: [], from: 3, to: 4 }], [{ path: [], from: 3, to: 4 }]]);
    expect(changesBetween(r`\textcolor{red}{2x}=4`, "2x=4")).toEqual({ from: [], to: [] });
  });
});
