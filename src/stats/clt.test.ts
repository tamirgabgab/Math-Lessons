import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { quad } from "../analysis/quadrature";
import { clt, cltGrowth, cltPicture, sumLaw } from "./clt";
import { FAMILIES, FAMILY_IDS } from "./distributions";

describe("the law of a sum", () => {
  it("matches known values", () => {
    expect(sumLaw("discrete-uniform", [1, 6], 2).pdf(7)).toBeCloseTo(1 / 6, 12);
    expect(sumLaw("discrete-uniform", [1, 6], 3).cdf(5)).toBeCloseTo(10 / 216, 12);
    expect(sumLaw("uniform", [0, 1], 2).pdf(1)).toBeCloseTo(1, 12);
    expect(sumLaw("uniform", [0, 1], 3).cdf(1)).toBeCloseTo(1 / 6, 12);
  });
  it.each([[12], [13], [40]])("%i uniforms: the area, the variance and the derivative of the cdf", (n) => {
    const s = sumLaw("uniform", [2, 5], n);
    expect(quad(s.pdf, 2 * n, 5 * n)).toBeCloseTo(1, 8);
    expect(quad((x) => (x - s.mean) ** 2 * s.pdf(x), 2 * n, 5 * n) / s.variance).toBeCloseTo(1, 7);
    const x = s.mean + 1.3;
    expect((s.cdf(x + 1e-4) - s.cdf(x - 1e-4)) / 2e-4).toBeCloseTo(s.pdf(x), 6);
  });
  it("the two uniform formulas meet", () => {
    const [a, b, c] = [11, 12, 13].map((n) => sumLaw("uniform", [0, 1], n));
    const z = (s: typeof a) => s.cdf(s.mean + Math.sqrt(s.variance));
    expect(Math.abs(z(a) - 2 * z(b) + z(c))).toBeLessThan(1e-4);
  });
});

describe("the central limit theorem tool", () => {
  it("binomial with a continuity correction", () => {
    const r = clt({ id: "bernoulli", values: [0.5], n: 100, scale: "sum", kind: "ge", a: 60, b: 0 });
    expect(r.exact).toBeCloseTo(0.02844, 5);
    expect(r.approx).toBeCloseTo(0.02872, 5);
    // the same event through the mean
    const m = clt({ id: "bernoulli", values: [0.5], n: 100, scale: "mean", kind: "ge", a: 0.6, b: 0 });
    expect(m.exact).toBeCloseTo(r.exact, 12);
  });
  it("every family draws and explains", () => {
    for (const id of FAMILY_IDS) {
      const values = FAMILIES[id].params.map((p) => Number(p.initial));
      const law = sumLaw(id, values, 4);
      for (const kind of ["le", "ge", "between"] as const) {
        const r = clt({ id, values, n: 4, scale: kind === "ge" ? "mean" : "sum", kind, a: kind === "ge" ? law.mean / 4 : Math.round(law.mean), b: Math.round(law.mean) + 1 });
        expect(r.exact, id).toBeGreaterThan(0);
        expect(r.exact, id).toBeLessThanOrEqual(1);
        for (const { answer, question } of r.answers) {
          expect(answer).not.toMatch(/NaN|undefined|Infinity/);
          for (const latex of mathFragments(parseParagraph(`${answer}\n${question ?? ""}`))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
        }
      }
      expect(JSON.stringify(cltPicture(law, 4, "mean")).replace(/"roundness":null/g, ""), id).not.toMatch(/null|NaN/);
    }
    expect(cltGrowth("exponential", [1], "mean").length).toBeGreaterThan(20);
    expect(() => sumLaw("poisson", [3], 0)).toThrow(/שלם/);
  });
});
