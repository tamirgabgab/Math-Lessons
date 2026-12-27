import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { readParts, rowAt, write, type Range } from "../math/parts";
import { hasParts, partBetween, partsAt, replaceWith, work, type PartOp } from "./work";

const r = String.raw;
const plain = (s: string) => s.replace(/\\left|\\right|\\ /g, "").replace(/ (?![a-zA-Z])|(?<!\\[a-zA-Z]+) /g, "");
const at = (latex: string, { path, from, to }: Range) => plain(write(rowAt(readParts(latex), path).slice(from, to)));

/** Every part that a click anywhere in the equation can choose. */
function all(latex: string): Range[] {
  const root = readParts(latex);
  const out: Range[] = [];
  const walk = (row: ReturnType<typeof readParts>, path: number[]) => row.forEach((p, i) => {
    out.push(...partsAt(root, [...path, i]));
    p.kids.forEach((kid, k) => walk(kid, [...path, i, k]));
  });
  walk(root, []);
  return out;
}
function find(latex: string, part: string): Range {
  const range = all(latex).find((x) => at(latex, x) === part);
  if (!range) throw new Error(`${part} isn't a part of ${latex}: ${[...new Set(all(latex).map((x) => at(latex, x)))].join(" | ")}`);
  return range;
}

/** The equation, the part, the button, and the line under it. null: the button is off. */
const LINES: [string, string, PartOp, string | null][] = [
  [r`\frac{x^2+6x+9}{x+3}=5`, "x^{2}+6x+9", "factor", r`\frac{(x+3)^{2}}{x+3}=5`],
  [r`\frac{x^2+6x+9}{x+3}=5`, r`\frac{x^{2}+6x+9}{x+3}`, "simplify", r`x+3=5,x\ne-3`],
  ["2(x+3)-3(x-1)=7", "2(x+3)", "simplify", "2x+6-3(x-1)=7"],
  ["2(x+3)-3(x-1)=7", "-3(x-1)", "simplify", "2(x+3)-3x+3=7"],
  ["2(x+3)-3(x-1)=7", "3(x-1)", "simplify", "2(x+3)-(3x-3)=7"],
  ["2(x+3)-3(x-1)=7", "2(x+3)-3(x-1)", "simplify", "9-x=7"],
  ["2(x+3)-3(x-1)=7", "(x+3)", "simplify", null],
  ["5-(x+1)^2=0", "(x+1)^{2}", "simplify", "5-(x^{2}+2x+1)=0"],
  ["5-(x+1)^2=0", "5-(x+1)^{2}", "factor", null],
  ["x^2+6x+5=0", "x^{2}+6x+5", "factor", "(x+5)(x+1)=0"],
  ["x^2+6x+5=0", "x^{2}+6x+5", "square", "(x+3)^{2}-4=0"],
  ["x^2+6x+5=0", "x^{2}+6x+5", "simplify", null],
  ["x^2+6x+5=0", "x^{2}+6x+5", "common", null],
  ["2x^2+4x-1=0", "2x^{2}+4x-1", "square", "2(x+1)^{2}-3=0"],
  ["y=4x-x^2+1", "4x-x^{2}+1", "square", "y=-(x-2)^{2}+5"],
  ["2x^2-8=0", "2x^{2}-8", "factor", "2(x+2)(x-2)=0"],
  ["2x^2-8=0", "2x^{2}-8", "square", null],
  ["a^2-b^2=c", "a^{2}-b^{2}", "factor", "(a+b)(a-b)=c"],
  [r`\frac{1}{x}+\frac{1}{x+1}=2`, r`\frac{1}{x}+\frac{1}{x+1}`, "common", r`\frac{2x+1}{x(x+1)}=2`],
  [r`\frac{1}{x}+\frac{1}{x+1}=2`, r`\frac{1}{x}+\frac{1}{x+1}`, "simplify", null],
  [r`\frac{\frac{1}{x}+1}{x+1}=2`, r`\frac{1}{x}+1`, "common", r`\frac{\frac{x+1}{x}}{x+1}=2`],
  [r`\frac{x^2-1}{x^2-2x+1}`, r`\frac{x^{2}-1}{x^{2}-2x+1}`, "factor", r`=\frac{(x+1)(x-1)}{(x-1)^{2}}`],
  [r`\int (x+1)^2 dx=3`, "(x+1)^{2}", "simplify", r`\int(x^{2}+2x+1)dx=3`],
  [r`\lim_{x\to 1}\frac{x^2-1}{x-1}`, r`\frac{x^{2}-1}{x-1}`, "simplify", r`=\lim_{x\to1}(x+1)`],
  [r`\sin(2x+x)=1`, "(2x+x)", "simplify", r`\sin(3x)=1`],
  [r`\sin^2x+2\sin x=3`, r`\sin^{2}x+2\sin x`, "factor", r`\sin x\cdot(\sin x+2)=3`],
  ["2^{x+1+2}=8", "x+1+2", "simplify", "2^{x+3}=8"],
  [r`2\cdot 3x+4=x`, r`2\cdot3x`, "simplify", "6x+4=x"],
  ["(x+1)^2-4", "(x+1)^{2}", "simplify", "=x^{2}+2x+1-4"],
  ["f(x)=(x+1)^2", "(x+1)^{2}", "simplify", "f(x)=x^{2}+2x+1"],
  [r`x^{2}\left(x-1\right)<0`, "x^{2}(x-1)", "simplify", "x^{3}-x^{2}<0"],
];

