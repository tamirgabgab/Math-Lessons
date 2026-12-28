import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import { findLetters, type Datum, type DatumKind } from "./find";
import { studyLetters } from "./study";

const r = String.raw;
const d = (kind: DatumKind, x = "", y = "", line = ""): Datum => ({ kind, x, y, line });
const find = (latex: string, data: Datum[], known = "") => findLetters(latex, data, known);
const text = (s: { steps: readonly { why?: string; text?: string; latex?: string }[] }) => s.steps.map((x) => `${x.why ?? ""}${x.text ?? ""} ${x.latex ?? ""}`).join("\n");
const lines = (latex: string, known: string, id: string, k = 0) => text(studyLetters(latex, known).cases[k].solve().sections.find((s) => s.id === id)!);

describe("a letter inside a sine", () => {
  it.each<[string, Datum[], string, string]>([
    [r`f(x)=\sin(ax)`, [d("period", "", "π")], "", "a=2"],
    [r`f(x)=a\sin(bx)+c`, [d("greatest", "", "5"), d("least", "", "1"), d("period", "", "π")], "", r`a=2,\ b=2,\ c=3\ \lor\ a=-2,\ b=2,\ c=3`],
    [r`f(x)=a\sin(bx)+c`, [d("greatest", "", "5"), d("least", "", "1"), d("extremum", "π/4", "5")], "a>0", r`a=2,\ b=2,\ c=3`],
    [r`f(x)=\sin(ax)+b`, [d("point", "0", "1"), d("extremum", "π/4", "2")], "", r`a=2,\ b=1`],
    [r`f(x)=\sin(ax)+b`, [d("point", "0", "1"), d("extremum", "π/4", "2")], "0<a<12", r`a=2,\ b=1\ \lor\ a=10,\ b=1`],
    [r`f(x)=\cos(ax)`, [d("extremum", "π/3")], "0<a<10", r`a=3\ \lor\ a=6\ \lor\ a=9`],
    [r`f(x)=2\sin(ax)+1`, [d("point", "π/6", "2")], "0<a<14", r`a=1\ \lor\ a=5\ \lor\ a=13`],
    [r`f(x)=a\sin(bx+c)`, [d("period", "", "4π"), d("extremum", "π/3", "3")], "a>0", r`a=3,\ b=\frac{1}{2},\ c=\frac{\pi}{3}`],
    [r`f(x)=a\sin(bx)+c`, [d("period", "", "π"), d("point", "0", "1"), d("slope", "0", "4")], "", r`a=2,\ b=2,\ c=1`],
    [r`f(x)=a\sin(bx)`, [d("period", "", "π"), d("tangent", "0", "", "y=6x")], "", r`a=3,\ b=2`],
    [r`f(x)=\sin(ax+\frac{\pi}{3})`, [d("inflection", "π/3")], "", "a=2"],
    [r`f(x)=a\sin x+b`, [d("greatest", "", "3"), d("least", "", "-1")], "a<0", r`a=-2,\ b=1`],
    [r`f(x)=a\sin(bx)`, [d("greatest", "", "3"), d("relation", "", "", "a+b=5")], "a>0", r`a=3,\ b=2`],
  ])("finds %s %j %s", (latex, data, known, answer) => {
    const s = find(latex, data, known);
    expect([s.answer, s.verified]).toEqual([answer, true]);
    expect(broken(s)).toEqual([]);
    expect(JSON.stringify([s.sketch, s.seed])).not.toMatch(/NaN|undefined|null/);
  });

  it("writes the general value, and then says which one was chosen", () => {
    const s = text(find(r`f(x)=2\sin(ax)+1`, [d("point", "π/6", "2")]));
    expect(s).toContain(r`a=1+12 k\quad\text{או}\quad a=5+12 k`);
    expect(s).toContain("אין תנאי על $a$, ולכן בוחרים את הערך החיובי הקטן ביותר: $a=1$");
    // infinitely many fit a > 0 too
    expect(text(find(r`f(x)=2\sin(ax)+1`, [d("point", "π/6", "2")], "a>0"))).toContain("התנאי מתאים לאינסוף ערכים");
  });

  it("leaves a letter free when the data isn't enough", () => {
    const s = find(r`f(x)=a\sin(bx)+c`, [d("period", "", "6")]);
    expect(s.answer).toBe(r`b=\frac{\pi}{3}`);
    expect(text(s)).toContain("נשארו חופשיים");
  });

  it("says what it can't do", () => {
    expect(() => find(r`f(x)=2\sin(ax)+1`, [d("point", "π/6", "4")])).toThrow("לא יכול להיות גדול");
    expect(() => find(r`f(x)=a\sin(bx)`, [d("point", "π/6", "1")])).toThrow("מוסיפים נתון");
    expect(() => find(r`f(x)=x\sin(ax)`, [d("point", "π/6", "1")])).toThrow("פונקציה אחת כזו");
    expect(() => find(r`f(x)=\sin(ax)`, [d("point", "1", "0.3")])).toThrow("לא זווית מוכרת");
    expect(() => find(r`f(x)=x^2+a`, [d("greatest", "", "3")])).toThrow("פונקציה אחת כזו");
    expect(() => find(r`f(x)=a\sin x+b`, [d("greatest", "", "1"), d("least", "", "3")])).toThrow("גדול מהערך הקטן");
  });
});

