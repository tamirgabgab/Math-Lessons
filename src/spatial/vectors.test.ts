import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import type { Skeleton } from "../probability/shapes";
import { Notes, type Solved } from "../steps/common";
import { solveBasis, type BasisInput } from "./basis";
import { solveLinear } from "./common";
import * as C from "./coords";
import { crossLines, crossPlane, normalTo, type CrossInput } from "./crossing";
import { drawScene } from "./scene";
import type { SpaceAnswer } from "./space";
import * as V from "./vectors";

const flat = (s: string) => s.replace(/\\left|\\right|\\ |\\q?quad|\\overrightarrow|\\underline|\s/g, "");
const finite = (list: Skeleton[]) => { expect(list.length).toBeGreaterThan(5); expect(JSON.stringify(list)).not.toMatch(/NaN|[[,:]null/); };
/** The solution as one text, after every formula in it was drawn. */
function solved(a: Solved & { question: string } & Partial<SpaceAnswer> & { drawing?: Skeleton[] }): string {
  expect(a.verified, a.question).toBe(true);
  expect(JSON.stringify([a.question, a.steps, a.answer])).not.toMatch(/NaN|undefined|Infinity|\d\.\d{6}|--|\+-|\$\{/);
  for (const text of [a.question, ...a.steps.flatMap((s) => [s.text ?? "", s.why ?? ""])]) for (const m of mathFragments(parseParagraph(text))) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
  for (const { latex } of a.steps) if (latex) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  finite(a.drawing ?? drawScene(a.scene!));
  return flat([a.answer, ...a.steps.map((s) => s.latex ?? s.text)].join("\n"));
}
const has = (a: Parameters<typeof solved>[0], ...parts: string[]) => { const text = solved(a); for (const x of parts) expect(text).toContain(flat(x)); };
const r = String.raw;

it("a linear system", () => {
  expect(solveLinear([[1, 1, 3], [1, -1, 1]], ["t", "s"], new Notes())).toEqual([2, 1]);
  expect(solveLinear([[1, 1, 3], [2, 2, 1]], ["t", "s"], new Notes())).toBeNull();
  expect(solveLinear([[2, 1, 1, 7], [1, -1, 1, 2], [3, 1, -2, -1]], ["x", "y", "z"], new Notes())!.map((x) => Math.round(x * 1e9) / 1e9)).toEqual([1, 2, 3]);
});

describe("vectors in coordinates", () => {
  it("two vectors", () => {
    has(V.twoVectors("1,2,2", "2,0,1"), r`|{u}|=\sqrt{1^2+2^2+2^2}=\sqrt{9}=3`, r`\alpha\approx 53.4^{\circ}`);
    has(V.twoVectors("1,1,0", "1,-1,5"), "הווקטורים מאונכים");
    has(V.twoVectors("1,-2,3", "-2,4,-6"), "הווקטורים מקבילים", r`\alpha=180^{\circ}`);
    has(V.twoVectors("1,-2,3", "0,0,0"), "וקטור האפס");
  });
  it("a perpendicular vector and a projection", () => {
    has(V.perpendicular("1,2,2", "2,0,1"), "(2,3,-4)", r`S_{\triangle}=\frac{\sqrt{29}}{2}`);
    has(V.perpendicular("1,2,2", "2,4,4"), "מקבילים");
    has(V.projection("1,2,2", "2,0,1"), r`k=\frac{4}{5}`, r`(\frac{8}{5},0,\frac{4}{5})`);
    has(V.projection("1,1,0", "1,-1,5"), r`k=\frac{0}{27}=0`);
    expect(() => V.projection("1,2,2", "0,0,0")).toThrow("וקטור האפס");
  });
  it("a point that divides a segment", () => {
    has(V.division("1,2,3", "5,-2,7", "1:3"), "P=(2,1,4)");
    for (const bad of ["1", "1:0", "a:b", "-1:2"]) expect(() => V.division("1,2,3", "5,-2,7", bad), bad).toThrow(/[א-ת]/);
  });
  it("a pyramid", () => {
    has(V.volume("1,0,0", "0,2,0", "0,0,3", "4,4,4"), r`=\frac{19}{3}`, r`h=\frac{3V}{S}=\frac{38}{7}`);
    has(V.volume("1,0,0", "0,1,0", "0,0,1", "1,1,-1"), "באותו מישור");
  });
});

describe("the two ways to a normal", () => {
  it.each(["equations", "product"] as const)("%s", (way) => {
    has(C.planeOfPoints("1,0,0", "0,2,0", "0,0,3", way), "6x+3y+2z-6=0");
    has(C.planeOfSpan("(1,0,2)+t(1,1,0)+s(0,1,1)", way), "x-y+z-3=0");
    has(C.planeOfSpan(r`\underline{x}=(1,0,2)+t(1,1,0)+s(0,1,1)`, way), "x-y+z-3=0");
    has(C.twoPlanes("x+2y+2z-6=0", "2x-y+z=3", way), "נחתכים בישר", r`(\frac{12}{5},\frac{9}{5},0)`);
    has(C.twoPlanes("x+2y+2z-6=0", "-2x-4y-4z=-12", way), "מתלכדים");
    has(C.twoPlanes("z=3", "x=1", way), r`\alpha=90^{\circ}`);
    has(C.twoLines("(1,0,2)+t(1,1,0)", "(0,1,0)+s(0,1,1)", way), "מצטלבים", r`\frac{4\sqrt{3}}{3}`);
    has(C.lineAndPlane("(1,1,0)+t(0,0,1)", "(0,0,2)+t(1,0,0)+s(0,1,0)", way), "(1,1,2)", "מאונך למישור");
    has(C.pointToPlane("0,0,0", "(1,0,0) (0,1,0) (0,0,1)", way), r`\frac{\sqrt{3}}{3}`);
  });
  it("refuses what isn't a plane", () => {
    expect(() => C.planeOfSpan("(1,0,2)+t(1,1,0)+s(2,2,0)")).toThrow("מקבילים");
    expect(() => C.planeOfSpan("x+y=1")).toThrow("הצגה פרמטרית");
  });
  // many exercises: what isn't expected to agree would come out as not verified
  it("agrees with numbers for many lines and planes", () => {
    const list = ["1,0,2", "3,-1,1", "0,2,-2", "1,1,1", "-2,3,0"];
    const quick = (a: SpaceAnswer) => { expect(a.verified, a.question).toBe(true); expect(JSON.stringify(a)).not.toMatch(/NaN|undefined|--|\+-/); };
    for (const a of list) for (const b of list) for (const c of list) if (a !== b && b !== c) {
      quick(C.twoLines(`(${a})+t(${b})`, `(${c})+s(${a})`, "product"));
      quick(C.pointLine(a, `(${b})+t(${c})`));
      quick(V.projection(a, b));
    }
  });
});

describe("in a solid, by u, v and w", () => {
  const cube: CrossInput = { frame: "box", points: "M=BB'; N=A'D' 1:3", lengths: [4, 4, 4], angles: [90, 90, 90] };
  const pyramid: CrossInput = { frame: "pyramid", points: "M=SB; N=SD 1:2", lengths: [4, 4, 4], angles: [90, 60, 60] };
  const tetra: CrossInput = { frame: "tetra", points: "G=ABC; M=SA 1:2; N=BC; H=SBC", lengths: [6, 6, 6], angles: [60, 60, 60] };
  const free = (x: CrossInput): CrossInput => ({ ...x, lengths: null, angles: [90, 90, 90] });
  const express = (x: CrossInput, first: string, second = "") => solveBasis({ ...x, first, second } as BasisInput);
  it("a vector, its length and an angle", () => {
    has(express(cube, "MN"), r`=-{u}+\frac{1}{4}{v}+\frac{1}{2}{w}`, r`MN=\sqrt{21}`);
    has(express(cube, "AC'"), "{AC'}={AB}+{BC}+{CC'}={u}+{v}+{w}", r`=4\sqrt{3}`);
    has(express(tetra, "AM"), r`\frac{2}{3}{w}`);
    has(express(tetra, "SG"), r`2\sqrt{6}`);
    has(express(pyramid, "AM", "BD"), r`\alpha\approx 114.09^{\circ}`);
    has(express(pyramid, "MN", "AC"), r`MN\perp AC`);
  });
  it("other letters", () => {
    const own: CrossInput = { ...cube, letters: "KLMNPQRS", points: "T=LQ" };
    has(express(own, "KT", "KR"), "{KR}={KL}+{LM}+{MR}", r`KT=2\sqrt{5}`);
    expect(express(own, "KT").question).toContain("KLMNPQRS");
    has(crossPlane(own, "KR", "PLN"), "KX:XR=1:2");
    expect(() => express({ ...cube, letters: "KLKN" }, "KL")).toThrow("פעמיים");
  });
  it("two lines", () => {
    has(crossLines({ ...cube, points: "" }, "AC'", "BD'"), "AP:PC'=1:1");
    has(crossLines(cube, "AM", "DC'"), "מצטלבים");
    has(crossLines(cube, "AB", "D'C'"), r`AB\parallel D'C'`);
    has(crossLines(cube, "AN", "BB'"), "מצטלבים");
    has(crossLines(cube, "AM", "A'B'"), "על ההמשך");
    for (const x of [tetra, free(tetra)]) has(crossLines(x, "SG", "AH"), "SP:PG=3:1", "AP:PH=3:1");
  });
  it("a line and a plane", () => {
    has(crossPlane(free(cube), "AC'", "A'BD"), "AP:PC'=1:2");
    has(crossPlane(pyramid, "SC", "AMN"), "SP:PC=1:3");
    has(crossPlane(cube, "D'C'", "ABC"), "מקביל למישור או מוכל בו");
    has(normalTo(cube, "AC'", "A'BD"), r`AC'\perp A'BD`);
    has(normalTo(tetra, "SG", "ABC"), "מאונך למישור");
    has(normalTo(tetra, "SA", "ABC"), "לא מאונך למישור");
    expect(() => normalTo(free(cube), "AC'", "A'BD")).toThrow("אורכים וזוויות");
  });
  it.each([["MZ", "אין בגוף הזה נקודה"], ["mn", "לא הצלחתי לקרוא"], ["M", "שתי נקודות"], ["", "לא הצלחתי"]])("refuses %s", (text, why) => expect(() => crossLines(cube, text, "AB")).toThrow(why));
  it("refuses a solid that can't be", () => {
    expect(() => crossLines({ ...pyramid, angles: [90, 20, 20] }, "AB", "AC")).toThrow("במישור אחד");
    expect(() => crossLines({ ...cube, points: "M=BC t" }, "AM", "AC")).toThrow("היחס");
    expect(() => crossPlane(cube, "AB", "AMMA")).toThrow("שלוש נקודות");
  });
});
