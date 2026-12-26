import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { drawFigure } from "./figure";
import { findByFacts, inLetters, position, type Fact, type FactKind, type LetterAnswer } from "./letters";

const f = (kind: FactKind, text = "", value = ""): Fact => ({ kind, text, value });
const tight = (s: string) => s.replace(/\\left|\\right|\\ |\s/g, "");
const all = (a: LetterAnswer) => tight(a.steps.map((s) => `${s.why ?? ""} ${s.latex ?? ""} ${s.text ?? ""}`).join("\n"));
/** The line that stands under a title. */
const under = (a: LetterAnswer, title: string) => tight(a.steps.find((s) => s.why?.includes(title))?.latex ?? "");

describe("finding the letters", () => {
  const cases: [string, string, Fact[], string, string][] = [
    ["a point and the centre on a line", "(x-a)^2+(y-b)^2=25", [f("point", "(0,0)"), f("centre", "y=x+1")], "", String.raw`a=-4,b=-3\lora=3,b=4`],
    ["a tangent line", "(x-a)^2+(y-2)^2=5", [f("tangent", "y=2x+3")], "", String.raw`a=-3\lora=2`],
    ["touches the y axis", "(x-a)^2+(y-a)^2=b^2", [f("point", "(1,2)"), f("axisY")], "a>0,b>0", String.raw`a=1,b=1\lora=5,b=5`],
    ["touches the x axis", "x^2+y^2-2ax-2by=0", [f("point", "(2,4)"), f("axisX")], "", String.raw`a=0,b=\frac{5}{2}`],
    ["a parabola and a tangent", "y^2=2px", [f("tangent", "y=x+3")], "", "p=6"],
    ["the focus of an ellipse", String.raw`\frac{x^2}{a^2}+\frac{y^2}{b^2}=1`, [f("focus", "(3,0)"), f("point", "(0,4)")], "a>0,b>0", "a=5,b=4"],
    ["the focus of a parabola", "y^2=4ax", [f("focus", "(3,0)")], "", "a=3"],
    ["a chord and a distance", "(x-a)^2+y^2=r^2", [f("chord", "y=x", "2sqrt(2)"), f("distance", "(0,3)", "5")], "a>0,r>0", String.raw`a=4,r=\sqrt{10}`],
    ["the distance from a line", "ax+by=10", [f("point", "(2,1)"), f("distance", "(0,0)", "2")], "b>0", "a=3,b=4"],
    ["the triangle with the axes", "y=ax+b", [f("slope", "-2"), f("area", "9")], "b>0", "a=-2,b=6"],
    ["the radius and a relation", "(x-a)^2+(y-b)^2=c^2", [f("radius", "5"), f("relation", "a+b=7"), f("point", "(0,0)")], "c>0, a>b", "a=4,b=3,c=5"],
    ["four letters", "ax+by=c+d", [f("slope", "2"), f("point", "(0,3)"), f("relation", "a+b=1"), f("relation", "c=2d")], "", "a=2,b=-1,c=-2,d=-1"],
  ];
  it.each(cases)("%s", (_, main, facts, known, answer) => {
    const a = findByFacts(main, facts, known);
    expect(tight(a.answer)).toBe(answer);
    expect(a.verified).toBe(true);
  });
  it("says when a letter stays free, and when nothing fits", () => {
    const a = findByFacts("(x-a)^2+(y-b)^2=25", [f("centre", "y=2x")], "");
    expect(tight(a.answer)).toMatch(/^(b=2a|a=\\frac\{b\}\{2\})$/);
    expect(all(a)).toContain("חופשי");
    expect(() => findByFacts("(x-a)^2+y^2=1", [f("point", "(0,3)")], "")).toThrow();
    expect(() => findByFacts("x^2+y^2=1", [f("point", "(0,1)")], "")).toThrow(/אין פרמטרים/);
  });
});

