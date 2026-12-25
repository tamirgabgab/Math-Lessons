import { describe, expect, it } from "vitest";
import type { Answer } from "../draw/answers";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { paragraphHtml } from "../para/renderParagraph";
import { anova, anovaAnswers } from "./anova";
import { classes, descriptiveAnswers, histogram, modes, quartiles, summary } from "./descriptive";
import { fitTest, independenceTest, meanTest, power, proportionsTest, proportionTest } from "./hypothesis";
import { meanInterval, proportionInterval, sampleSize, varianceInterval } from "./intervals";
import { chiSquare, fisher, student, Z } from "./laws";
import { MLE_EXAMPLES } from "./mle";
import { fitLine, regressionAnswers, scatter } from "./regression";
import { bracket, lookup, tablePicture } from "./tables";
import { readList, readTable } from "./write";

/** Everything a student can see has to be readable: formulas that render, and no leftovers of code. */
function readable(answers: Answer[]) {
  expect(new Set(answers.map((a) => a.id)).size).toBe(answers.length);
  for (const a of answers) {
    for (const source of [a.answer, a.question ?? ""]) {
      expect(source, a.id).not.toMatch(/NaN|undefined|Infinity|\[object/);
      const blocks = parseParagraph(source);
      for (const latex of mathFragments(blocks)) {
        expect(latex, a.id).not.toMatch(/[֐-׿]|--|\+-|=\s*\\approx/);
        expect(latexToSvg(latex, { fontSize: 20, color: "#000" }).svg, `${a.id}: ${latex}`).not.toContain("merror");
      }
      const text = paragraphHtml(blocks, { fontSize: 20, color: "#000" }).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "");
      expect(text, a.id).not.toMatch(/[$\\]|\*\*/);
    }
  }
}
const text = (answers: Answer[], id: string) => answers.find((a) => a.id === id)!.answer;
const s16 = { n: 16, mean: 50, sd: 8 };

describe("the laws of statistics", () => {
  it("match the printed tables", () => {
    expect(Z.quantile(0.975)).toBeCloseTo(1.96, 3);
    expect(student(9).quantile(0.975)).toBeCloseTo(2.262, 3);
    expect(student(1).quantile(0.975)).toBeCloseTo(12.706, 3);
    expect(student(120).quantile(0.95)).toBeCloseTo(1.658, 3);
    expect(chiSquare(3).quantile(0.95)).toBeCloseTo(7.815, 3);
    expect(chiSquare(20).quantile(0.025)).toBeCloseTo(9.591, 3);
    expect(fisher(2, 12).quantile(0.95)).toBeCloseTo(3.885, 3);
    expect(fisher(5, 10).quantile(0.99)).toBeCloseTo(5.636, 3);
  });
  it.each([Z, student(4), student(7.3), chiSquare(3), chiSquare(12), fisher(3, 9), fisher(8, 20)])("$name: the density adds up to the distribution", (law) => {
    const [a, b] = [law.quantile(0.1), law.quantile(0.9)];
    const n = 20_000;
    let area = 0;
    for (let i = 0; i < n; i++) area += law.pdf(a + ((i + 0.5) * (b - a)) / n) * ((b - a) / n);
    expect(area).toBeCloseTo(0.8, 6);
  });
  it("t squared is F, and Z squared is chi-square", () => {
    expect(student(12).quantile(0.975) ** 2).toBeCloseTo(fisher(1, 12).quantile(0.95), 8);
    expect(Z.quantile(0.975) ** 2).toBeCloseTo(chiSquare(1).quantile(0.95), 8);
  });
});

