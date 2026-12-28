import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { curveOf, curveTex, lineTex, readCurve, readPoint, W } from "./curve";
import { drawFigure } from "./figure";
import * as T from "./tasks";

const c = readCurve;
const p = (s: string) => readPoint(s, "A");
const flat = (s: string) => s.replace(/\\left|\\right|\\ |\\q?quad|\s/g, "");
/** The whole solution as one text, after every formula in it was drawn. */
function solved(a: T.Answer): string {
  expect(a.verified, a.question).toBe(true);
  expect(JSON.stringify([a.question, a.steps])).not.toMatch(/NaN|undefined|Infinity|ℯ|\d\.\d{6}|--|\+-/);
  for (const text of [a.question, ...a.steps.flatMap((s) => [s.text ?? "", s.why ?? ""])]) for (const m of mathFragments(parseParagraph(text))) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
  for (const { latex } of a.steps) if (latex) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  const drawing = drawFigure(a.figure);
  expect(drawing.length).toBeGreaterThan(4);
  expect(JSON.stringify(drawing)).not.toMatch(/NaN|[[,]null/);
  for (const s of drawing) expect(Math.abs(s.x ?? 0) < 700 && Math.abs(s.y ?? 0) < 700).toBe(true);
  return flat(a.steps.map((s) => s.latex ?? s.text).join("\n"));
}
const has = (a: T.Answer, ...parts: string[]) => { const text = solved(a); for (const x of parts) expect(text).toContain(flat(x)); };

describe("reading curves and points", () => {
  it.each([
    ["3x-4y+2=0", "line"], ["x=5", "line"], ["y=2x+3", "line"], ["f(x)=2x+3", "line"],
    ["x^2+y^2-4x+6y-12=0", "circle"], ["(x-1)^2+(y-2)^2=25", "circle"], ["2x^2+2y^2=8", "circle"],
    ["y^2=8x", "parabola"], ["y=x^2-4x+3", "parabola"], [String.raw`\frac{x^2}{25}+\frac{y^2}{9}=1`, "ellipse"], ["x^2-y^2=1", "hyperbola"], ["9y^2-4x^2+8x=40", "hyperbola"],
    ["y=x^3", "graph"], [String.raw`y=\ln(x)`, "graph"],
  ])("%s is a %s", (latex, kind) => expect(c(latex).curve.kind).toBe(kind));
  it.each([["x^2-4y^2=0", "שני ישרים שנחתכים ולא עקומה אחת: y=(1)/(2) x ו-y=-(1)/(2) x"], ["x^2+y^2=-4", "שלילי"], ["x^2+y^2=0", "רק נקודה"], ["y=ax+1", "a"], ["x^2+3", "שוויון"], ["xy=1", "ישר"], ["", "חסרה"]])("refuses %s", (latex, why) => expect(() => c(latex)).toThrow(why));
  it("reads points", () => {
    expect(p("(3, -1)")).toEqual({ x: 3, y: -1 });
    expect(p("A(1/2, 0)")).toEqual({ x: 0.5, y: 0 });
    expect(() => p("3")).toThrow("(3, -1)");
  });
  it("writes numbers and lines by hand", () => {
    expect(W((1 - Math.sqrt(17)) / 4)).toBe(String.raw`\frac{1-\sqrt{17}}{4}`);
    expect(lineTex([0, 0, 3, -4, 2])).toBe(String.raw`y=\frac{3}{4} x+\frac{1}{2}`);
    expect(curveTex(curveOf([0, 1, -8, 0, 0]))).toBe("y^{2}=8 x");
  });
});

describe("points and lines", () => {
  it("a line through two points, with its perpendicular bisector", () => {
    has(T.segment(p("(1,2)"), p("(5,-1)")), String.raw`y=-\frac{3}{4}x+\frac{11}{4}`, "=5", String.raw`y=\frac{4}{3}x-\frac{7}{2}`);
    has(T.segment(p("(1,2)"), p("(1,6)")), "x=1", "y=4");
    has(T.segment(p("(1,2)"), p("(7,2)")), "y=2", "x=4");
    expect(() => T.segment(p("(1,2)"), p("(1,2)"))).toThrow("אותה נקודה");
  });
  it("the distance from a line", () => {
    has(T.pointLine(p("(3,4)"), c("3x-4y+2=0")), "=1", String.raw`y=\frac{3}{4}x+\frac{7}{4}`, String.raw`H=(\frac{18}{5},\frac{16}{5})`);
    has(T.pointLine(p("(3,4)"), c("x=-1")), "=4", "H=(-1,4)");
    has(T.pointLine(p("(3,4)"), c("y=1")), "=3", "H=(3,1)");
    expect(() => T.pointLine(p("(0,1)"), c("y=x+1"))).toThrow("על הישר");
  });
  it("a triangle", () => {
    has(T.triangle(p("(0,0)"), p("(4,2)"), p("(1,5)")), "=9", String.raw`(\frac{5}{3},\frac{7}{3})`);
    has(T.triangle(p("(0,0)"), p("(4,0)"), p("(0,3)")), "16+9=25", "=6");
    has(T.triangle(p("(0,0)"), p("(4,0)"), p("(2,5)")), "שווהשוקיים");
    expect(() => T.triangle(p("(0,0)"), p("(1,1)"), p("(3,3)"))).toThrow("ישר אחד");
  });
});

describe("circles and other curves", () => {
  it("writes the equation of a circle", () => {
    has(T.circleByCentre(p("(1,2)"), p("(4,6)")), "(x-1)^{2}+(y-2)^{2}=25");
    has(T.circleByDiameter(p("(1,2)"), p("(5,-1)")), String.raw`(x-3)^{2}+(y-\frac{1}{2})^{2}=\frac{25}{4}`);
    has(T.circleByThree(p("(0,0)"), p("(4,2)"), p("(6,-2)")), "M=(3,-1)", "(x-3)^{2}+(y+1)^{2}=10");
    // one of the sides is vertical and another is horizontal
    has(T.circleByThree(p("(0,0)"), p("(0,4)"), p("(6,4)")), "(x-3)^{2}+(y-2)^{2}=13");
  });
  it("completes the square and finds what belongs to each curve", () => {
    has(T.study(c("x^2+y^2-4x+6y-12=0")), "(x-2)^{2}-4+(y+3)^{2}-9=12", "M=(2,-3)", "=5", "(6,0)");
    has(T.study(c("2x^2+2y^2-8x=0")), "(x-2)^{2}+y^{2}=4");
    has(T.study(c("y^2=8x")), "=(2,0)", "x=-2");
    has(T.study(c("y=x^2-4x+3")), "V=(2,-1)", String.raw`y=-\frac{5}{4}`);
    has(T.study(c("9x^2+25y^2=225")), String.raw`\frac{x^{2}}{25}+\frac{y^{2}}{9}=1`, "F_{2}=(4,0)");
    has(T.study(c("25x^2+9y^2=225")), "F_{2}=(0,4)", "2b=10");
    has(T.study(c("2x+3y=12")), String.raw`m=-\frac{2}{3}`, "=12");
    has(T.study(c("x=3")), "(3,0)");
    expect(() => T.study(c("y=x^3"))).toThrow("חקירת פונקציה");
  });
});

describe("crossings", () => {
  it.each([
    ["x^2+y^2=25", "y=x+1", ["A=(-4,-3)", "B=(3,4)", String.raw`7\sqrt{2}`]],
    ["x^2+y^2=25", "(x-6)^2+y^2=13", ["(4,-3)", "(4,3)"]],
    ["x^2+y^2-2x=0", "x^2+y^2-2y=0", ["(0,0)", "(1,1)"]],
    ["y^2=4x", "x^2+y^2=12", ["x=-6", String.raw`(2,2\sqrt{2})`]],
    ["x^2+y^2=25", String.raw`\frac{x^2}{45}+\frac{y^2}{20}=1`, ["(3,4)", "(-3,-4)"]],
    ["y=x^2", "x^2+y^2=2", ["(1,1)", "(-1,1)"]],
    ["y=x^3", "y=4x", ["(2,8)", "(0,0)"]],
    ["2x+y=5", "x-y=1", ["(2,1)"]],
    ["x^2+y^2=25", "3x+4y=25", ["(3,4)", "משיק"]],
    ["x^2+y^2=1", "y=x+9", ["אין נקודות חיתוך"]],
    ["x^2+y^2=1", "x^2+y^2=4", ["אין נקודות חיתוך"]],
    ["y^2=4x", "x=-1", ["אין נקודות חיתוך"]],
  ])("%s and %s", (a, b, parts) => has(T.intersect(c(a), c(b)), ...parts));
  it("refuses the same curve twice", () => {
    expect(() => T.intersect(c("x^2+y^2=4"), c("2x^2+2y^2=8"))).toThrow("אותו עקום");
    expect(() => T.intersect(c("y=x+1"), c("2y=2x+2"))).toThrow("אינסוף");
  });
});

describe("tangents", () => {
  it.each([
    // on the curve
    ["(x-1)^2+(y-2)^2=25", "(4,6)", [String.raw`y=-\frac{3}{4}x+9`]],
    ["x^2+y^2=25", "(5,0)", ["x=5"]],
    ["x^2+y^2=25", "(0,5)", ["y=5"]],
    ["y^2=8x", "(2,4)", ["y=x+2"]],
    ["y^2=8x", "(0,0)", ["x=0"]],
    [String.raw`\frac{x^2}{18}+\frac{y^2}{8}=1`, "(3,2)", [String.raw`y=-\frac{2}{3}x+4`]],
    [String.raw`\frac{x^2}{25}+\frac{y^2}{9}=1`, "(5,0)", ["x=5"]],
    ["(y-1)^2=4(x-2)", "(3,3)", ["y=x"]],
    ["y=x^2-4x+3", "(3,0)", ["y=2x-6"]],
    // from outside
    ["x^2+y^2=25", "(7,1)", [String.raw`y=-\frac{3}{4}x+\frac{25}{4}`, "A=(3,4)", "=5"]],
    ["x^2+y^2=25", "(5,10)", ["x=5", String.raw`y=\frac{3}{4}x+\frac{25}{4}`]],
    ["x^2+y^2=25", "(-5,5)", ["x=-5", "y=5"]],
    ["(x-1)^2+(y-2)^2=5", "(4,1)", ["A="]],
    ["y^2=8x", "(-2,0)", ["y=x+2", "y=-x-2"]],
    ["y^2=8x", "(0,2)", ["x=0", "y=x+2"]],
    [String.raw`\frac{x^2}{18}+\frac{y^2}{8}=1`, "(6,0)", ["A=(3,2)"]],
    ["y=x^2", "(1,-3)", ["y=6x-9", "y=-2x-1"]],
    ["(y-1)^2=4(x-2)", "(1,1)", ["y=x", "y=-x+2"]],
    [String.raw`y=\ln(x)`, "(0,0)", [String.raw`y=\frac{1}{e}x`]],
    ["y=x^3", "(0,16)", ["y=12x+16"]],
    // inside
    ["x^2+y^2=25", "(1,1)", ["אין משיק"]],
    ["y=x^2", "(0,3)", ["אין משיק"]],
  ])("%s at %s", (curve, at, parts) => has(T.tangents(c(curve), p(at)), ...parts));
});

describe("loci", () => {
  it("compares distances", () => {
    has(T.locusRatio(p("(1,2)"), p("(5,4)"), 1, 1), "y=-2x+9", "האנךהאמצעי");
    has(T.locusRatio(p("(0,0)"), p("(6,0)"), 2, 1), "(x-8)^{2}+y^{2}=16");
    has(T.locusRatio(p("(0,0)"), p("(5,0)"), 2, 3), "(x+4)^{2}+y^{2}=36");
    has(T.locusDirectrix(p("(3,0)"), c("x=-3")), "y^{2}=12x");
    has(T.locusDirectrix(p("(1,4)"), c("y=2")), String.raw`y=\frac{1}{4}x^{2}-\frac{1}{2}x+\frac{13}{4}`);
    has(T.locusSum(p("(-4,0)"), p("(4,0)"), 10), String.raw`\frac{x^{2}}{25}+\frac{y^{2}}{9}=1`);
    has(T.locusSum(p("(1,-3)"), p("(1,5)"), 10), String.raw`\frac{(x-1)^{2}}{9}+\frac{(y-1)^{2}}{25}=1`);
    expect(() => T.locusSum(p("(-4,0)"), p("(4,0)"), 7)).toThrow("אין אליפסה");
    expect(() => T.locusDirectrix(p("(3,0)"), c("y=x"))).toThrow("מקביל");
  });
  it("a right angle, and a point that follows another one", () => {
    has(T.locusRight(p("(-1,0)"), p("(5,2)")), "(x-2)^{2}+(y-1)^{2}=10");
    has(T.locusMoving(p("(6,0)"), c("x^2+y^2=16"), 1, 1), "(x-3)^{2}+y^{2}=4");
    has(T.locusMoving(p("(0,3)"), c("y^2=4x"), 2, 1), "פרבולה");
    has(T.locusMoving(p("(0,4)"), c("y=2x"), 1, 1), "y=2x+2");
  });
});

describe("a hyperbola", () => {
  const H = String.raw`\frac{x^2}{16}-\frac{y^2}{9}=1`;
  it("its foci, vertices and asymptotes", () => {
    has(T.study(c(H)), "a^2=16", "b^2=9", "c=5", "F_{1}=(-5,0)", "(4,0)", String.raw`y=\frac{3}{4}x`, String.raw`y=-\frac{3}{4}x`, "=2a=8");
    has(T.study(c("16y^2-9x^2=144")), String.raw`\frac{y^{2}}{9}-\frac{x^{2}}{16}=1`, "F_{2}=(0,5)", "(0,-3)", String.raw`y=\frac{3}{4}x`);
    has(T.study(c("x^2-y^2-4x+2y=6")), String.raw`\frac{(x-2)^{2}}{9}-\frac{(y-1)^{2}}{9}=1`, "O=(2,1)", "y=x-1", "y=-x+3");
    has(T.study(c("x^2-y^2=1")), String.raw`F_{2}=(\sqrt{2},0)`);
  });
  it("tangents", () => {
    has(T.tangents(c(H), p("(5, 9/4)")), String.raw`y=\frac{5}{4}x-4`);
    has(T.tangents(c("y^2-x^2=9"), p("(4,5)")), String.raw`y=\frac{4}{5}x+\frac{9}{5}`);
    has(T.tangents(c("x^2-y^2=16"), p("(4,0)")), "x=4");
    has(T.tangents(c("x^2-y^2=16"), p("(4,4)")), "m=1y=x", "A=(4,0)");
    has(T.tangents(c("x^2-y^2=9"), p("(0,3)")), String.raw`n^2=a^2m^2-b^2`, String.raw`y=\sqrt{2}x+3`);
    has(T.tangents(c("y^2-x^2=9"), p("(1,0)")), String.raw`n^2=a^2-b^2m^2`);
    has(T.tangents(c("(x-1)^2-y^2=9"), p("(1,3)")), String.raw`y=\sqrt{2}x+`);
    has(T.tangents(c("x^2-y^2=9"), p("(0,0)")), "אין משיק");
    has(T.tangents(c("x^2-y^2=9"), p("(10,0)")), "בתוך אחד הענפים");
  });
  it("crossings", () => {
    has(T.intersect(c("x^2-y^2=9"), c("y=x-1")), "(5,4)", "מקביל לאסימפטוטה");
    has(T.intersect(c("x^2-y^2=9"), c("5x-4y=9")), "(5,4)", "**משיק**");
    has(T.intersect(c("x^2-y^2=9"), c("x^2+y^2=41")), "(5,4)", "(-5,-4)");
    has(T.intersect(c("x^2-y^2=9"), c("y=x")), "אין נקודות חיתוך");
  });
  it("as a locus", () => {
    has(T.locusDifference(p("(-5,0)"), p("(5,0)"), 6), String.raw`\frac{x^{2}}{9}-\frac{y^{2}}{16}=1`);
    has(T.locusDifference(p("(1,-3)"), p("(1,5)"), 4), String.raw`\frac{(y-1)^{2}}{4}-\frac{(x-1)^{2}}{12}=1`, "למעלה ולמטה");
    has(T.locusDifference(p("(-5,0)"), p("(5,0)"), 6, "B"), String.raw`x\ge 3`);
    has(T.locusMoving(p("(6,0)"), c("x^2-y^2=4"), 1, 1), "(x-3)^{2}-y^{2}=1");
    expect(() => T.locusDifference(p("(-5,0)"), p("(5,0)"), 10)).toThrow("קטן מהמרחק");
    expect(() => T.locusDifference(p("(-5,0)"), p("(5,0)"), 0)).toThrow("האנך האמצעי");
    expect(() => T.locusDifference(p("(0,0)"), p("(5,3)"), 1)).toThrow("מקביל");
  });
});