describe("everything in letters", () => {
  it("a circle, with its centre and radius", () => {
    const a = inLetters("curve", [], ["x^2+y^2-2ax+4ay=0"], "a>0");
    expect(all(a)).toContain(String.raw`M(a,-2a),\qquadR=\sqrt{5}a`);
    expect(a.verified).toBe(true);
  });
  it("the foci of an ellipse depend on which axis is longer", () => {
    const known = inLetters("curve", [], ["x^2/a^2+y^2/b^2=1"], "a>b,b>0");
    expect(all(known)).toContain(String.raw`F_{1}(\sqrt{a^{2}-b^{2}},0)`);
    const open = inLetters("curve", [], ["x^2/a^2+y^2/b^2=1"], "a>0,b>0");
    expect(all(open)).toContain("תלוייםבמקרה");
    expect(known.verified && open.verified).toBe(true);
  });
  it("a parabola, its focus and its directrix", () => {
    const a = inLetters("curve", [], ["y^2=4ax"], "");
    expect(all(a)).toContain("F(a,0)");
    expect(all(a)).toContain("x=-a");
    expect(a.verified).toBe(true);
  });
  it("a chord, a tangent, a triangle and a foot of a perpendicular", () => {
    const chord = inLetters("cross", [], ["x^2+y^2=5a^2", "y=x+a"], "a>0");
    expect(all(chord)).toContain(String.raw`3\sqrt{2}a`);
    const touch = inLetters("touchAt", ["(a,2a)"], ["y^2=4ax"], "a>0");
    expect(under(touch, "משוואת המשיק")).toBe("y=x+a");
    const triangle = inLetters("triangle", ["(0,0)", "(2a,0)", "(0,2b)"], [], "a>0,b>0");
    expect(all(triangle)).toContain("=2ab");
    expect(all(triangle)).toContain("ישרזווית");
    const foot = inLetters("pointLine", ["(a,b)"], ["y=2x"], "");
    expect(under(foot, "עקב האנך")).toBe(String.raw`H(\frac{a+2b}{5},\frac{2a+4b}{5})`);
    for (const a of [chord, touch, triangle, foot]) expect(a.verified).toBe(true);
  });
  it("refuses a point that isn't on the curve", () => {
    expect(() => inLetters("touchAt", ["(a,a)"], ["y^2=4ax"], "a>0")).toThrow(/לא על העקום/);
    expect(() => inLetters("curve", [], ["xy=a"], "")).toThrow();
  });
});

describe("the relative position", () => {
  it("a line and a circle", () => {
    const a = position("x^2+y^2=8", "y=x+k", "");
    expect(under(a, "משיק")).toBe(String.raw`k=-4\lork=4`);
    expect(under(a, "חותך")).toBe("-4<k<4");
    expect(under(a, "אין נקודות")).toBe(String.raw`k<-4\lork>4`);
    expect(a.verified).toBe(true);
  });
  it("two circles", () => {
    const a = position("x^2+y^2=a^2", "(x-5)^2+y^2=4", "a>0");
    expect(under(a, "משיקים מבחוץ")).toBe("a=3");
    expect(under(a, "נחתכים")).toBe("3<a<7");
    expect(under(a, "אחד בתוך השני")).toBe("a>7");
    expect(under(a, "זרים")).toBe("0<a<3");
  });
  it("a line that stops being one, and two lines", () => {
    const a = position("y^2=4x", "y=kx+1", "");
    expect(under(a, "המקדם של הריבוע מתאפס")).toBe("k=0");
    expect(under(a, "הישר משיק")).toBe("k=1");
    const b = position("y=kx+k-2", "y=2x", "");
    expect(under(b, "**מתלכדים")).toBe("k=2");
    expect(under(b, "נחתכים")).toBe(String.raw`k\ne2`);
  });
  it("a condition with three letters", () => {
    const a = position("x^2+y^2=r^2", "y=mx+n", "r>0");
    expect(under(a, "הישר משיק")).toBe("4n^{2}=4m^{2}r^{2}+4r^{2}");
    expect(a.verified).toBe(true);
  });
});

it("every line can be written and every figure drawn", () => {
  const list = [
    findByFacts("(x-a)^2+(y-b)^2=25", [f("point", "(0,0)"), f("centre", "y=x+1")], ""),
    inLetters("diameter", ["(a,0)", "(-a,2b)"], [], ""),
    inLetters("segment", ["(a,2a)", "(3a,-2a)"], [], "a>0"),
    position("x^2+y^2=9", "(x-k)^2+y^2=1", ""),
  ];
  for (const a of list) {
    expect(drawFigure(a.figure).length).toBeGreaterThan(4);
    for (const s of a.steps) if (s.latex) expect(() => latexToSvg(s.latex!, { fontSize: 20, color: "#000" }), s.latex).not.toThrow();
  }
});
