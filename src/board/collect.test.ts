import { describe, expect, it } from "vitest";
import { readParts, rowAt, write } from "../math/parts";
import { termAt, texOfText } from "./collect";

const r = String.raw;
/** What a click on each part of a line gives. */
function terms(latex: string): string[] {
  const root = readParts(latex);
  return root.map((_, i) => { const t = termAt(latex, [i])!; return write(rowAt(root, t.path).slice(t.from, t.to)).trim(); });
}

describe("a click on another line", () => {
  it("gives the whole term, a side or the line", () => {
    expect(terms("3x+5=y")).toEqual(["3x", "3x", "3x+5", "5", "3x+5=y", "y"]);
  });
  it("gives a whole fraction or a root from inside it", () => {
    for (const latex of [r`\frac{a+b}{2}+1`, r`x=\frac{a+b}{2}`]) {
      const at = readParts(latex).findIndex((p) => p.pieces[0].startsWith(r`\frac`));
      expect(termAt(latex, [at, 0, 0])).toEqual({ path: [], from: at, to: at + 1 });
    }
  });
  it("gives a term of one line in a system", () => {
    const latex = r`\begin{cases}2x+y=7\\x-y=1\end{cases}`;
    const root = readParts(latex);
    const t = termAt(latex, [0, 0, 0])!;
    expect(write(rowAt(root, t.path).slice(t.from, t.to)).trim()).toBe("2x");
  });
});

it.each([["5", "5"], ["40°", r`40^{\circ}`], ["α", r`\alpha`], ["T₁", "T_{1}"], ["3√2", r`3\sqrt{2}`], ["√(x+1)", r`\sqrt{x+1}`], ["x²", "x^{2}"], ["x+2", "x+2"], ["20%", r`20\%`], ["5sin30°", r`5\sin 30^{\circ}`], ["cosα", r`\cos \alpha`], ["גובה", null], [" ", null]])("the text %s of a drawing", (text, latex) => expect(texOfText(text)).toBe(latex));