describe("a button on a part", () => {
  it.each(LINES)("%s: %s, %s", (latex, part, op, want) => {
    const out = work(latex, find(latex, part), op);
    expect(out && plain(out.latex)).toBe(want);
    if (out) expect(() => latexToSvg(out.latex, { fontSize: 22, color: "#000" })).not.toThrow();
  });
  it("says where the new part is", () => {
    const lines: [string, string, PartOp, string][] = [["2(x+3)-3(x-1)=7", "-3(x-1)", "simplify", "-3x+3"], [r`\frac{x^2-1}{x-2}`, "x^{2}-1", "factor", "(x+1)(x-1)"], ["(x+1)^2-4", "(x+1)^{2}", "simplify", "x^{2}+2x+1"]];
    for (const [latex, part, op, want] of lines) {
      const out = work(latex, find(latex, part), op)!;
      expect(at(out.latex, out.range)).toBe(want);
    }
  });
});

describe("what a click and a drag choose", () => {
  it("goes from the smallest expression to the whole side, and leaves out letters that are alone", () => {
    const steps = (latex: string, path: number[]) => partsAt(readParts(latex), path).map((x) => at(latex, x));
    expect(steps("3x+2x-5=0", [1])).toEqual(["3x", "3x+2x-5"]);
    expect(steps("3x+2x-5=0", [6])).toEqual(["5", "3x+2x-5"]);
    expect(steps("2(x+3)=4", [1, 0, 0])).toEqual(["(x+3)", "2(x+3)"]);
    expect(steps("x=5", [1])).toEqual([]);
    expect(steps(r`\int x^2dx=3`, [1])).toEqual(["x^{2}"]);
  });
  it("a drag over a sign takes whole terms", () => {
    const drag = (latex: string, a: number[], b: number[]) => { const x = partBetween(readParts(latex), a, b); return x && at(latex, x); };
    expect(drag("3x+2x-5=0", [1], [3])).toBe("3x+2x");
    expect(drag("5-3x+2x=0", [6], [3])).toBe("-3x+2x");
    expect(drag("2(x+1)(x-1)=0", [1, 0, 0], [2, 0, 0])).toBe("(x+1)(x-1)");
    expect(drag("3x=5", [0], [3])).toBeNull();
  });
  it("knows when there is nothing to work on", () => {
    expect(["x=5", "=", r`\begin{pmatrix}1&2\end{pmatrix}`, r`\text{abc}`].map(hasParts)).toEqual([false, false, false, false]);
    expect(["2x=4", r`\frac{1}{x}`, r`\textcolor{red}{x+1}=3`].map(hasParts)).toEqual([true, true, true]);
  });
});

