import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { complementAnswers } from "./complement";
import { setupFrom, type Given } from "./complementInput";

const r = String.raw;
function solve(more: Partial<Given>) {
  const { told, setup } = setupFrom({ space: "tuple", by: "vectors", text: "1, 1, 0\n0, 1, 1", v: "1, 2, 6", degree: "2", from: "0", to: "1", ...more });
  const w = complementAnswers(setup);
  for (const t of [told, ...w.steps.flatMap((s) => [s.text ?? "", s.why ?? "", s.latex ? `$${s.latex}$` : ""]), ...w.answers.flatMap((a) => [a.answer, a.question ?? ""])]) {
    expect(t).not.toMatch(/undefined|NaN|\[object|\+-|--/);
    for (const latex of mathFragments(parseParagraph(t))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  }
  for (const a of w.answers) expect(a.verified, a.id).toBe(true);
  return { ...w, told, get: (id: string) => w.answers.find((a) => a.id === id)?.answer ?? "", all: w.steps.map((s) => s.latex ?? s.text).join("\n") };
}

describe("the orthogonal complement and the projection", () => {
  it("a plane in space, by vectors: projects on the normal, which is shorter", () => {
    const w = solve({});
    expect(w.get("basis")).toContain(r`\left(1, -1, 1\right)`);
    expect(w.get("projection")).toContain(r`v_U = \left(-\frac{2}{3}, \frac{11}{3}, \frac{13}{3}\right)`);
    expect(w.get("distance")).toContain(r`\frac{5\sqrt{3}}{3}`);
    expect(w.get("equations")).toContain("x-y+z = 0");
    expect(w.get("matrix")).toContain(r`\frac{2}{3}`);
    expect(w.all).not.toContain("גרם-שמידט");
  });
  it("the same plane by its equation gives the same answers", () => {
    const [a, b] = [solve({}), solve({ by: "equations", text: "x-y+z=0" })];
    for (const id of ["projection", "distance", "matrix", "basis"]) expect(b.get(id)).toBe(a.get(id));
  });
  it("needs Gram–Schmidt when both parts are of the same size", () => {
    const w = solve({ text: "1, 1, 0, 0\n1, 0, 1, 0", v: "1, 2, 3, 4" });
    expect(w.all).toContain("גרם-שמידט");
    expect(w.get("parts")).toContain(r`\underbrace`);
  });
  it("five and six coordinates, and equations with numbered letters", () => {
    solve({ text: "1, 0, 1, 0, 1\n0, 1, 0, 1, 0", v: "1, 2, 3, 4, 5" });
    solve({ by: "equations", text: "x_1+x_2=0\nx3=x4", v: "1, 2, 3, 4" });
  });
  it("the edges: v inside U, dependent vectors, the whole space, only zero", () => {
    expect(solve({ v: "1, 2, 1" }).get("distance")).toContain("= 0");
    expect(solve({ text: "1, 1, 0\n2, 2, 0" }).get("basis")).toContain("הממד הוא $2$");
    expect(solve({ text: "1, 0\n0, 1", v: "3, 4" }).get("basis")).toContain(r`\{0\}`);
    expect(solve({ by: "equations", text: "x=0\ny=0", v: "3, 4" }).get("distance")).toContain("= 5");
    expect(solve({ v: "0, 0, 0" }).get("distance")).toContain("= 0");
    expect(solve({ text: "1, -1, 1", v: "1, 1, 0" }).get("projection")).toContain(r`\left(0, 0, 0\right)`);
  });
  it("polynomials: the nearest line to x² on [0,1]", () => {
    const w = solve({ space: "poly", text: "1\nx", v: "x^2" });
    expect(w.get("projection")).toContain(r`x-\frac{1}{6}`);
    expect(w.get("basis")).toContain("6x^{2}-6x+1");
    expect(w.get("distance")).toMatch(/\\sqrt\{5\}/);
    expect(solve({ space: "poly", by: "equations", text: "a+b+c=0", v: "x^2" }).get("matrix")).toBe("");
    // a number or a minus after a coefficient, and inside the integral
    expect(solve({ space: "poly", text: "2x", v: "6x" }).all).toContain(r`3\cdot 2x = 6x`);
    expect(solve({ space: "poly", text: "2", v: "x+5" }).all).toContain(r`\frac{11}{4}\cdot 2`);
    const minus = solve({ space: "poly", text: "-2x", v: "x^2" }).all;
    expect(minus).toContain(r`-\frac{3}{8}\left(-2x\right)`);
    expect(minus).toContain(r`x^{2}\left(-2x\right)`);
    solve({ space: "poly", text: "1+x", v: "x^3", degree: "3", from: "-1", to: "1" });
  });
  it("says what is wrong", () => {
    const bad = (more: Partial<Given>) => () => solve(more);
    expect(bad({ text: "0, 0, 0" })).toThrow("וקטור האפס");
    expect(bad({ text: "1, 0" })).toThrow("אותו מספר רכיבים");
    expect(bad({ by: "equations", text: "x+y=1" })).toThrow("0");
    expect(bad({ by: "equations", text: "x+y" })).toThrow("משוואה בכל שורה");
    expect(bad({ by: "equations", text: "xy=0" })).toThrow("לינארי");
    expect(bad({ by: "equations", text: "x+w=0" })).toThrow("מותרים רק x, y, z");
    expect(bad({ space: "poly", text: "x^3", v: "1" })).toThrow("גדולה מ-2");
    expect(bad({ space: "poly", text: "x", v: "1", degree: "9" })).toThrow("המעלה");
    expect(bad({ space: "poly", text: "x", v: "1", from: "1" })).toThrow("הקצה השמאלי");
    expect(bad({ v: "a, 1, 0" })).toThrow("פרמטר");
  });
});
