import { describe, expect, it } from "vitest";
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

describe("what can't be solved", () => {
  it.each<[Shape, string, string, string]>([
    ["triangle", "AB=1, AC=2, BC=5", "A", "אין משולש"],
    ["quad", "AB=5", "AC", "לא מספיקים"],
    ["quad", "AB=5, BD=4", "AC", "האלכסון AC"],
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