describe("reading a table", () => {
  it("finds the cell", () => {
    const z = lookup(Z, 0.975);
    expect(z.text).toContain("$z=1.96$");
    expect(z.marked.map(([r, c]) => [z.rows[r], z.columns[c], z.cells[r][c]])).toEqual([["1.9", "0.06", "0.9750"]]);
    expect(lookup(Z, 0.95).marked.map(([r, c]) => lookup(Z, 0.95).cells[r][c])).toEqual(["0.9495", "0.9505"]);
    expect(lookup(Z, 0.95).text).toContain("1.645");
    const t = lookup(student(15), 0.975);
    expect(t.cells[t.marked[0][0]][t.marked[0][1]]).toBe("2.131");
    const f = lookup(fisher(2, 12), 0.95);
    expect(f.cells[f.marked[0][0]][f.marked[0][1]]).toBe("3.89");
  });
  it("always marks a cell, also for unusual levels", () => {
    for (const p of [0.8, 0.9, 0.95, 0.96, 0.975, 0.99, 0.995, 0.9995]) for (const law of [Z, student(1), student(2), student(9.4), student(200), chiSquare(1), chiSquare(40), fisher(1, 1), fisher(3, 60)]) {
      const found = lookup(law, p);
      expect(found.marked.length, `${law.name} ${p}`).toBeGreaterThan(0);
      for (const [r, c] of found.marked) expect(found.cells[r]?.[c]).toBeDefined();
      expect(found.text).not.toMatch(/NaN|undefined/);
      expect(tablePicture(found).length).toBeGreaterThan(20);
    }
  });
  it("bounds a p-value the way a table can", () => {
    expect(bracket(student(15), 2, true)).toBe("0.05<p<0.1");
    expect(bracket(student(15), 9, false)).toBe("p<0.005");
    expect(bracket(chiSquare(3), 1, false)).toBe("p>0.1");
  });
});

describe("confidence intervals", () => {
  it("one mean, with S and with σ", () => {
    const t = meanInterval({ kind: "one", sample: s16 }, 95);
    expect([t.low, t.high]).toEqual([expect.closeTo(45.74, 2), expect.closeTo(54.26, 2)]);
    const z = meanInterval({ kind: "one", sample: s16, sigma: 8 }, 95);
    expect([z.low, z.high]).toEqual([expect.closeTo(46.08, 2), expect.closeTo(53.92, 2)]);
    readable(t.answers);
    readable(z.answers);
  });
  it("two samples: pooled, Welch, known variances and pairs", () => {
    const [a, b] = [{ n: 10, mean: 20, sd: 3 }, { n: 12, mean: 17, sd: 4 }];
    for (const m of [{ kind: "two" as const, a, b }, { kind: "two" as const, a, b, welch: true }, { kind: "two" as const, a, b, sigmas: [3, 4] as [number, number] }, { kind: "paired" as const, sample: { n: 8, mean: -1.5, sd: 2 } }]) readable(meanInterval(m, 90).answers);
    // S_p² = (9·9 + 11·16)/20 = 12.85, t₂₀ = 2.086
    const pooled = meanInterval({ kind: "two", a, b }, 95);
    expect(pooled.high - pooled.low).toBeCloseTo(2 * 2.08596 * Math.sqrt(12.85 * (1 / 10 + 1 / 12)), 4);
  });
  it("proportion, variance and sample size", () => {
    const p = proportionInterval(60, 100, 95);
    expect([p.low, p.high]).toEqual([expect.closeTo(0.504, 3), expect.closeTo(0.696, 3)]);
    readable(p.answers);
    expect(proportionInterval(2, 20, 95).answers[0].verified).toBe(false);
    const v = varianceInterval(10, 2, 95);
    expect([v.low, v.high]).toEqual([expect.closeTo(36 / 19.023, 3), expect.closeTo(36 / 2.7, 2)]);
    readable(v.answers);
    expect(sampleSize({ kind: "share", p: null, E: 0.03 }, 95).n).toBe(1068);
    expect(sampleSize({ kind: "mean", sigma: 15, E: 2 }, 95).n).toBe(217);
    readable(sampleSize({ kind: "share", p: 0.2, E: 0.03 }, 90).answers);
    readable(sampleSize({ kind: "mean", sigma: 15, E: 2 }, 95).answers);
  });
  it("says in Hebrew what is wrong", () => {
    for (const bad of [() => meanInterval({ kind: "one", sample: { n: 1, mean: 3, sd: 2 } }, 95), () => meanInterval({ kind: "one", sample: s16 }, 0.95), () => meanInterval({ kind: "one", sample: s16, sigma: 0 }, 95), () => proportionInterval(0, 10, 95), () => proportionInterval(11, 10, 95), () => varianceInterval(5, -1, 95), () => sampleSize({ kind: "share", p: null, E: 3 }, 95)]) expect(bad).toThrow(/[א-ת]/);
  });
});

