import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { identitiesFor } from "./identities";
import { all, find, plain } from "./parts.fixture";

const r = String.raw;
/** The equation, the part, and the lines that are offered under it. */
const LINES: [string, string, string[]][] = [
  // trigonometry
  [r`\sin2x=1`, r`\sin2x`, [r`2\sin x\cos x=1`]],
  [r`\sin x\cos x=1`, r`\sin x\cos x`, [r`\frac{1}{2}\sin(2x)=1`]],
  [r`3\cos4x=1`, r`3\cos4x`, [r`3(\cos^{2}(2x)-\sin^{2}(2x))=1`, r`3(2\cos^{2}(2x)-1)=1`, r`3(1-2\sin^{2}(2x))=1`]],
  [r`4-4\sin^2x=1`, r`4-4\sin^{2}x`, [r`4\cos^{2}x=1`, r`(2-2\sin x)(2+2\sin x)=1`]],
  [r`4-4\sin^2x=1`, r`\sin^{2}x`, [r`4-4(1-\cos^{2}x)=1`, r`4-4\frac{1-\cos(2x)}{2}=1`]],
  [r`2\sin^2x-1=0`, r`2\sin^{2}x-1`, [r`-\cos(2x)=0`]],
  [r`1+\cos x=2`, r`1+\cos x`, [r`2\cos^{2}(\frac{x}{2})=2`]],
  [r`\sin(\pi-x)=0`, r`\sin(\pi-x)`, [r`\sin x=0`]],
  [r`\sin(90^\circ-x)=0`, r`\sin(90^{\circ}-x)`, [r`\cos x=0`]],
  [r`\sin(-2x)=0`, r`\sin(-2x)`, [r`-\sin(2x)=0`]],
  [r`\cos(x+30^\circ)=0`, r`\cos(x+30^{\circ})`, [r`\cos x\cos(30^{\circ})-\sin x\sin(30^{\circ})=0`]],
  [r`\sin5x+\sin3x=0`, r`\sin5x+\sin3x`, [r`2\sin(4x)\cos x=0`]],
  [r`\frac{\sin x}{\cos x}=2`, r`\frac{\sin x}{\cos x}`, [r`\tan x=2`]],
  [r`\int\sin^2x\,dx`, r`\sin^{2}x`, [r`=\int(1-\cos^{2}x)\,dx`, r`=\int\frac{1-\cos(2x)}{2}\,dx`]],
  // algebra
  ["4x^2-9=0", "4x^{2}-9", ["(2x-3)(2x+3)=0"]],
  ["e^{2x}-1=0", "e^{2x}-1", ["(e^{x}-1)(e^{x}+1)=0"]],
  ["(2x-3)(2x+3)=0", "(2x-3)(2x+3)", ["4x^{2}-9=0"]],
  ["(x+3)^2=0", "(x+3)^{2}", ["x^{2}+6x+9=0"]],
  ["x^2-6x+9=0", "x^{2}-6x+9", ["(x-3)^{2}=0"]],
  ["x^3-8=0", "x^{3}-8", ["(x-2)(x^{2}+2x+4)=0"]],
  [r`\sqrt{x^2}=3`, r`\sqrt{x^{2}}`, ["|x|=3"]],
  [r`\lim_{x\to0}\frac{\sqrt{x+1}-1}{x}`, r`\frac{\sqrt{x+1}-1}{x}`, [r`=\lim_{x\to0}\frac{x}{x(\sqrt{x+1}+1)}`]],
  [r`\text{או }\sqrt8=x`, r`\sqrt{8}`, [r`\text{או}2\sqrt{2}=x`]],
  // powers, roots and logarithms
  ["2^{x+3}=5", "2^{x+3}", [r`2^{x}\cdot8=5`]],
  ["9^x=5", "9^{x}", ["3^{2x}=5"]],
  [r`2^x\cdot3^x=5`, r`2^{x}\cdot3^{x}`, ["6^{x}=5"]],
  ["x^{-2}=5", "x^{-2}", [r`\frac{1}{x^{2}}=5`]],
  [r`\sqrt2\sqrt8=x`, r`\sqrt{8}`, [r`\sqrt{2}\cdot2\sqrt{2}=x`]],
  [r`\ln x+\ln(x+1)=3`, r`\ln x+\ln(x+1)`, [r`\ln(x^{2}+x)=3,x>0,x+1>0`]],
  [r`e^{\ln x}=3`, r`e^{\ln x}`, ["x=3,x>0"]],
];

describe("identities for a part of an equation", () => {
  it.each(LINES)("%s: %s", (latex, part, lines) => {
    expect(identitiesFor(latex, find(latex, part)).map((x) => plain(x.line.latex))).toEqual(lines);
  });

  it("says when the new form holds on fewer places", () => {
    const [one] = identitiesFor(r`\ln(x^2)=3`, find(r`\ln(x^2)=3`, r`\ln(x^{2})`));
    expect(plain(one.line.latex)).toBe(r`2\ln x=3`);
    expect(one.line.notes.join()).toContain("$x> 0$");
  });

  it("says which solutions the new form loses", () => {
    const notes = (latex: string, part: string) => Object.fromEntries(identitiesFor(latex, find(latex, part)).map((x) => [plain(x.line.latex), x.line.notes.join()]));
    expect(notes(r`\tan2x=0`, r`\tan2x`)).toEqual({ [r`\frac{\sin(2x)}{\cos(2x)}=0`]: "", [r`\frac{2\tan x}{1-\tan^{2}x}=0,\cos(2x)\ne0`]: expect.stringContaining(r`\cos x`) });
    expect(Object.values(notes(r`\tan(90^\circ-x)=0`, r`\tan(90^{\circ}-x)`)).join()).toContain(r`\cos x`);
    expect(Object.values(notes(r`\frac{1}{\sqrt x+1}=2`, r`\frac{1}{\sqrt{x}+1}`)).join()).toContain(r`x\ne 1`);
    expect(Object.values(notes(r`\log_2(x^2)=4`, r`\log_{2}(x^{2})`)).join()).toContain("$x> 0$");
    // what was there before isn't new
    expect(notes(r`\frac{\sin x}{\cos x}=2`, r`\frac{\sin x}{\cos x}`)).toEqual({ [r`\tan x=2`]: "" });
    // the two logarithms needed more than the one
    const [one] = identitiesFor(r`\log_2x+\log_2(x-6)=4`, find(r`\log_2x+\log_2(x-6)=4`, r`\log_{2}x+\log_{2}(x-6)`));
    expect(plain(one.line.latex)).toContain("x-6>0");
  });

  it("offers nothing where nothing fits, and hides from 4 units what isn't in their program", () => {
    expect(identitiesFor("x+1=3", find("x+1=3", "x+1"))).toEqual([]);
    const latex = r`\sin2x=1`;
    expect(identitiesFor(latex, find(latex, r`\sin2x`), true)).toEqual([]);
    expect(identitiesFor("4x^2-9=0", find("4x^2-9=0", "4x^{2}-9"), true)).toHaveLength(1);
  });

  it("can draw everything that it offers", () => {
    for (const [latex] of LINES) for (const range of all(latex)) for (const x of identitiesFor(latex, range)) for (const s of [x.formula, x.result, x.line.latex]) expect(latexToSvg(s, { fontSize: 14, color: "#000" }).svg).not.toContain("merror");
  });
});