describe("the investigation of a wave with letters", () => {
  it.each([[r`f(x)=a\sin(bx)+c`, ""], [r`f(x)=3\cos(2x+a)-1`, ""], [r`f(x)=\sin(ax)`, "a<0"], [r`f(x)=a\cos(bx-c)`, "b>0"], [r`y=4-a\sin(3x)`, ""], [r`f(x)=\frac{\sin(ax)}{b}`, "a>0,b>0"]])("checks every case of %s with numbers", (latex, known) => {
    for (const c of studyLetters(latex, known).cases) {
      const s = c.solve();
      expect(s.sections.filter((x) => !x.verified).map((x) => `${c.latex}: ${x.title}`)).toEqual([]);
      expect(s.sections.flatMap((x) => broken(x))).toEqual([]);
      expect(JSON.stringify([s.sections, s.sketch, s.seed])).not.toMatch(/NaN|undefined|null/);
    }
  });

  it("splits by the signs of a and b, and writes with whole turns", () => {
    const { cases, note } = studyLetters(r`f(x)=a\sin(bx)+c`, "");
    expect(cases.map((c) => c.latex)).toEqual([r`a>0,\ b>0`, r`a<0,\ b>0`, r`a>0,\ b<0`, r`a<0,\ b<0`]);
    expect(note).toBe("כאשר $a=0$ או $b=0$ הפונקציה קבועה, ואין מה לחקור.");
    expect(studyLetters(r`f(x)=a\sin(\pi x)`, "").note).toContain("כאשר $a=0$ הפונקציה");
    expect(studyLetters(r`f(x)=a^2\sin x`, "").note).toContain("כאשר $a^{2}=0$ הפונקציה");
    expect(studyLetters(r`f(x)=a^2\sin x`, "a>0").note).toBeUndefined();
    expect(studyLetters(r`f(x)=(a^2+1)\sin x`, "").note).toBeUndefined();
    expect(lines(r`f(x)=a\sin(bx)+c`, "a>0,b>0", "period")).toContain(r`\frac{2 \pi}{b}`);
    expect(lines(r`f(x)=a\sin(bx)+c`, "a>0,b>0", "range")).toContain(r`c-a\le f(x)\le a+c`);
    expect(lines(r`f(x)=a\sin(bx)+c`, "a>0,b>0", "extrema")).toContain(r`$\left(\frac{\pi}{2 b}+\frac{2 \pi}{b} k,\ a+c\right)$ מקסימום`);
    expect(lines(r`f(x)=a\sin(bx)+c`, "a>0,b>0", "monotonic")).toContain(r`\nearrow:\quad -\frac{\pi}{2 b}+\frac{2 \pi}{b} k<x<\frac{\pi}{2 b}+\frac{2 \pi}{b} k`);
  });
});

describe("a letter in the exponent of a number", () => {
  it("keeps the base that was given", () => {
    const c = studyLetters(r`f(x)=2^{ax}-bx`, "a>0,b>0").cases[0].solve();
    expect(c.sections.every((s) => s.verified)).toBe(true);
    expect(text(c.sections.find((s) => s.id === "derivative")!)).toContain(r`\ln 2 \cdot a \cdot 2^{a x}-b`);
    expect(() => studyLetters("f(x)=a^x-x", "")).toThrow("מספר חיובי");
  });
});