describe("hypothesis tests", () => {
  it("the same statistic: rejected with Z and not with t", () => {
    const z = meanTest({ kind: "one", sample: { ...s16, mean: 54 }, sigma: 8 }, 50, "two", 0.05);
    const t = meanTest({ kind: "one", sample: { ...s16, mean: 54 } }, 50, "two", 0.05);
    expect([z.statistic, t.statistic]).toEqual([2, 2]);
    expect([z.p, z.reject]).toEqual([expect.closeTo(0.0455, 4), true]);
    expect([t.p, t.reject]).toEqual([expect.closeTo(0.0639, 4), false]);
  });
  it("the region and the p-value always agree", () => {
    for (const side of ["two", "right", "left"] as const) for (const mean of [44, 47.5, 49.9, 50, 52, 53.5, 58]) for (const alpha of [0.01, 0.05, 0.1]) for (const mu0 of [50, 0, -3]) {
      const t = meanTest({ kind: "one", sample: { ...s16, mean } }, mu0, side, alpha);
      expect(t.reject, `${side} ${mean} ${alpha}`).toBe(t.p < alpha);
    }
  });
  it("every report can be read", () => {
    const [a, b] = [{ n: 10, mean: 20, sd: 3 }, { n: 12, mean: 17, sd: 4 }];
    for (const side of ["two", "right", "left"] as const) {
      for (const report of [
        meanTest({ kind: "one", sample: { ...s16, mean: -4 } }, -3, side, 0.05),
        meanTest({ kind: "one", sample: s16, sigma: 10 }, 47, side, 0.05, 52),
        meanTest({ kind: "two", a, b }, 0, side, 0.05), meanTest({ kind: "two", a, b, welch: true }, 1, side, 0.01),
        meanTest({ kind: "two", a, b, sigmas: [3, 4] }, 0, side, 0.05), meanTest({ kind: "paired", sample: { n: 8, mean: 1.5, sd: 2 } }, 0, side, 0.05),
        proportionTest(60, 100, 0.5, side, 0.05), proportionsTest([45, 100], [30, 90], side, 0.05),
      ]) {
        readable(report.answers);
        expect(report.picture.length).toBeGreaterThan(3);
      }
    }
    readable(fitTest([12, 8, 11, 9, 14, 6], [1, 1, 1, 1, 1, 1], 0, 0.05).answers);
    readable(independenceTest([[20, 30, 10], [30, 20, 40]], 0.05).answers);
  }, 30_000); // hundreds of formulas
  it("two samples: pairs are not independent samples", () => {
    const [before, after] = [[10, 14, 12, 18, 16], [11, 15.5, 13, 19.5, 17]];
    const d = after.map((x, i) => x - before[i]);
    expect(meanTest({ kind: "paired", sample: summary(d) }, 0, "right", 0.05).reject).toBe(true);
    expect(meanTest({ kind: "two", a: summary(after), b: summary(before) }, 0, "right", 0.05).reject).toBe(false);
  });
  it("Welch", () => {
    const t = meanTest({ kind: "two", a: { n: 10, mean: 20, sd: 3 }, b: { n: 12, mean: 17, sd: 4 }, welch: true }, 0, "two", 0.05);
    // u = 0.9, v = 4/3
    expect(t.law.df[0]).toBeCloseTo((0.9 + 4 / 3) ** 2 / (0.81 / 9 + 16 / 9 / 11), 10);
    expect(t.statistic).toBeCloseTo(3 / Math.sqrt(0.9 + 4 / 3), 10);
  });
  it("proportions and chi-square", () => {
    expect(proportionTest(60, 100, 0.5, "right", 0.05)).toMatchObject({ statistic: expect.closeTo(2, 10), reject: true });
    const [k, z] = [[[45, 55], [30, 60]], proportionsTest([45, 100], [30, 90], "two", 0.05)];
    // for a 2×2 table the two tests are the same one
    const chi = independenceTest(k, 0.05);
    expect(chi.statistic).toBeCloseTo(z.statistic ** 2, 10);
    expect(chi.p).toBeCloseTo(z.p, 8);
    expect(fitTest([10, 20, 30], [1, 1, 1], 0, 0.05).statistic).toBeCloseTo(10, 10);
    expect(fitTest([10, 20, 30], [0.2, 0.3, 0.5], 1, 0.05).law.df).toEqual([1]);
    expect(fitTest([1, 2, 3], [1, 1, 1], 0, 0.05).answers[1].verified).toBe(false);
  });
  it("power", () => {
    // one-sided, δ = 5, σ/√n = 2: β = Φ(1.645 − 2.5)
    expect(power(50, 55, 2, "right", 0.05).beta).toBeCloseTo(0.1962, 3);
    for (const side of ["two", "right", "left"] as const) expect(1 - power(50, 50, 2, side, 0.05).beta).toBeCloseTo(0.05, 8);
    const t = meanTest({ kind: "one", sample: s16, sigma: 8 }, 50, "right", 0.05, 45);
    expect(t.answers.find((a) => a.id === "beta")!.verified).toBe(false);
  });
  it("says in Hebrew what is wrong", () => {
    for (const bad of [() => meanTest({ kind: "one", sample: s16 }, 50, "two", 5), () => proportionTest(3, 10, 1, "two", 0.05), () => fitTest([1, 2], [1, 1, 1], 0, 0.05), () => fitTest([1.5, 2], [1, 1], 0, 0.05), () => independenceTest([[1, 2], [3]], 0.05), () => independenceTest([[0, 0], [3, 2]], 0.05), () => proportionsTest([0, 5], [0, 5], "two", 0.05)]) expect(bad).toThrow(/[א-ת]/);
  });
});

