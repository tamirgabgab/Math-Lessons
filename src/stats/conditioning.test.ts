import { describe, expect, it } from "vitest";
import { rat } from "../linalg/field";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { randomSum, SECOND, twoStages, untilOut, untilPattern, writer, type Second, type Told } from "./conditioning";
import { FAMILIES, FAMILY_IDS, type FamilyId } from "./distributions";

const w = writer(true);
const law = (id: FamilyId, ...v: number[]) => FAMILIES[id].make(v, w.show);
function good(t: Told) {
  for (const x of [t.told, ...t.steps.flatMap((s) => [s.text ?? "", s.why ?? "", s.latex ? `$${s.latex}$` : ""]), ...t.answers.flatMap((a) => [a.answer, a.question ?? ""])]) {
    expect(x).not.toMatch(/undefined|NaN|\[object|\+-|--/);
    for (const latex of mathFragments(parseParagraph(x))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  }
  for (const a of t.answers) expect(a.verified, a.id).toBe(true);
  return (id: string) => t.answers.find((a) => a.id === id)!.answer;
}

describe("a sum of a random number of terms", () => {
  it("by means and variances, and by laws", () => {
    const get = good(randomSum(law("poisson", 20), { mean: 50, variance: 100 }, w));
    expect(get("mean")).toContain("=1000$");
    expect(get("variance")).toContain("=52000$");
    good(randomSum(law("geometric", 0.25), law("exponential", 2), w));
    good(randomSum(law("binomial", 5, 0.3), law("normal", -2, 3), writer(false)));
    good(randomSum({ mean: 3, variance: 0 }, law("discrete-uniform", 1, 6), w));
  });
  it("N has to be able to count", () => {
    expect(() => randomSum(law("normal", 3, 1), law("normal", 0, 1), w)).toThrow("מספר המחוברים");
    expect(() => randomSum(law("discrete-uniform", -1, 3), law("normal", 0, 1), w)).toThrow("מספר המחוברים");
    expect(() => randomSum({ mean: 3, variance: -1 }, law("normal", 0, 1), w)).toThrow("שונות");
  });
});

describe("two stages", () => {
  it("a die and then as many coins, as in the card", () => {
    const get = good(twoStages(law("discrete-uniform", 1, 6), "binomial", 0.5, w));
    expect(get("mean")).toContain(String.raw`\frac{7}{4}`);
    expect(get("variance")).toContain(String.raw`\frac{77}{48}`);
  });
  it("every second law with every first one: solved and checked, or a reason", () => {
    let solved = 0;
    for (const id of FAMILY_IDS) for (const second of Object.keys(SECOND) as Second[]) {
      const X = FAMILIES[id].make(FAMILIES[id].params.map((p) => Number(p.initial)), w.show);
      try {
        good(twoStages(X, second, 0.5, w));
        solved++;
      } catch (e) {
        expect((e as Error).message, `${id} ${second}`).toMatch(/^כאן /);
      }
    }
    expect(solved).toBeGreaterThan(35);
    expect(() => twoStages(law("poisson", 2), "exponential", 0, w)).toThrow("תמיד חיובי");
  });
  it("the means and variances of the second laws are the ones of the distributions", () => {
    const same: [Second, FamilyId, (x: number, k: number) => number[]][] = [
      ["binomial", "binomial", (x, k) => [x, k]], ["poisson", "poisson", (x, k) => [k * x]], ["uniform", "uniform", (x) => [0, x]],
      ["discrete", "discrete-uniform", (x) => [1, x]], ["exponential", "exponential", (x) => [1 / x]], ["normal", "normal", (x, k) => [x, k]],
    ];
    for (const [second, id, values] of same) for (const x of [1, 2, 7]) {
      const [d, [a, b], [c0, c1, c2]] = [law(id, ...values(x, 0.3)), SECOND[second].mean(0.3), SECOND[second].variance(0.3)];
      expect(a + b * x, second).toBeCloseTo(d.mean, 9);
      expect(c0 + c1 * x + c2 * x * x, second).toBeCloseTo(d.variance, 9);
    }
  });
  it("says what is wrong with the number", () => {
    expect(() => twoStages(law("poisson", 2), "binomial", 2, w)).toThrow("בין 0 ל-1");
    expect(() => twoStages(law("poisson", 2), "normal", 0, w)).toThrow("חיובי");
  });
});

describe("the first step", () => {
  it("a sequence of successes and failures", () => {
    const value = (s: string, p = rat(1n, 2n)) => good(untilPattern(s, p))("expected");
    expect(value("1", rat(1n, 6n))).toBe("$E_{0}=6$");
    expect(value("11")).toBe("$E_{0}=6$");
    expect(value("10")).toBe("$E_{0}=4$");
    expect(value("101")).toBe("$E_{0}=10$");
    expect(value("0", rat(1n, 4n))).toContain(String.raw`\frac{4}{3}`);
    expect(value("11", rat(1n))).toBe("$E_{0}=2$");
    for (let n = 1; n <= 5; n++) for (let k = 0; k < 2 ** n; k++) expect(untilPattern(k.toString(2).padStart(n, "0"), rat(2n, 5n)).answers[0].verified).toBe(true);
  });
  it("doors that lead back", () => {
    const third = rat(1n, 3n);
    expect(good(untilOut([{ p: third, time: rat(2n), back: false }, { p: third, time: rat(3n), back: true }, { p: third, time: rat(5n), back: true }]))("expected")).toBe("$E=10$");
    expect(good(untilOut([{ p: rat(1n), time: rat(7n), back: false }]))("expected")).toBe("$E=7$");
  });
  it("says what is wrong", () => {
    expect(() => untilPattern("12", rat(1n, 2n))).toThrow("1 להצלחה");
    expect(() => untilPattern("10", rat(1n))).toThrow("בין 0 ל-1");
    expect(() => untilOut([{ p: rat(1n, 2n), time: rat(1n), back: false }])).toThrow("1/2 ולא 1");
    expect(() => untilOut([{ p: rat(1n), time: rat(1n), back: true }])).toThrow("לא נגמר");
  });
});
