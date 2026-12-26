import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import type { Worked } from "./answers";
import { Q, type Rat } from "./field";
import { axes, classify, completing, readForm } from "./quadratic";
import { readValue } from "./read";
import { fit, leastSquares, lowRank, pseudoInverse, svd } from "./svd";

const good = (w: Worked) => {
  expect(broken({ steps: w.steps })).toEqual([]);
  for (const s of w.steps) expect(`${s.latex ?? ""}${s.text ?? ""}${s.why ?? ""}`).not.toMatch(/undefined|NaN|\[object/);
  for (const a of w.answers) {
    expect(broken({ steps: [], answer: a.answer, question: a.question }), a.id).toEqual([]);
    expect(a.answer + (a.question ?? "")).not.toMatch(/undefined|NaN|\[object/);
    expect(a.verified, `${a.id}: ${a.answer}`).not.toBe(false);
  }
  return Object.fromEntries(w.answers.map((a) => [a.id, a.answer.replace(/\\left(?=[(])|\\right(?=[)])|\\ |\s/g, "")]));
};
const M = (t: string) => t.split(";").map((l) => l.trim().split(/\s+/).map((x) => readValue(Q, x))) as Rat[][];

describe("quadratic forms", () => {
  it("the sign without a parameter", () => {
    const of = (f: string) => good(classify(readForm(f))).sign;
    expect(of("x^2+4xy+5y^2")).toContain("חיוביתלחלוטין");
    expect(of("-x^2+2xy-3y^2")).toContain("שליליתלחלוטין");
    expect(of("q(x,y)=x^2+4xy+y^2")).toContain("לאמוגדרת");
    expect(of("x^2+2xy+y^2")).toContain("חיוביתלמחצה");
    expect(of("xy+yz+xz")).toContain("לאמוגדרת");
    expect(of("2x^2+2y^2+2z^2-2xy-2yz-2xz")).toContain("חיוביתלמחצה");
    expect(of("x_1^2+x_2^2+x_1x_2")).toContain("חיוביתלחלוטין");
  });
  it("the sign with a parameter", () => {
    const a = good(classify(readForm("x^2+2kxy+4y^2")));
    expect(a.positive).toBe("$-2<k<2$");
    expect(a.negative).toContain("איןערך");
    expect(a.edges).toContain("k=-2");
    expect(good(classify(readForm("x^2+2xy+ky^2+2z^2+2yz"))).positive).toBe(String.raw`$k>\frac{3}{2}$`);
    expect(good(classify(readForm("kx^2+2xy+ky^2"))).negative).toBe("$k<-1$");
    expect(good(classify(readForm("kx^2+2xy+(k+1)y^2"))).positive).toContain("sqrt{5}");
  });
  it("completing squares", () => {
    for (const f of ["x^2+4xy+y^2", "xy", "xy+yz+xz", "2x^2+3y^2+z^2+4xy-2xz", "x^2+2xy+y^2", "xy+zw", "4x^2-12xy+9y^2+z^2"]) good(completing(readForm(f)));
    expect(good(completing(readForm("x^2+4xy+y^2"))).squares).toBe("$q=(x+2y)^{2}-3y^{2}$");
  });
  it("the principal axes", () => {
    expect(good(axes(readForm("5x^2+4xy+2y^2"), "6")).curve).toContain("אליפסה");
    expect(good(axes(readForm("x^2+4xy+y^2"), "3")).curve).toContain("היפרבולה");
    expect(good(axes(readForm("x^2+2xy+y^2"), "8")).curve).toContain("ישריםמקבילים");
    expect(good(axes(readForm("2x^2+2y^2+2z^2+2xy+2yz+2xz"), "4")).curve).toContain("אליפסואיד");
    good(axes(readForm("x^2+xy"), ""));
    expect(good(axes(readForm("xy"), "1")).extreme).toContain(String.raw`\frac{1}{2}`);
  });
  it("says what isn't a quadratic form", () => {
    expect(() => readForm("x^2+x")).toThrow("ממעלה שנייה");
    expect(() => readForm("x^3")).toThrow("ממעלה שנייה");
    expect(() => readForm("5")).toThrow("משתנים");
  });
});

describe("least squares", () => {
  it("a system, a line, a parabola and a plane", () => {
    const b = [6, 0, 0].map((x) => readValue(Q, String(x)));
    expect(good(leastSquares(M("0 1; 1 1; 2 1"), b)).x).toContain("-3");
    expect(good(fit("line", M("0 6; 1 0; 2 0"))).curve).toBe("$y=-3x+5$");
    good(fit("parabola", M("0 1; 1 2; 2 2; 3 5")));
    good(fit("through", M("1 1; 2 3")));
    expect(good(fit("plane", M("0 0 1; 1 0 2; 0 1 3; 1 1 4"))).curve).toBe("$z=x+2y+1$");
    good(leastSquares(M("1 1; 1 1; 1 1"), [1, 2, 3].map((x) => readValue(Q, String(x)))));
  });
});
describe("the singular value decomposition", () => {
  it("many shapes", () => {
    for (const t of ["3 0; 4 5", "1 1; 0 1", "1 1; 0 1; 1 0", "3 2 2; 2 3 -2", "1 2; 2 4", "2 0; 0 -3", "1 0; 0 1", "1 2 3", "0 1 0; 0 0 2", "1; 2; 2", "1 1 1; 1 1 1; 1 1 1"]) good(svd(M(t)));
    expect(good(svd(M("3 0; 4 5"))).sigma).toBe(String.raw`$\sigma_{1}=3\sqrt{5},\quad\sigma_{2}=\sqrt{5}$`);
  });
  it("approximation of a lower rank, and the pseudo-inverse", () => {
    good(lowRank(M("3 0; 4 5"), 1));
    good(lowRank(M("1 1; 0 1"), 1));
    for (const t of ["3 0; 4 5", "1 1; 0 1; 1 0", "1 2; 2 4", "3 2 2; 2 3 -2", "1 1; 0 1"]) good(pseudoInverse(M(t), null));
    good(pseudoInverse(M("1 2; 2 4"), M("1 0")[0]));
    expect(() => lowRank(M("1 2; 2 4"), 1)).toThrow("הדרגה של A");
  });
});