describe("data", () => {
  it("measures", () => {
    expect(summary([2, 4, 4, 6])).toEqual({ n: 4, mean: 4, sd: expect.closeTo(Math.sqrt(8 / 3), 10) });
    expect(quartiles([1, 2, 3, 4, 5, 6, 7])).toEqual([2, 6]);
    expect(modes([1, 2, 2, 3, 3])).toEqual([2, 3]);
    expect(modes([1, 2])).toEqual([]);
    readable(descriptiveAnswers([4, 7, -5, 8, 6, 6, 9, 3, 12]));
    readable(descriptiveAnswers([0.1, 0.2, 0.3, 0.4]));
  });
  it("the histogram counts every value once", () => {
    for (const xs of [[1, 2, 3, 4, 5], [0.1, 0.2, 0.3, 0.3], [5, 5, 5], [-3, 0, 12.5, 100]]) {
      expect(classes(xs, 5).counts.reduce((a, b) => a + b)).toBe(xs.length);
      expect(histogram(xs, 5).length).toBeGreaterThan(2);
    }
  });
  it("regression", () => {
    const f = fitLine([1, 2, 3, 4], [2, 3, 5, 6]);
    expect([f.b1, f.b0, f.r2]).toEqual([expect.closeTo(1.4, 10), expect.closeTo(0.5, 10), expect.closeTo(0.98, 10)]);
    readable(regressionAnswers([1, 2, 3, 4], [2, 3, 5, 6], 0.05, 9));
    readable(regressionAnswers([1, 2, 3, 4], [6, 5, 3.5, -1], 0.05, 2));
    readable(regressionAnswers([1, 2, 3], [2, 4, 6], 0.05, null));
    expect(scatter([1, 2, 3, 4], [2, 3, 5, 6]).length).toBeGreaterThan(10);
    expect(() => fitLine([2, 2, 2], [1, 2, 3])).toThrow(/[א-ת]/);
  });
  it("analysis of variance", () => {
    const groups = [[6, 8, 4, 5, 3], [8, 12, 9, 11, 6], [13, 9, 11, 8, 7]];
    const a = anova(groups);
    expect([a.ssb, a.ssw]).toEqual([expect.closeTo(59.2, 10), expect.closeTo(60.8, 10)]);
    expect(a.law.df).toEqual([2, 12]);
    expect(a.ssb + a.ssw).toBeCloseTo(summary(groups.flat()).sd ** 2 * 14, 8);
    readable(anovaAnswers(groups, 0.05).answers);
    const two = [groups[0], groups[1]];
    expect(anova(two).f).toBeCloseTo(meanTest({ kind: "two", a: summary(two[0]), b: summary(two[1]) }, 0, "two", 0.05).statistic ** 2, 8);
    readable(anovaAnswers(two, 0.05).answers);
  });
  it("reads what is pasted from Excel", () => {
    expect(readTable("גובה\tמשקל\n170\t65\n180\t80,5\n", "columns")).toEqual({ titles: ["גובה", "משקל"], groups: [[170, 180], [65, 80.5]] });
    expect(readTable("1\t4\n2\t\n3\t6", "columns").groups).toEqual([[1, 2, 3], [4, 6]]);
    expect(readTable("20 30\n40 50", "rows").groups).toEqual([[20, 30], [40, 50]]);
    expect(readList("1, 2;3\n4.5")).toEqual([1, 2, 3, 4.5]);
    expect(() => readList("1 א")).toThrow(/[א-ת]/);
    expect(() => readTable("1 2\n3 x", "columns")).toThrow(/[א-ת]/);
  });
});

