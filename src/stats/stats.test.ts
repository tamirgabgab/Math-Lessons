import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { choose, count, factorial, showCount, type CountInput } from "./counting";
import { conditionalProbability, eventProbability, FAMILIES, FAMILY_IDS, probabilityOf, show4, type FamilyId } from "./distributions";
import { isFound, START, type Found, type Question } from "./identify";
import { gammaP, lnGamma, normalCdf } from "./special";

const make = (id: FamilyId, ...values: number[]) => FAMILIES[id].make(values, String);

describe("special functions", () => {
  it("match known values", () => {
    expect(Math.exp(lnGamma(0.5))).toBeCloseTo(Math.sqrt(Math.PI), 12);
    expect(Math.exp(lnGamma(6))).toBeCloseTo(120, 9);
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021048517795, 12);
    expect(normalCdf(-3)).toBeCloseTo(0.0013498980316300933, 12);
    expect(gammaP(3, 2)).toBeCloseTo(1 - Math.exp(-2) * (1 + 2 + 2), 12);
  });
});

describe("distributions", () => {
  const samples: [FamilyId, number[]][] = [
    ["bernoulli", [0.3]], ["discrete-uniform", [1, 6]], ["binomial", [10, 0.3]], ["geometric", [0.2]], ["negative-binomial", [3, 0.4]],
    ["hypergeometric", [20, 5, 4]], ["poisson", [3]], ["uniform", [-1, 4]], ["exponential", [0.5]], ["normal", [100, 15]], ["gamma", [2.5, 0.5]],
  ];

  it("covers every family", () => expect(samples.map((s) => s[0]).sort()).toEqual([...FAMILY_IDS].sort()));

  it.each(samples)("%s: total 1, and the mean and variance agree with the law", (id, values) => {
    const d = make(id, ...values);
    let [total, m1, m2] = [0, 0, 0];
    if (d.kind === "discrete") {
      for (let k = d.support[0]; k <= Math.min(d.support[1], 400); k++) {
        const p = d.pdf(k);
        total += p;
        m1 += k * p;
        m2 += k * k * p;
      }
    } else {
      const [a, b] = [d.quantile(1e-13), d.quantile(1 - 1e-13)];
      const n = 200_000;
      const h = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const x = a + (i + 0.5) * h;
        const p = d.pdf(x) * h;
        total += p;
        m1 += x * p;
        m2 += x * x * p;
      }
    }
    expect(total).toBeCloseTo(1, 6);
    expect(m1 / d.mean).toBeCloseTo(1, 5);
    expect((m2 - m1 * m1) / d.variance).toBeCloseTo(1, 4);
    // the quantile undoes the cdf
    const x = d.quantile(0.7);
    expect(d.cdf(x)).toBeGreaterThanOrEqual(0.7 - 1e-9);
    if (d.kind === "continuous") expect(d.cdf(x)).toBeCloseTo(0.7, 9);
  });

  it.each(samples)("%s: every formula renders", (id, values) => {
    const { latex } = make(id, ...values);
    for (const s of [latex.name, latex.law, latex.mean, latex.variance, latex.mgf, latex.at?.(4) ?? "", latex.cdf?.("x") ?? ""]) {
      expect(() => latexToSvg(s || "0", { fontSize: 20, color: "#000" }), s).not.toThrow();
    }
  });

  it("the acceptance numbers of the plan", () => {
    expect(make("hypergeometric", 20, 5, 4).pdf(0)).toBeCloseTo(0.2817, 4);
    const b = make("binomial", 100, 0.5);
    expect(eventProbability(b, { kind: "ge", a: 60 })).toBeCloseTo(0.0284, 4);
    expect(1 - normalCdf((59.5 - 50) / 5)).toBeCloseTo(0.0287, 4);
    expect(make("normal", 0, 1).quantile(0.975)).toBeCloseTo(1.96, 3);
  });

  it("events, and lack of memory", () => {
    const g = make("geometric", 0.2);
    expect(conditionalProbability(g, { kind: "ge", a: 8 }, { kind: "ge", a: 6 })!.value).toBeCloseTo(eventProbability(g, { kind: "ge", a: 3 }), 12);
    const e = make("exponential", 0.5);
    expect(conditionalProbability(e, { kind: "ge", a: 5 }, { kind: "ge", a: 3 })!.value).toBeCloseTo(Math.exp(-1), 12);
    expect(probabilityOf(make("discrete-uniform", 1, 6), 2, 4)).toBeCloseTo(0.5, 12);
    expect(conditionalProbability(make("poisson", 2), { kind: "eq", a: 0 }, { kind: "le", a: -1 })).toBeNull();
  });

  it("says in Hebrew what is wrong with a parameter", () => {
    expect(() => make("binomial", 10, 1.2)).toThrow(/בין 0 ל-1/);
    expect(() => make("hypergeometric", 20, 25, 4)).toThrow(/D/);
    expect(show4(0.0000032)).toBe("3.2 \\cdot 10^{-6}");
  });
});

describe("identification", () => {
  it("reaches every family", () => {
    const found = new Set<string>();
    const walk = (x: Question | Found): void => (isFound(x) ? void found.add(x.family) : x.options.forEach((o) => walk(o.next)));
    walk(START);
    expect([...found].sort()).toEqual([...FAMILY_IDS].sort());
  });
});

describe("counting", () => {
  const base: CountInput = { mode: "choose", n: 5, k: 3, order: false, repeats: false, groups: [], filled: false };
  const value = (patch: Partial<CountInput>) => Number(count({ ...base, ...patch }).value);

  it("agrees with listing all choices", () => {
    const all: number[][] = [];
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) for (let c = 0; c < 5; c++) all.push([a, b, c]);
    const distinct = all.filter((x) => new Set(x).size === 3);
    const sets = (xs: number[][]) => new Set(xs.map((x) => [...x].sort().join())).size;
    expect(value({ order: true, repeats: true })).toBe(all.length);
    expect(value({ order: true })).toBe(distinct.length);
    expect(value({ repeats: true })).toBe(sets(all));
    expect(value({})).toBe(sets(distinct));
  });

  it("identical items, circles and boxes", () => {
    expect(value({ mode: "identical", groups: [4, 4, 2, 1] })).toBe(34650);
    expect(value({ mode: "circle", n: 6 })).toBe(120);
    expect(value({ mode: "boxes", n: 3, k: 10 })).toBe(66);
    expect(value({ mode: "boxes", n: 3, k: 10, filled: true })).toBe(36);
    expect(value({ mode: "boxes", n: 3, k: 2, filled: true })).toBe(0);
    expect(choose(5, 7)).toBe(0n);
    expect(showCount(factorial(5) * choose(6, 3) * factorial(3))).toBe("14{,}400");
    expect(showCount(factorial(30))).toBe("2.652 \\cdot 10^{32}");
  });
});
