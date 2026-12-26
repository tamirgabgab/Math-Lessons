import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import { readKey, type Shape } from "./shape";
import { solvePlane } from "./solve";

const r = String.raw;
const solve = (shape: Shape, data: string, target: string, obtuse = false) => solvePlane({ shape, data, target, obtuse });

describe("two triangles with a common side", () => {
  it.each<[Shape, string, string, string]>([
    ["triangle", "AB=6, AC=8, BAC=60", "BC", r`BC=2\sqrt{13}`],
    ["triangle", "AB=3a, BC=7a, AC=5a", "A", r`\sphericalangle BAC=120^{\circ}`],
    ["triangle", "AB=sqrt(3), AC=2, A=30", "BC", "BC=1"],
    ["line", "AB=5, BD=3, DC=4, B=60", "AC", r`AC=\sqrt{39}`],
    ["bisector", "AB=6, AC=9, BC=10", "AD, BD", r`AD=\sqrt{30}`],
    ["bisector", "AB=4a, AC=6a, BC=8a", "BD", r`BD=\frac{16}{5}a`],
    ["median", "AB=7, AC=5, AD=4", "BC", r`BC=2\sqrt{21}`],
    ["altitude", "AB=10, B=30, C=45", "AC", r`AC=5\sqrt{2}`],
    ["quad", "AB=5, BC=6, B=70, CD=4, AD=7", "D", r`\approx 64.03^{\circ}`],
    ["cyclic", "AB=3, BC=5, CD=6, AD=4", "AC, S", r`S_{ABCD}=6\sqrt{10}`],
    ["cyclic", "AB=5, BC=8, B=60, AD=3", "CD", "CD=5"],
    ["cyclic", "R=5, B=30, BAC=50, CAD=20", "AC", "AC=5"],
    ["parallelogram", "AB=8, AC=10, BAC=30", "S", "S_{ABCD}=40"],
    ["trapezoid", "AB=10, B=50, BAC=40, D=100", "CD, AD", r`CD=5,\quad AD=5`],
    ["isosceles", "AB=12, A=60, AD=5", "AC, CD", r`AC=\sqrt{109}`],
  ])("%s: %s", (shape, data, target, answer) => {
    const s = solve(shape, data, target);
    expect(s.answer).toContain(answer);
    expect(s).toMatchObject({ verified: true, two: false });
    expect(s.sketch.length).toBeGreaterThan(3);
  });
  it("offers both angles of the law of sines", () => {
    const [acute, obtuse] = [false, true].map((o) => solve("triangle", "BC=5, AC=7, A=40", "B", o));
    expect(acute.answer).toContain("64.15");
    expect(obtuse.answer).toContain("115.85");
    for (const s of [acute, obtuse]) expect(s).toMatchObject({ verified: true, two: true });
  });
  it("writes only the steps that the answer needs", () => {
    const s = solve("line", "AB=5, BD=3, DC=4, B=60", "AC");
    expect(s.steps.map((x) => x.latex).join(" ")).not.toContain("AD");
  });
});

describe("an area, and the other diagonal", () => {
  it.each<[Shape, string, string, string]>([
    ["triangle", "S=20, AB=8, A=30", "AC", "AC=10"],
    ["triangle", "S=12a^2, AB=6a, AC=8a", "A", r`=30^{\circ}`],
    ["altitude", "S=30, AD=5", "BC", "BC=12"],
    ["altitude", "S=40, BC=10, B=45", "AD, AB", r`AD=8,\quad AB=8\sqrt{2}`],
    ["line", "S_{ABD}=6, S_{ACD}=9, BC=10", "BD", "BD=4"],
    ["parallelogram", "S=40, AB=10, A=30", "AD", "AD=8"],
    ["parallelogram", "AB=8, BC=5, A=60", "BD", "BD=7"],
    ["parallelogram", "AB=8, BD=7, AD=5", "A, AC", r`AC=\sqrt{129}`],
    ["parallelogram", "AC=10, BD=6, AB=7", "BC", r`BC=\sqrt{19}`],
    ["quad", "AB=5, AD=6, A=60, BC=4, CD=7", "C", "52.62"],
    ["cyclic", "AB=5, AD=8, A=60, BC=3", "BD, CD", r`BD=7,\quad CD=5`],
    ["cyclic", "BDC=40, ACB=60, AB=10", "BC", "7.422"],
    ["trapezoid", "AB=10, BC=5, CD=4, AD=4", "A, AC", r`AC=5\sqrt{2}`],
    ["trapezoid", "AB=4, BC=5, CD=10, AD=4", "D, S", r`S_{ABCD}=\frac{35\sqrt{7}}{4}`],
    ["trapezoid", "S=28, AB=10, CD=4, A=30", "AD", "AD=8"],
    ["isosceles", "AB=10, CD=4, AD=6", "A, S", r`S_{ABCD}=21\sqrt{3}`],
    ["isosceles", "AB=10, CD=4, A=60", "BD", r`BD=2\sqrt{19}`],
  ])("%s: %s", (shape, data, target, answer) => {
    const s = solve(shape, data, target);
    expect(s.answer).toContain(answer);
    expect(s.verified).toBe(true);
    expect(s.sketch.length).toBeGreaterThan(3);
    expect(broken(s)).toEqual([]);
  });
  it("offers both angles that have the same area", () => {
    const [acute, obtuse] = [false, true].map((o) => solve("triangle", "S=12, AB=6, AC=8", "A", o));
    expect([acute.answer, obtuse.answer].join()).toMatch(/30.*150/);
    expect(acute.two).toBe(true);
  });
});

