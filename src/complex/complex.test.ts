import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { solverFor } from "../steps/read";
import type { Answer } from "./calc";
import { near, cx, readComplex, value } from "./number";
import { complexKind, solveAs, type Kind } from "./read";

const r = String.raw;
/** Every line can be drawn, and the numbers fit. */
function text(kind: Kind, latex: string): string {
  const a: Answer = solveAs(kind, latex);
  expect(a.verified, latex).toBe(true);
  for (const s of [...a.steps, { text: a.question }]) {
    const all = `${s.latex ?? ""} ${s.why ?? ""} ${s.text ?? ""}`;
    expect(all).not.toMatch(/NaN|undefined|Infinity|\+-|null/);
    for (const m of [s.latex ?? "", ...mathFragments(parseParagraph(`${s.why ?? ""} ${s.text ?? ""}`))]) if (m) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
  }
  return a.steps.map((s) => `${s.why ?? ""} ${s.text ?? ""} ${s.latex ?? ""}`).join("\n");
}

describe("reading", () => {
  it.each([
    [r`\overline{2+i}`, 2, -1],
    [r`\bar{i}\cdot 3`, 0, -3],
    [r`2\operatorname{cis}\left(90^{\circ}\right)`, 0, 2],
    ["2cis60", 1, Math.sqrt(3)],
    [r`\operatorname{cis}\left(\frac{\pi}{2}\right)`, 0, 1],
    [r`\operatorname{Re}\left(3-2i\right)+\operatorname{Im}\left(3-2i\right)`, 1, 0],
    [r`\left|3-4i\right|i`, 0, 5],
    [r`3\left(\cos 180^{\circ}+i\sin 180^{\circ}\right)`, -3, 0],
  ])("%s", (latex, re, im) => {
    expect(near(value(readComplex(latex)), cx(re, im))).toBe(true);
  });
  it("only z is an unknown", () => {
    expect(() => solveAs("equation", "x^2=i")).toThrow(/הנעלם כאן הוא z/);
    expect(() => solveAs("calc", "z+1")).toThrow(/אין נעלם/);
    expect(() => solveAs("calc", r`\frac{1}{i^2+1}`)).toThrow(/חלוקה באפס/);
  });
});

describe("calculation and the polar form", () => {
  it.each<[string, string]>([
    [r`\frac{3+2i}{1-i}`, r`=\frac{1+5i}{2}=\frac{1}{2}+\frac{5}{2}i`],
    [r`-1+\sqrt{3}i`, r`z=2\operatorname{cis}\left(120^{\circ}\right)`],
    [r`(1+i)^8`, r`\left(\sqrt{2}\right)^{8}\operatorname{cis}\left(8\cdot 45^{\circ}\right)`],
    [r`(1-i)^{-4}`, r`z=-\frac{1}{4}`],
    [r`i^{17}`, r`i^{4\cdot 4+1}`],
    [r`(2+i)^3`, r`=2+11i`],
    [r`2\operatorname{cis}(40^{\circ})\cdot 3\operatorname{cis}(110^{\circ})`, r`2\operatorname{cis}\left(40^{\circ}\right)\cdot 3\operatorname{cis}\left(110^{\circ}\right)=6\operatorname{cis}\left(40^{\circ}+110^{\circ}\right)`],
    [r`3\operatorname{cis}(240^{\circ})`, r`-\frac{3}{2}-\frac{3 \sqrt{3}}{2}i`],
    [r`-3-4i`, "רביע השלישי"],
    ["i^{2027}", "=-i"],
    [r`(2+i)(1-3i)-\overline{4+i}`, "1-4i"],
    [r`(-1+\sqrt{3}i)^{10}`, r`-512+512\sqrt{3}\,i`],
    [r`\left(\frac{1+i}{1-i}\right)^5`, "i"],
    [r`\frac{6\operatorname{cis}(100^{\circ})}{2\operatorname{cis}(40^{\circ})}`, r`\frac{3}{2}+\frac{3 \sqrt{3}}{2}i`],
  ])("%s", (latex, part) => expect(text("calc", latex)).toContain(part));
});

