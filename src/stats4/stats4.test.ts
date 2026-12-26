import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { Z } from "../stats/laws";
import { measures, normal, phi, regression, testMean, zOf, type Solved4 } from "./solve";

/** Every line can be drawn, and there is no Hebrew inside a formula. */
function sound(s: Solved4) {
  expect(s.verified).toBe(true);
  const lines = [s.answer, ...mathFragments(parseParagraph(s.question)), ...s.steps.flatMap((x) => [x.latex ?? "", ...mathFragments(parseParagraph(x.text ?? "")), ...mathFragments(parseParagraph(x.why ?? ""))])].filter(Boolean);
  for (const l of lines) {
    expect(l).not.toMatch(/[֐-׿]|NaN|undefined|--|\+-|Infinity/);
    expect(latexToSvg(l, { fontSize: 18, color: "#000" }).svg, l).not.toMatch(/"red"/);
  }
  return s;
}

describe("the printed table", () => {
  it("is Φ, rounded", () => {
    for (let h = -309; h <= 309; h++) expect(Math.abs(phi(h / 100) - Z.cdf(h / 100)), String(h)).toBeLessThan(0.0008);
  });
  it("is read backwards too", () => {
    expect(zOf(0.95).z).toBe(1.645);
    expect(zOf(0.975).z).toBe(1.96);
    expect(zOf(0.05).z).toBe(-1.645);
    expect(zOf(0.841).z).toBe(1);
    expect(zOf(0.5).z).toBe(0);
  });
});

describe("mean and standard deviation", () => {
  it("of a list, with N under the root", () => {
    const s = sound(measures({ xs: [2, 4, 4, 4, 5, 5, 7, 9] }));
    expect(s.answer).toBe("\\overline x=5,\\quad S=2");
    expect(s.steps.some((x) => x.latex === "\\text{Mo}=4")).toBe(true);
  });
  it("of a table of frequencies, the same as of its list", () => {
    const table = sound(measures({ xs: [6, 7, 8], counts: [1, 2, 1] }));
    expect(table.answer).toBe(measures({ xs: [6, 7, 7, 8] }).answer);
  });
  it("after every value is multiplied and shifted", () => {
    const s = sound(measures({ xs: [2, 4, 4, 4, 5, 5, 7, 9], change: { a: -3, b: 10 } }));
    expect(s.steps.slice(-2).map((x) => x.latex)).toEqual(["\\left(-3\\right)\\cdot 5+10=-5", "3\\cdot 2=6"]);
  });
  it("says when there is no mode, and refuses data that don't fit", () => {
    expect(sound(measures({ xs: [1, 2, 3] })).steps.some((x) => x.text?.includes("אין שכיח"))).toBe(true);
    expect(() => measures({ xs: [1, 2], counts: [1] })).toThrow("אותו מספר");
    expect(() => measures({ xs: [1, 2], counts: [1, 0.5] })).toThrow("שלם");
  });
});

describe("the normal distribution", () => {
  it("below, above and between", () => {
    expect(sound(normal({ ask: "below", mean: 100, sd: 10, x: 110 })).answer).toBe("0.841");
    expect(sound(normal({ ask: "above", mean: 170, sd: 8, x: 180 })).answer).toBe("0.106");
    expect(sound(normal({ ask: "between", mean: 72, sd: 10, x: 62, x2: 82 })).answer).toBe("0.682");
    expect(sound(normal({ ask: "above", mean: 100, sd: 10, x: 120, total: 1000 })).answer).toContain("\\approx 23");
  });
  it("a value, the mean and the standard deviation from a share", () => {
    expect(sound(normal({ ask: "value", mean: 100, sd: 10, p: 0.841 })).answer).toBe("x=110");
    expect(sound(normal({ ask: "valueAbove", mean: 100, sd: 10, p: 0.05 })).answer).toBe("x=116.45");
    expect(sound(normal({ ask: "value", mean: 100, sd: 10, p: 0.159 })).answer).toBe("x=90");
    expect(sound(normal({ ask: "mean", sd: 10, x: 110, p: 0.841 })).answer).toBe("\\overline x=100");
    expect(sound(normal({ ask: "sd", mean: 100, x: 110, p: 0.841 })).answer).toBe("S=10");
    expect(() => normal({ ask: "sd", mean: 100, x: 110, p: 0.2 })).toThrow("לא מתאימים");
  });
  it("agrees with the exact law everywhere", () => {
    for (const x of [-25, -7, 0, 3, 12, 40]) for (const ask of ["below", "above"] as const) sound(normal({ ask, mean: 3, sd: 12, x }));
    for (const p of [0.01, 0.07, 0.2, 0.5, 0.66, 0.9, 0.99]) sound(normal({ ask: "value", mean: -3, sd: 0.5, p }));
  });
});

describe("the regression line", () => {
  it("from points", () => {
    // x̄ = 3, ȳ = 4.2, Σ(x−x̄)(y−ȳ) = 8, Σ(x−x̄)² = 10, Σ(y−ȳ)² = 8.8
    const s = sound(regression({ xs: [1, 2, 3, 4, 5], ys: [2, 4, 5, 4, 6], at: 6 }));
    expect(s.answer).toBe("r\\approx 0.8528,\\quad y=0.8x+1.8,\\quad y(6)=6.6");
    expect(s.steps.some((x) => x.text?.includes("מחוץ לתחום"))).toBe(true);
  });
  it("from the five numbers, also with a negative correlation", () => {
    expect(sound(regression({ summary: { xMean: 10, yMean: 50, sx: 2, sy: 8, r: 0.75 }, at: 12 })).answer).toBe("y=3x+20,\\quad y(12)=56");
    expect(sound(regression({ summary: { xMean: 10, yMean: 50, sx: 2, sy: 8, r: -0.5 } })).answer).toBe("y=-2x+70");
    expect(() => regression({ summary: { xMean: 1, yMean: 1, sx: 1, sy: 1, r: 1.2 } })).toThrow("בין");
  });
});

describe("testing a hypothesis", () => {
  const verdict = (s: Solved4) => sound(s).steps.at(-1)!.text!.startsWith("**דוחים");
  it("one side and two sides can decide differently", () => {
    const data = { mu: 500, sigma: 20, n: 25, mean: 507, alpha: 0.05 };
    expect(verdict(testMean({ ...data, tail: "more" }))).toBe(true); // z = 1.75
    expect(verdict(testMean({ ...data, tail: "other" }))).toBe(false);
    expect(verdict(testMean({ ...data, tail: "less" }))).toBe(false);
    expect(verdict(testMean({ ...data, mean: 490, tail: "less" }))).toBe(true);
  });
  it("uses the values everyone knows", () => {
    const line = (alpha: number, tail: "more" | "other") => testMean({ mu: 0, sigma: 1, n: 4, mean: 1, alpha, tail }).steps.map((x) => x.latex).join();
    expect(line(0.05, "more")).toContain("z>1.645");
    expect(line(0.05, "other")).toContain("|z|>1.96");
    expect(line(0.01, "more")).toContain("z>2.33");
    expect(line(0.01, "other")).toContain("|z|>2.575");
  });
});