describe("maximum likelihood", () => {
  /** ln L of each example. The estimate must beat its neighbours. */
  const LOG: Record<string, (x: number, t: number) => number> = {
    bernoulli: (x, p) => (x ? Math.log(p) : Math.log(1 - p)), poisson: (x, l) => x * Math.log(l) - l, geometric: (x, p) => (x - 1) * Math.log(1 - p) + Math.log(p),
    exponential: (x, l) => Math.log(l) - l * x, uniform: (x, t) => (x <= t ? -Math.log(t) : -Infinity), power: (x, t) => Math.log(t) + (t - 1) * Math.log(x),
  };
  it.each(MLE_EXAMPLES)("$title", (example) => {
    const xs = readList(example.sample);
    example.check(xs);
    const steps = example.steps(xs);
    readable(steps);
    const log = LOG[example.id];
    if (!log) return;
    const shown = Number(/(?:=|\\approx )(-?[\d.]+)\$\$$/.exec(text(steps, "value"))![1]);
    const L = (t: number) => xs.reduce((s, x) => s + log(x, t), 0);
    expect(L(shown * 1.0002)).toBeGreaterThan(L(shown * 1.02));
    expect(L(shown * 1.0002)).toBeGreaterThan(L(shown * 0.98));
  });
  it("refuses a sample that can't come from the law", () => {
    const bad: Record<string, number[]> = { bernoulli: [0, 2], poisson: [1.5], geometric: [0, 1], exponential: [-1], normal: [3, 3], uniform: [-1, 2], power: [0.5, 1.2] };
    for (const e of MLE_EXAMPLES) expect(() => e.check(bad[e.id]), e.id).toThrow(/[א-ת]/);
  });
});
