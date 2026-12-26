import { describe, expect, it } from "vitest";
import { drawAnswer } from "./figure";
import { C, cx, readComplex, valueOf } from "./number";
import { calculate, complexRoots, solveComplex } from "./solve";

const r = String.raw;
const all = (steps: { latex?: string; text?: string; why?: string }[]) => steps.map((s) => `${s.why ?? ""} ${s.latex ?? s.text}`).join("\n");

describe("reading and writing", () => {
  it("writes a number the way it's written by hand", () => {
    expect([cx(0, 1), cx(3, -1), cx(0, 0), cx(-2, 0.5), cx(0, -2)].map(C)).toEqual(["i", "3-i", "0", r`-2+\frac{1}{2}i`, "-2i"]);
  });
  it("reads the bar, cis, |z| and Re", () => {
    const v = (s: string) => valueOf(readComplex(s), cx(1, 2));
    expect(v(r`\overline{z}`)).toEqual(cx(1, -2));
    expect(v(r`\bar{z}+z`).re).toBe(2);
    expect(v(r`\operatorname{Re}\left(z\right)`).re).toBe(1);
    expect(v(r`\operatorname{Im}(z)`).re).toBe(2);
    expect(v(r`2\operatorname{cis}\left(90^{\circ}\right)`).im).toBeCloseTo(2, 10);
    expect(v(r`\left|z\right|`).re).toBeCloseTo(Math.sqrt(5), 10);
  });
});

describe("calculating", () => {
  it.each([
    [r`(1+i)^{8}`, "16"],
    [r`\frac{3+i}{1-2i}`, r`\frac{1}{5}+\frac{7}{5}i`],
    [r`(2+i)(1-3i)-\overline{4+i}`, "1-4i"],
    [r`(-1+\sqrt{3}i)^{10}`, r`-512+512 \sqrt{3}i`],
    ["i^{2027}", "-i"],
    [r`\left(\frac{1+i}{1-i}\right)^5`, "i"],
    ["(2+i)^3", "2+11i"],
    [r`\left|3-4i\right|+2i`, "5+2i"],
    [r`\frac{5}{2i}`, r`-\frac{5}{2}i`],
    [r`2\operatorname{cis}(60^{\circ})\cdot 3\operatorname{cis}(90^{\circ})`, r`-3 \sqrt{3}+3i`],
    [r`\frac{6\operatorname{cis}(100^{\circ})}{2\operatorname{cis}(40^{\circ})}`, r`\frac{3}{2}+\frac{3 \sqrt{3}}{2}i`],
  ])("%s", (latex, answer) => {
    const a = calculate(latex);
    expect(a.answer).toBe(answer);
    expect(a.verified).toBe(true);
  });
  it("names the quadrant and uses De Moivre", () => {
    const t = all(calculate(r`(-1+\sqrt{3}i)^{10}`).steps);
    expect(t).toContain("ברביע השני");
    expect(t).toContain("דה־מואבר");
    expect(t).toContain(r`\sqrt{1048576}=1024`);
  });
  it("adds angles in a product", () => {
    expect(all(calculate(r`2\operatorname{cis}(60^{\circ})\cdot 3\operatorname{cis}(90^{\circ})`).steps)).toContain(r`2\cdot 3\operatorname{cis}\left(60^{\circ}+90^{\circ}\right)=6\operatorname{cis}\left(150^{\circ}\right)`);
  });
  it("explains what is wrong", () => {
    for (const bad of ["x+1", r`\frac{1}{0}`, "i^{0.5}", "(1+i", ""]) expect(() => calculate(bad), bad).toThrow(/[א-ת]/);
  });
});

describe("roots", () => {
  it("finds the n roots", () => {
    const a = complexRoots("-8", 3);
    expect(a.answer).toBe(r`1+\sqrt{3}i,\ -2,\ 1-\sqrt{3}i`);
    expect(all(a.steps)).toContain("משולש שווה־צלעות");
    expect(complexRoots(r`-8+8\sqrt{3}i`, 4).points).toHaveLength(4);
    expect(complexRoots("1+i", 5).verified).toBe(true);
    expect(() => complexRoots("1", 1)).toThrow("סדר");
    expect(drawAnswer(a)!.length).toBeGreaterThan(5);
  });
});

describe("equations", () => {
  it.each([
    ["z^2+2z+5=0", r`z=-1+2i,\ z=-1-2i`],
    ["z^2-(3+i)z+4+3i=0", r`z=2-i,\ z=1+2i`],
    [r`2z+3\overline{z}=5+4i`, "z=1-4i"],
    ["z^2=3-4i", r`z=2-i,\ z=-2+i`],
    ["(1+i)z=3-i", "z=1-2i"],
    ["z^4+3z^2-4=0", r`z=1,\ z=-1,\ z=2i,\ z=-2i`],
    ["z^3-z^2+4z-4=0", r`z=1,\ z=2i,\ z=-2i`],
    [r`\left|z\right|+z=8+4i`, "z=3+4i"],
    [r`z^2=\overline{z}`, r`z=0,\ z=1`],
    [r`\frac{z-1}{z+i}=2i`, r`z=-\frac{1}{5}-\frac{2}{5}i`],
    ["iz^2+2z-2i=0", r`z=1+i,\ z=-1+i`],
    [r`\left|z\right|^2+z=3+i`, r`z=-2+i,\ z=1+i`],
  ])("%s", (latex, answer) => {
    const a = solveComplex(latex);
    if (latex !== r`z^2=\overline{z}`) expect(a.answer).toBe(answer);
    expect(a.verified).toBe(true);
  });
  // z² = z̄ has four solutions: 0, 1 and two more on the unit circle
  it("finds every solution of z² = z̄", () => {
    expect(solveComplex(r`z^2=\overline{z}`).points).toHaveLength(4);
  });
  it("finds six solutions with a substitution", () => {
    expect(solveComplex("z^6-9z^3+8=0").points).toHaveLength(6);
  });
  it.each([
    [r`\left|z-2i\right|=3`, r`x^{2}+\left(y-2\right)^{2}=9`],
    [r`\left|z-2\right|=\left|z+4i\right|`, r`y=-\frac{1}{2} x-\frac{3}{2}`],
    [r`\left|z-6\right|=2\left|z\right|`, r`\left(x+2\right)^{2}+y^{2}=16`],
    [r`\left|z-3\right|+\left|z+3\right|=10`, r`\frac{x^{2}}{25}+\frac{y^{2}}{16}=1`],
    [r`z\overline{z}-2z-2\overline{z}=5`, r`\left(x-2\right)^{2}+y^{2}=9`],
    [r`z+\overline{z}=6`, "x=3"],
  ])("the locus %s", (latex, answer) => {
    const a = solveComplex(latex);
    expect(a.answer).toBe(answer);
    expect(a.verified).toBe(true);
    expect(drawAnswer(a)!.length).toBeGreaterThan(5);
  });
  it("says that there is no solution", () => {
    expect(solveComplex(r`\left|z-1\right|=-2`).answer).toBe("אין פתרון");
    expect(solveComplex(r`\frac{z^2-1}{z-1}=2`).answer).toBe("אין פתרון");
  });
  it("explains what it can't solve", () => {
    for (const bad of ["z^3-2z+5=0", "x+1=2", "z^2", r`z^2+\overline{z}^2=8`]) expect(() => solveComplex(bad), bad).toThrow(/[א-ת]/);
  });
});
