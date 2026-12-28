import { describe, expect, it } from "vitest";
import { findLetters, type Datum, type DatumKind } from "./find";
import { studyLetters } from "./study";

const r = String.raw;
const cases = (latex: string, known = "") => studyLetters(latex, known).cases;
const extrema = (latex: string, known: string, label: string) => {
  const c = cases(latex, known).find((x) => x.latex === label);
  if (!c) throw new Error(`no case ${label}: ${cases(latex, known).map((x) => x.latex).join(" | ")}`);
  return c.solve().sections.find((s) => s.id === "extrema")!.steps.at(-1)!.text!;
};
const d = (kind: DatumKind, x: string, y = "", line = ""): Datum => ({ kind, x, y, line });

describe("the investigation of a function with letters", () => {
  it.each([
    [r`f(x)=x^3-3a^2x`, "a>0"], [r`f(x)=x^3-3ax+b`, ""], [r`f(x)=\frac{x^2+a}{x-b}`, "a>0"], [r`f(x)=e^{ax}-bx`, "a>0, b>0"], [r`f(x)=a\ln(x)-kx`, ""], [r`f(x)=x\sqrt{a^2-x^2}`, "a>0"],
    [r`f(x)=(x-a)e^{-bx}`, "b>0"], [r`f(x)=e^{2x}-2ae^x+1`, ""], [r`f(x)=\frac{\ln x}{x^2}-a`, ""], [r`f(x)=\frac{ax^2+b}{x^2-c^2}`, "a>0,b>0,c>0"], [r`f(x)=x^2\ln(ax)`, ""],
    [r`f(x)=ax^3+bx^2+cx+d`, "a>0"], [r`f(x)=x^4-2ax^2+b`, ""], [r`f(x)=\sqrt{x-a}-bx`, "a>0"],
  ])("checks every case of %s with numbers", (latex, known) => {
    const list = cases(latex, known);
    expect(list.length).toBeGreaterThan(0);
    for (const c of list) {
      const s = c.solve();
      expect(s.sections.filter((x) => !x.verified).map((x) => `${c.latex}: ${x.title}`)).toEqual([]);
      expect(JSON.stringify([s.sections, s.sketch])).not.toMatch(/NaN|undefined|null/);
    }
  });

  it("splits into cases by itself, or keeps to the condition that was typed", () => {
    expect(cases(r`f(x)=x^3-3ax+b`).map((c) => c.latex)).toEqual(["a>0", "a<0", "a=0"]);
    expect(cases(r`f(x)=x^3-3ax+b`, "a>0").map((c) => c.latex)).toEqual([""]);
    expect(cases(r`f(x)=e^{2x}-2ae^x+1`).map((c) => c.latex)).toContain("0<a<1");
    expect(cases(r`f(x)=ax^3+bx^2+cx+d`, "a>0").map((c) => c.latex).slice(0, 2)).toEqual([r`3 a c>b^{2}`, r`3 a c<b^{2}`]);
    expect(cases(r`f(x)=\frac{ax+b}{cx+d}`, "a>0,b>0,c>0,d>0").map((c) => c.latex).slice(0, 2)).toEqual(["a d>b c", "a d<b c"]);
  });

  it("writes the extrema with the letters", () => {
    expect(extrema(r`f(x)=x^3-3a^2x`, "a>0", "")).toContain(r`$\left(-a,\ 2 a^{3}\right)$ מקסימום, $\left(a,\ -2 a^{3}\right)$ מינימום`);
    expect(extrema(r`f(x)=x^3-3ax+b`, "", "a<0")).toContain("אין נקודות קיצון");
    expect(extrema(r`f(x)=(x-a)e^{-bx}`, "b>0", "")).toContain(r`\frac{a b+1}{b}`);
  });

  it("says what it can't do", () => {
    expect(() => studyLetters(r`f(x)=x\sin(ax)`, "")).toThrow("פונקציה אחת כזו");
    expect(() => studyLetters(r`f(x)=x^2+a`, "b>0")).toThrow("האות b");
    expect(() => studyLetters(r`f(x)=x^2+a`, "a>0, a<-1")).toThrow("אין ערכים");
    expect(() => studyLetters(r`f(x)=x^5+ax^2+x`, "")).toThrow("לא נפתרת באותיות");
  });
});

describe("the letters of a function from what is given", () => {
  it.each<[string, Datum[], string, string]>([
    [r`f(x)=x^3+ax^2+bx`, [d("extremum", "1", "4")], r`a=-6,\ b=9`, "מקסימום"],
    [r`f(x)=ax^3+bx^2+cx+d`, [d("extremum", "0", "4"), d("extremum", "2", "0")], r`a=1,\ b=-3,\ c=0,\ d=4`, "מינימום"],
    [r`f(x)=ae^{bx}`, [d("tangent", "0", "", "y=6x+2")], r`a=2,\ b=3`, "המשיק"],
    [r`f(x)=\frac{ax^2+b}{x-c}`, [d("vertical", "1"), d("extremum", "3", "6")], r`a=1,\ b=3,\ c=1`, "המכנה מתאפס"],
    [r`f(x)=\frac{ax+b}{cx-4}`, [d("vertical", "2"), d("horizontal", "", "3"), d("point", "0", "1")], r`a=6,\ b=-4,\ c=2`, "יחס המקדמים"],
    [r`f(x)=a\sin x+b\cos(2x)`, [d("extremum", "π/6", "3")], r`a=4,\ b=2`, "מקסימום"],
    [r`f(x)=a\cdot 2^{bx}`, [d("point", "0", "3"), d("point", "2", "48")], r`a=3,\ b=2`, ""],
    [r`f(x)=2^{ax}-x`, [d("extremum", "0")], r`a=\frac{1}{\ln 2}`, "מינימום"],
    [r`f(x)=(x^2+a)e^{bx}`, [d("extremum", "1"), d("extremum", "3")], r`a=3,\ b=-\frac{1}{2}`, "מינימום"],
    [r`f(x)=x^2+ax+b`, [d("relation", "", "", "a+b=5"), d("point", "2", "7")], r`a=-2,\ b=7`, "הקשר"],
    [r`f(x)=x\sqrt{a-x}`, [d("extremum", "2")], "a=3", "מקסימום"],
  ])("finds the letters of %s", (latex, data, answer, word) => {
    const s = findLetters(latex, data, "");
    expect(s.answer).toBe(answer);
    expect(s.verified).toBe(true);
    expect(s.steps.map((x) => `${x.why ?? ""}${x.text ?? ""}`).join("\n")).toContain(word);
  });

  it("leaves a letter free when the data isn't enough", () => {
    const s = findLetters(r`f(x)=ax^2+bx+c`, [d("extremum", "1", "2")], "");
    expect(s.answer).toBe(r`a=c-2,\ b=4-2 c`);
    expect(s.steps.at(-1)!.text).toContain("נשאר חופשי");
  });

  it("refuses a point where the derivative is zero and there is no extremum", () => {
    expect(() => findLetters(r`f(x)=x^3+ax`, [d("extremum", "0")], "")).toThrow("לא מחליפה סימן");
    expect(() => findLetters(r`f(x)=x^4+ax^3+bx^2`, [d("inflection", "1", "3")], "")).toThrow("הנגזרת השנייה מתאפסת");
  });
});