describe("a typed expression", () => {
  const type = (latex: string, part: string, typed: string) => plain(replaceWith(latex, find(latex, part), typed).latex);
  it("goes in with the brackets that it needs", () => {
    expect(type("x^2+6x+5=0", "+6x", "x+5x")).toBe("x^{2}+x+5x+5=0");
    expect(type("7-2x=1", "2x", "x+x")).toBe("7-(x+x)=1");
    expect(type("7-2x=1", "-2x", "-x-x")).toBe("7-x-x=1");
    expect(type("x^2=4x", "4x", "2*2x")).toBe(r`x^{2}=2\cdot2x`);
    expect(type("x+9=2", "9", "3^2")).toBe("x+3^{2}=2");
    expect(type("8^{x}=2x", "8^{x}", "2^(3x)")).toBe("2^{3x}=2x");
  });
  it("is blocked when it isn't equal, or can't be read", () => {
    expect(() => type("7-2x=1", "-2x", "2x")).toThrow("לא שווה");
    expect(() => type("7-2x=1", "-2x", "+")).toThrow("כותבים ביטוי");
    expect(() => type("7-2x=1", "-2x", "x=2")).toThrow();
  });
});

describe("what the review found", () => {
  const lines: [string, string, PartOp, string | null][] = [
    // f(…) isn't f times (…)
    [r`\frac{f(x+h)-f(x)}{h}`, "f(x+h)-f(x)", "simplify", null],
    ["f(2x+x)=3", "(2x+x)", "simplify", "f(3x)=3"],
    ["f(x+1)+f(1+x)=3", "f(x+1)+f(1+x)", "simplify", "2f(x+1)=3"],
    ["P(A)+P(B)=1", "P(A)+P(B)", "factor", null],
    // under ∫
    [r`\int -2(x+1)dx=2`, "-2(x+1)", "simplify", r`\int(-2x-2)dx=2`],
    [r`\int 3(1+1)^2dx=1`, "(1+1)", "simplify", r`\int3(2)^{2}dx=1`],
    // degrees stay degrees
    [r`x+x+90^{\circ}=180^{\circ}`, r`x+x+90^{\circ}`, "simplify", r`2x+90^{\circ}=180^{\circ}`],
    // conditions
    [r`x+3+\frac{x-3}{x-3}=4,\ x\ne 3`, r`+\frac{x-3}{x-3}`, "simplify", r`x+3+1=4,x\ne3`],
    [r`\frac{x^2-9}{x-3}+\int_0^1 tdt=4`, r`\frac{x^{2}-9}{x-3}`, "simplify", r`x+3+\int_{0}^{1}tdt=4,x\ne3`],
    [r`(\sqrt{x})^2<3`, r`(\sqrt{x})^{2}`, "simplify", r`x<3,x\ge0`],
    [r`x^{-1}\cdot x=1`, r`x^{-1}\cdot x`, "simplify", r`1=1,x\ne0`],
    [r`e^{\ln x}=3`, r`e^{\ln x}`, "simplify", r`x=3,x>0`],
  ];
  for (const [latex, part, op, line] of lines) it(`${op}: ${part} in ${latex}`, () => expect(work(latex, find(latex, part), op)?.latex.replace(/\\left|\\right|\\ | /g, "") ?? null).toBe(line && line.replace(/ /g, "")));
  it("a part doesn't start in the middle of a function", () => {
    for (const latex of [r`\int \sin x(x+1+2)dx`, r`\int \ln x(x+1)dx=5`, "f(x+1)^2=4"]) expect(all(latex).map((x) => at(latex, x)).filter((x) => /^x\(|^\(x\+1\)\^/.test(x))).toEqual([]);
  });
  it("a typed function is read too", () => {
    expect(plain(replaceWith("f(x+h)+f(x+h)=1", find("f(x+h)+f(x+h)=1", "f(x+h)+f(x+h)"), "2f(h+x)").latex)).toBe("2f(x+h)=1");
    expect(plain(replaceWith(r`x+90^{\circ}+x=1`, find(r`x+90^{\circ}+x=1`, r`x+90^{\circ}+x`), "2x+90°").latex)).toBe(r`2x+90^{\circ}=1`);
  });
});
