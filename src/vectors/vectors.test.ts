import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { cross, planeTex, planeThrough, pointPlane, readPlane, readVector, solveLinear, type Answer, type V3 } from "./common";
import * as C from "./coords";
import * as S from "./solid";
import { Notes } from "../steps/common";

const flat = (s: string) => s.replace(/\\left|\\right|\\ |\\q?quad|\\overrightarrow|\\underline|\s/g, "");
/** The solution as one text, after every formula in it was drawn. */
function solved(a: Answer): string {
  expect(a.verified, a.question).toBe(true);
  expect(JSON.stringify([a.question, a.steps])).not.toMatch(/NaN|undefined|Infinity|\d\.\d{6}|--|\+-|\$\{/);
  for (const text of [a.question, ...a.steps.flatMap((s) => [s.text ?? "", s.why ?? ""])]) for (const m of mathFragments(parseParagraph(text))) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
  for (const { latex } of a.steps) if (latex) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  if (a.drawing) expect(JSON.stringify(a.drawing)).not.toMatch(/NaN|[[,]null/);
  return flat(a.steps.map((s) => s.latex ?? s.text).join("\n"));
}
const has = (a: Answer, ...parts: string[]) => { const text = solved(a); for (const x of parts) expect(text).toContain(flat(x)); };
const plane = (s: string) => readPlane(s, "המישור");
const r = String.raw;

describe("reading", () => {
  it("vectors and planes", () => {
    expect(readVector("(1, -2, 1/2)", "u")).toEqual([1, -2, 0.5]);
    expect(readVector("A(1, 0, 3)", "A")).toEqual([1, 0, 3]);
    expect(() => readVector("1, 2", "u")).toThrow("שלושה מספרים");
    expect(plane("x+2y+2z-6=0")).toEqual({ n: [1, 2, 2], d: -6 });
    expect(plane("2x = z + 3")).toEqual({ n: [2, 0, -1], d: -3 });
    for (const bad of ["x+y", "x^2+y=1", "3=3", "x+y=", "xy=2"]) expect(() => plane(bad), bad).toThrow("משוואה של מישור");
  });
  it("a plane through three points", () => {
    expect(cross([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    const p = planeThrough([1, 0, 0], [0, 1, 0], [0, 0, 1]);
    expect(planeTex(p)).toBe("x+y+z-1=0");
    expect(pointPlane([0, 0, 0], p)).toBeCloseTo(1 / Math.sqrt(3));
    expect(() => planeThrough([0, 0, 0], [1, 1, 1], [2, 2, 2])).toThrow("ישר אחד");
  });
  it("a linear system", () => {
    expect(solveLinear([[1, 1, 3], [1, -1, 1]], ["t", "s"], new Notes())).toEqual([2, 1]);
    expect(solveLinear([[1, 1, 3], [2, 2, 1]], ["t", "s"], new Notes())).toBeNull();
    expect(solveLinear([[2, 1, 1, 7], [1, -1, 1, 2], [3, 1, -2, -1]], ["x", "y", "z"], new Notes())!.map((x) => Math.round(x * 1e9) / 1e9)).toEqual([1, 2, 3]);
  });
});

describe("coordinates", () => {
  it("two vectors", () => {
    has(C.twoVectors([1, 2, 2], [2, 0, 1]), r`|u|=\sqrt{1^2+2^2+2^2}=\sqrt{9}=3`.replace("u", "{u}"), r`\alpha\approx 53.4^{\circ}`);
    has(C.twoVectors([1, 1, 0], [1, -1, 5]), "הווקטורים מאונכים");
    has(C.twoVectors([1, -2, 3], [-2, 4, -6]), "הווקטורים מקבילים", r`\alpha=180^{\circ}`);
    has(C.perpendicular([1, 2, 2], [2, 0, 1]), "(2,3,-4)", r`S_{\triangle}=\frac{\sqrt{29}}{2}`);
    has(C.perpendicular([1, 2, 2], [2, 4, 4]), "מקבילים");
    has(C.projection([1, 2, 2], [2, 0, 1]), r`k=\frac{4}{5}`, r`(\frac{8}{5},0,\frac{4}{5})`);
    has(C.division([1, 2, 3], [5, -2, 7], 1, 3), "=(2,1,4)");
  });
  it("planes", () => {
    has(C.plane3([1, 0, 0], [0, 2, 0], [0, 0, 3]), "6x+3y+2z-6=0");
    has(C.planeOf([1, 0, 2], [1, 1, 0], [0, 1, 1]), "x-y+z-3=0");
    has(C.twoPlanes(plane("x+2y+2z-6=0"), plane("2x-y+z=3")), "נחתכים בישר", r`(\frac{12}{5},\frac{9}{5},0)+t(4,3,-5)`);
    has(C.twoPlanes(plane("x+2y+2z-6=0"), plane("2x+4y+4z=3")), "המישורים מקבילים", r`\frac{3}{2}`);
    has(C.twoPlanes(plane("x+2y+2z-6=0"), plane("-2x-4y-4z=-12")), "מתלכדים");
    has(C.twoPlanes(plane("z=3"), plane("x=1")), r`\alpha=90^{\circ}`);
    has(C.pyramid([1, 0, 0], [0, 2, 0], [0, 0, 3], [4, 4, 4]), r`=\frac{19}{3}`, r`h=\frac{3V}{S}=\frac{38}{7}`);
    has(C.pyramid([1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, -1]), "באותו מישור");
  });
  it("a line and a plane", () => {
    const z2 = plane("z=2");
    has(C.linePlane([1, 1, 0], [0, 0, 1], z2), "P=(1,1,2)", "מאונך למישור");
    has(C.linePlane([1, 1, 0], [1, 0, 0], z2), "מקביל למישור", "=2");
    has(C.linePlane([1, 1, 2], [1, 0, 0], z2), "מוכל במישור");
    has(C.linePlane([1, 0, 2], [1, 1, 0], plane("x+2y+2z-6=0")), r`t=\frac{1}{3}`, r`\alpha=45^{\circ}`);
  });
  it("two lines", () => {
    has(C.twoLines([0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0]), "מצטלבים", r`=1`);
    has(C.twoLines([0, 0, 0], [1, 0, 0], [2, 3, 0], [0, 1, 0]), "נחתכים", "P=(2,0,0)");
    has(C.twoLines([0, 0, 0], [1, 0, 0], [0, 1, 0], [2, 0, 0]), "מקבילים", "=1");
    has(C.twoLines([0, 0, 0], [1, 0, 0], [5, 0, 0], [2, 0, 0]), "מתלכדים");
    has(C.twoLines([1, 0, 2], [1, 1, 0], [0, 1, 0], [0, 1, 1]), "מצטלבים", r`\frac{4\sqrt{3}}{3}`);
    expect(() => C.twoLines([0, 0, 0], [0, 0, 0], [0, 1, 0], [2, 0, 0])).toThrow("וקטור האפס");
  });
  it("distances", () => {
    has(C.distancePlane([3, 4, 5], plane("x+2y+2z-6=0")), r`\frac{15}{3}=5`, r`P'=(\frac{4}{3},\frac{2}{3},\frac{5}{3})`);
    has(C.distancePlane([0, 0, 3], plane("x+2y+2z-6=0")), "נמצאת במישור");
    has(C.distanceLine([3, 4, 5], [1, 0, 2], [1, 1, 0]), "Q=(4,3,2)", r`\sqrt{11}`);
    has(C.distanceLine([2, 1, 2], [1, 0, 2], [1, 1, 0]), "הנקודה על הישר");
  });
  // many exercises: what isn't expected to agree would come out as not verified
  it("agrees with numbers for many lines and planes", () => {
    const list: V3[] = [[1, 0, 2], [3, -1, 1], [0, 2, -2], [1, 1, 1], [-2, 3, 0]];
    for (const a of list) for (const b of list) for (const c of list) if (a !== b && b !== c) {
      solvedQuick(C.twoLines(a, b, c, a));
      solvedQuick(C.linePlane(a, b, { n: c, d: 2 }));
      solvedQuick(C.distanceLine(a, b, c));
    }
  });
});
const solvedQuick = (a: Answer) => { expect(a.verified, a.question).toBe(true); expect(JSON.stringify(a)).not.toMatch(/NaN|undefined|--|\+-/); };

describe("in a solid, by u, v and w", () => {
  const cube: S.Setup = { kind: "box", letters: "", lengths: [4, 4, 4], angles: [90, 90, 90], points: [{ name: "M", on: "BB'", k: 1, l: 1 }, { name: "N", on: "A'D'", k: 1, l: 3 }] };
  const pyramid: S.Setup = { kind: "pyramid", letters: "", lengths: [4, 4, 4], angles: [90, 60, 60], points: [{ name: "M", on: "SB", k: 1, l: 1 }, { name: "N", on: "SD", k: 1, l: 2 }] };
  const tetra: S.Setup = { kind: "tetrahedron", letters: "", lengths: [6, 6, 6], angles: [60, 60, 60], points: [{ name: "G", on: "ABC", k: 1, l: 1 }, { name: "M", on: "SA", k: 1, l: 2 }, { name: "N", on: "BC", k: 1, l: 1 }, { name: "H", on: "SBC", k: 1, l: 1 }] };
  it("a vector and its length", () => {
    has(S.vector(cube, "MN"), r`=-{u}+\frac{1}{4}{v}+\frac{1}{2}{w}`);
    has(S.length(cube, "MN"), r`=\sqrt{21}`);
    has(S.length(cube, "AC'"), r`=\sqrt{48}=4\sqrt{3}`);
    has(S.vector(tetra, "AM"), r`\frac{2}{3}{w}`);
    has(S.length(tetra, "SG"), r`=\sqrt{24}=2\sqrt{6}`);
  });
  it("an angle", () => {
    has(S.angle(pyramid, "AM", "BD"), r`\alpha\approx 114.09^{\circ}`);
    has(S.angle(pyramid, "MN", "AC"), "הווקטורים מאונכים");
  });
  it("two lines", () => {
    has(S.crossLines({ ...cube, points: [] }, "AC'", "BD'"), "AP:PC'=1:1");
    has(S.crossLines(cube, "AM", "DC'"), "מצטלבים");
    has(S.crossLines(cube, "AB", "D'C'"), "הישרים מקבילים");
    has(S.crossLines(tetra, "SG", "AH"), "SP:PG=3:1", "AP:PH=3:1");
  });
  it("a line and a plane", () => {
    has(S.crossPlane(cube, "AC'", "A'BD"), "AP:PC'=1:2");
    has(S.crossPlane(pyramid, "SC", "AMN"), "SP:PC=1:3");
    has(S.crossPlane(cube, "D'C'", "ABC"), "מקביל למישור או מוכל בו");
    has(S.normalTo(cube, "AC'", "A'BD"), "מאונך למישור");
    has(S.normalTo(tetra, "SG", "ABC"), "מאונך למישור");
    has(S.normalTo(tetra, "SA", "ABC"), "לא מאונך למישור");
  });
  it.each([["MZ", "אין בגוף נקודה"], ["mn", "לא הצלחתי לקרוא"], ["M", "שתי נקודות"], ["", "לא הצלחתי"]])("refuses %s", (text, why) => expect(() => S.vector(cube, text)).toThrow(why));
  it("refuses a solid that can't be", () => {
    expect(() => S.vector({ ...pyramid, angles: [90, 20, 20] }, "AB")).toThrow("אין גוף");
    expect(() => S.vector({ ...cube, points: [{ name: "A", on: "SB", k: 1, l: 1 }] }, "AB")).toThrow("כבר יש נקודה");
  });
});