describe("equations", () => {
  it.each<[string, string]>([
    ["(1+i)z=4-2i", "z=1-3i"],
    ["z^2-4z+13=0", "z_{1}=2+3i,\\quad z_{2}=2-3i"],
    ["z^2=3+4i", r`z=\pm\left(2+i\right)`],
    ["z^2-(3+i)z+2+2i=0", "z_{1}=2,\\quad z_{2}=1+i"],
    ["z^3=8i", r`z_{2}=2\operatorname{cis}\left(270^{\circ}\right)=-2i`],
    ["z^4=-16", "מצולע משוכלל בעל 4 צלעות"],
    ["z^4+3z^2-4=0", "z_{1}=1,\\quad z_{2}=-1,\\quad z_{3}=2i,\\quad z_{4}=-2i"],
    ["z^3-3z^2+4z-2=0", r`z_{2,3}=`],
    [r`\frac{z-i}{z+1}=2i`, r`z=-\frac{6}{5}+\frac{3}{5}i`],
    [r`z+2\overline{z}=6-i`, "z=2+i"],
    [r`\left|z\right|+z=8+4i`, "z=3+4i"],
    // y(2x + 1) = 0 has two cases
    [r`z^2=\overline{z}`, r`z_{1}=-\frac{1}{2}-\frac{\sqrt{3}}{2}i,\quad z_{2}=-\frac{1}{2}+\frac{\sqrt{3}}{2}i,\quad z_{3}=0,\quad z_{4}=1`],
    [r`z\overline{z}=-1+i`, "אין פתרון"],
    ["z^2+2z+5=0", r`z_{1}=-1+2i,\quad z_{2}=-1-2i`],
    [r`2z+3\overline{z}=5+4i`, "z=1-4i"],
    ["z^3-z^2+4z-4=0", "2i"],
    ["iz^2+2z-2i=0", "1+i"],
    [r`\left|z\right|^2+z=3+i`, "-2+i"],
    ["z^6-9z^3+8=0", "z_{6}="],
    ["z^3=-8", r`1+\sqrt{3}\,i`],
  ])("%s", (latex, part) => expect(text("equation", latex)).toContain(part));
  it("says when it's a locus", () => {
    expect(() => solveAs("equation", r`z+\overline{z}=4`)).toThrow(/מקום גאומטרי/);
    expect(() => solveAs("equation", r`\left|z\right|=2`)).toThrow(/מקום גאומטרי/);
  });
});

describe("the locus of z", () => {
  it.each<[string, string]>([
    [r`\left|z-2+3i\right|=4`, "מעגל שמרכזו $\\left(2,-3\\right)$"],
    [r`\left|z-1\right|=\left|z+3i\right|`, r`ישר: $y=-\frac{1}{3} x-\frac{4}{3}$`],
    [r`\left|z-4\right|=2\left|z-1\right|`, "מעגל: $x^{2}+y^{2}=4$"],
    [r`\left|z-3\right|+\left|z+3\right|=10`, r`\frac{x^{2}}{25}+\frac{y^{2}}{16}=1`],
    [r`\left|z-1\right|+\left|z+1\right|=2`, "הקטע"],
    [r`\left|z+5\right|-\left|z-5\right|=6`, r`\frac{x^{2}}{9}-\frac{y^{2}}{16}=1$, רק הענף שקרוב ל-$B$: $x\ge 3$`],
    [r`\left|z-5\right|=\left|z+5\right|+6`, r`$x\le -3$`],
    [r`\left|\left|z-2i\right|-\left|z+2i\right|\right|=2`, r`היפרבולה. המוקדים על ישר אנכי, ולכן היא נפתחת למעלה ולמטה: $y^{2}-\frac{x^{2}}{3}=1$`],
    [r`\left|z+1\right|-\left|z-1\right|=2`, "**קרן**"],
    [r`\left|\left|z+1\right|-\left|z-1\right|\right|=2`, "שתי קרניים"],
    [r`\left|z+1\right|-\left|z-1\right|=3`, "אי-שוויון המשולש"],
    [r`\left|z-1\right|+\left|z+1\right|=1`, "אין מספרים כאלה"],
    [r`\operatorname{Re}\left(z^2\right)=4`, r`היפרבולה: $\frac{x^{2}}{4}-\frac{y^{2}}{4}=1$`],
    [r`\operatorname{Im}\left(z^2\right)=6`, r`היפרבולה: $y=\frac{3}{x}$`],
    [r`\operatorname{Re}\left(z^2\right)=0`, "שני ישרים: $y=x$ ו-$y=-x$"],
    [r`z\overline{z}=9`, "מעגל: $x^{2}+y^{2}=9$"],
    [r`z+\overline{z}=6`, "ישר: $x=3$"],
    [r`\left|z-2\right|=\operatorname{Re}\left(z\right)+2`, "פרבולה: $y^{2}=8 x$"],
    [r`\left|\frac{z-1}{z+i}\right|=2`, r`\left(x+\frac{1}{3}\right)^{2}+\left(y+\frac{4}{3}\right)^{2}=\frac{8}{9}`],
    [r`\operatorname{Re}\left(\frac{z-1}{z+i}\right)=0`, "**חוץ מ**הנקודה $\\left(0,-1\\right)$"],
    [r`\left|\overline{z}-i\right|=2`, "מעגל שמרכזו $\\left(0,-1\\right)$"],
  ])("%s", (latex, part) => expect(text("locus", latex)).toContain(part));
});

it("an equation on the board opens the right tool", () => {
  expect(complexKind("z^2=3+4i")).toBe("equation");
  expect(complexKind(r`\left|z-1\right|=2`)).toBe("locus");
  expect(complexKind(r`\frac{1+i}{2-i}`)).toBe("calc");
  for (const other of ["x^2=4", "z=x^2+y^2", "x+y+z=1", r`\sum_{i=1}^{n}i`]) expect(complexKind(other), other).toBeNull();
  expect(solverFor("z^2=3+4i")).toBe("complex");
  expect(solverFor(r`\sin x=1`)).toBe("trig");
});
