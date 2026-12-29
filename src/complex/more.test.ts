import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import type { Answer } from "./calc";
import { givenRoot, sumAndProduct } from "./roots";
import { sequence } from "./sequence";

const r = String.raw;
/** Every line can be drawn, and the check with numbers passed. */
function text(a: Answer): string {
  expect(a.verified, a.question).toBe(true);
  expect(broken(a)).toEqual([]);
  const all = a.steps.map((s) => `${s.why ?? ""} ${s.text ?? ""} ${s.latex ?? ""}`).join("\n");
  expect(all).not.toMatch(/NaN|undefined|Infinity|\+-|null/);
  return all;
}

describe("a root is given", () => {
  it.each<[string, string, string]>([
    ["z^3+az^2+bz-10=0", "2+i", r`a=-6,\quad b=13,\quad z_{1}=2+i,\quad z_{2}=2-i,\quad z_{3}=2`],
    ["z^2+az+b=0", "3-2i", r`a=-6,\quad b=13`],
    // the root that is left is double
    ["z^3-5z^2+8z-4=0", "1", r`z_{1}=1,\quad z_{2}=2`],
    // the leading coefficient isn't 1
    ["2z^2+az+b=0", "1+i", r`a=-4,\quad b=4`],
    ["az^2-4z+b=0", "1+i", r`a=2,\quad b=4`],
    ["z^4-2z^3+6z^2-8z+8=0", "1+i", r`z_{3}=2i,\quad z_{4}=-2i`],
    ["z^4+az^3+bz^2+cz+d=0", "1+i, 2i", r`a=-2,\quad b=6,\quad c=-8,\quad d=8`],
    // the coefficients aren't real, so the conjugate isn't a root
    ["z^2-(3+i)z+2+2i=0", "2", "z_{2}=1+i"],
    ["z^2-(a+i)z+b+2i=0", "1+i", r`a=3,\quad b=2`],
    ["z^3+kz=0", "3i", r`k=9`],
  ])("%s with %s", (latex, root, part) => expect(text(givenRoot(latex, root))).toContain(part));
  it("says what is wrong", () => {
    expect(() => givenRoot("z^3+z+1=0", "2")).toThrow(/לא פתרון.*11/);
    expect(() => givenRoot("z^4+az^3+bz^2+cz+d=0", "1+i, 2")).toThrow(/לא מספיקים/);
    expect(() => givenRoot("z^2+abz+1=0", "i")).toThrow(/מעלה ראשונה/);
    expect(() => givenRoot("z^2+az+1=0", "")).toThrow(/חסר השורש/);
    expect(() => givenRoot(r`z+\overline{z}=a`, "1")).toThrow(/פולינום/);
  });
  it("a contradiction is an answer", () => expect(text(givenRoot("z^3+az+5=0", "2i"))).toContain("אין מספרים ממשיים כאלה"));
});

describe("the sum and the product of the roots", () => {
  it.each<[string, string]>([
    ["z^5=32", r`z_1+\dots+z_{5}=0,\qquad z_1\cdot\ldots\cdot z_{5}=32`],
    ["z^6=1+i", r`z_{6}=-1-i`],
    ["z^2=-9", r`z_1\cdot z_1q=z_1^{2}\cdot q^{1}`],
    ["z^{20}=1", r`z_{20}=-1`],
    ["2z^4=6i", "=-3i"],
    ["2z^3-6z^2+iz+4=0", "=-2"],
    ["z^2-(3+i)z+2+2i=0", "=3+i"],
  ])("%s", (latex, part) => expect(text(sumAndProduct(latex))).toContain(part));
  it("asks for more than one root", () => {
    expect(() => sumAndProduct("z=3")).toThrow(/מעלה שנייה/);
    expect(() => sumAndProduct("z^4=0")).toThrow(/פתרון אחד/);
  });
});

describe("sequences", () => {
  it.each<[Parameters<typeof sequence>, string]>([
    [["geometric", "1+i, 2i", "8"], "S_{8}=15-15i"],
    [["geometric", "1, i, -1", "6"], "חוזרת על עצמה כל 4 איברים"],
    [["geometric", "a_1=2, a_4=16i", "4"], r`q=\sqrt{3}+i\ \lor\ q=-\sqrt{3}+i\ \lor\ q=-2i`],
    // the third term chooses one of the two quotients
    [["geometric", "a_1=1, a_3=-1, a_4=-i", "5"], "רק $q=i$ מתאים"],
    [["geometric", "a_3=2i, a_4=-2", "2"], r`a_1=\frac{a_{3}}{q^{2}}`],
    [["geometric", "3i, 3i", "10"], "S_{10}=10\\cdot 3i=30i"],
    [["geometric", "1, 2, 3", ""], "לא נמצאים בסדרה הנדסית"],
    [["geometric", "z, 5, z+6i", ""], r`z=-4-3i\ \lor\ z=4-3i`],
    [["geometric", "z, 2z, 4z", ""], "כל מספר"],
    [["arithmetic", "a_3=5+2i, a_7=13-6i", "10"], "=100-30i"],
    [["arithmetic", "z, z^2, -z-8", ""], r`z=2i\ \lor\ z=-2i`],
  ])("%j", (given, part) => {
    if (part === "כל מספר") expect(() => sequence(...given)).toThrow(/לא קובע/);
    else expect(text(sequence(...given))).toContain(part);
  });
  it("finds z in any place, and checks the terms that aren't neighbours", () => {
    expect(text(sequence("geometric", "2, 4, 8, z", ""))).toContain("**התשובה:** $z=16$");
    expect(text(sequence("arithmetic", "1, 3, 5, z", ""))).toContain("**התשובה:** $z=7$");
    expect(text(sequence("geometric", "a_1=z, a_3=2, a_5=4, a_6=100", ""))).toContain("אין z מתאים");
    expect(text(sequence("geometric", "a_1=z, a_3=2, a_5=4, a_7=8", ""))).toContain("**התשובה:** $z=1$");
  });
  it.each<[string, string, string[]]>([
    ["1, 2.5", "12", [r`\approx 23841.8579`, r`\approx 39735.7632`]],
    ["2, 3", "16", [r`2\cdot \left(\frac{3}{2}\right)^{15}\approx 875.7878`]],
    ["3, 1", "16", [r`\approx 2.0908\cdot 10^{-7}`, r`\approx 4.5`]],
    ["1, i/2", "20", [r`\approx -1.9073i\cdot 10^{-6}`]],
    ["1, 2", "91", [r`2^{90}\approx 1.2379\cdot 10^{27}`]],
    ["1, 2", "40", ["=549755813888", "=1099511627775"]],
  ])("%s with n = %s has no invented roots", (terms, n, parts) => {
    const all = text(sequence("geometric", terms, n));
    expect(all).not.toMatch(/sqrt/);
    for (const p of parts) expect(all).toContain(p);
  });
  it("throws out a z that makes a term 0", () => expect(text(sequence("geometric", "z, 2z, z^2", ""))).toContain("$z=0$ נפסל"));
  it("says what is wrong", () => {
    expect(() => sequence("geometric", "2", "")).toThrow(/שני איברים/);
    expect(() => sequence("geometric", "0, 1", "")).toThrow(/שהוא 0/);
    expect(() => sequence("arithmetic", "1, 2", "0")).toThrow(/טבעי/);
    expect(() => sequence("arithmetic", "z, 2", "")).toThrow(/שלושה איברים/);
  });
});