describe("data with an unknown", () => {
  it.each<[Shape, string, string, string]>([
    ["triangle", "AB=x, AC=x+2, BC=x+4, A=120", "x, S", r`x=3,\quad S_{ABC}=\frac{15\sqrt{3}}{4}`],
    ["triangle", "AB=x, AC=x+3, BC=7, A=60", "x", "x=5"],
    ["triangle", "AB=2BC, B=60, AC=6", "BC", r`BC=2\sqrt{3}`],
    ["triangle", "A=x, B=2x, C=3x, AB=10", "x, BC", r`x=30,\quad BC=5`],
    ["triangle", "A=x+10, B=2x, C=3x-10", "x", "x=30"],
    ["triangle", "AB=x, AC=x+3, B=70, C=40", "x", r`x\approx 6.4949`],
    ["triangle", "AB=x, AC=x+1, x=4, A=60", "BC", r`BC=\sqrt{21}`],
    ["line", "AB=5, B=60, BD=x, DC=x+1, AC=7", "x", r`x=\frac{7}{2}`],
    ["line", "S_{ABD}=6, BD=x, DC=x+2, S=15", "x", "x=4"],
    ["bisector", "AB=6, AC=9, BC=x, BD=x-6", "x, AD", r`x=10,\quad AD=\sqrt{30}`],
    ["median", "AB=x, AC=x+2, AD=4, BC=10", "x", r`x=-1+2 \sqrt{10}`],
    ["altitude", "AD=x, BC=x+4, S=30", "x", "x=6"],
    ["parallelogram", "AB=x, BC=x+3, AC=7, B=60", "x, S", r`x=5,\quad S_{ABCD}=20\sqrt{3}`],
    ["trapezoid", "P=30, AB=x+6, CD=x, AD=6, BC=6", "x, A", "x=6"],
    ["quad", "AB=x, BC=x+1, B=60, CD=5, AD=8, D=60", "x", r`x=\frac{-1+\sqrt{193}}{2}`],
  ])("%s: %s", (shape, data, target, answer) => {
    const s = solve(shape, data, target);
    expect(s.answer).toContain(answer);
    expect(s.verified).toBe(true);
    expect(s.numbers).toBeTruthy();
    expect(broken(s)).toEqual([]);
  });
  it("continues with the solution that was chosen", () => {
    const first = solve("triangle", "AB+BC=17, B=60, AC=13", "AB, S");
    expect(first.steps.some((x) => x.text?.includes("x=14.1789"))).toBe(true);
    const second = solve("triangle", "AB+BC=17, B=60, AC=13, x=14.1789", "AB, S");
    expect([first.answer, second.answer]).toEqual([expect.stringContaining("2.821"), expect.stringContaining("14.179")]);
    expect(second).toMatchObject({ verified: true });
    expect(second.answer).toContain(r`10\sqrt{3}`);
  });
  it("says why a solution is rejected", () => {
    const s = solve("triangle", "AB=x, AC=x+2, BC=x+4, A=120", "x");
    expect(s.steps.some((x) => x.why?.includes("אורך הוא חיובי") && x.latex?.includes("x=-2"))).toBe(true);
  });
  it("uses only the law of sines with 4 units", () => {
    const ask = { shape: "triangle" as const, target: "x", obtuse: false, sinesOnly: true };
    expect(solvePlane({ ...ask, data: "AB=x, AC=x+3, B=70, C=40" }).verified).toBe(true);
    expect(() => solvePlane({ ...ask, data: "AB=x, AC=x+3, BC=7, A=60" })).toThrow("לא נמצאה משוואה");
  });
});

describe("what can't be solved", () => {
  it.each<[Shape, string, string, string]>([
    ["triangle", "AB=1, AC=2, BC=5", "A", "אין משולש"],
    ["quad", "AB=5", "AC", "לא מספיקים"],
    ["quad", "AB=5, BD=4", "AC", "לא מספיקים"],
    ["triangle", "S=100, AB=5, AC=6", "A", "השטח גדול מדי"],
    ["triangle", "AB=x, BC=y, B=60", "x", "שתי אותיות"],
    ["triangle", "AB=x+, AC=5", "x", "לא הצלחתי לקרוא"],
    ["triangle", "AB=x, AC=x+2, B=100", "x", "לא נמצאה משוואה"],
    ["triangle", "AB=x, AC=x+1, A=60, BC=-3", "x", "אין צורה"],
    ["median", "AD=5, BC=x, AB=x, AC=8", "x", "אין צורה"],
    ["trapezoid", "AB=20, CD=4, AD=3, BC=5", "A", "אין טרפז"],
    ["triangle", "AB=5, AC=2a, A=40", "BC", "אות"],
    ["triangle", "AB=5, AC=2, A=190", "BC", "180"],
    ["triangle", "BC=2, AC=9, A=60", "B", "סינוס"],
    ["triangle", "AB=5", "AB", "כבר נתון"],
  ])("%s: %s", (shape, data, target, message) => {
    expect(() => solve(shape, data, target)).toThrow(message);
  });
  it("knows the angles that are the same", () => {
    expect(readKey("ABD", "line")).toBe(readKey("B", "line"));
    expect(readKey("CBA", "quad")).toBe(readKey("∠B", "quad"));
  });
});
