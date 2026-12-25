import { describe, expect, it } from "vitest";
import { quad } from "../analysis/quadrature";
import { bound, bounds, LAWS } from "./bounds";
import { cobweb, fixedPoints, goesTo, orbit } from "./cobweb";
import { fieldsOf } from "./edit";
import { areaFrom, ftc, slopes } from "./ftc";
import { drawSim, SIMS } from "./index";
import { compareSums, integralTest, verdicts } from "./integralTest";
import { inverse, oneToOne } from "./inverse";
import { bisect, continuous, ivt } from "./ivt";
import { compile } from "./plane";
import { compare, poissonLimit, poissonPmf, seen } from "./poissonLimit";
import { lastOutside, sequence, termOf } from "./sequence";
import { PAIRS, sumSim } from "./sum";
import type { Sim, SimId, SimState } from "./types";
import { deltaAt, isUniform } from "./uniform";

const r = String.raw;
const facts = <S extends SimState>(sim: Sim<S>, s: Partial<S> = {}) => Object.fromEntries(sim.draw({ ...sim.initial, ...s }, () => true).facts.map((f) => [f.id, f.value]));
const NEW: SimId[] = ["ivt", "ftc", "uniform", "inverse", "cobweb", "sequence", "integral-test", "bounds", "sum"];

describe("examples", () => {
  it("draw and play from beginning to end, and one of them is a counterexample", () => {
    for (const id of NEW) {
      const sim = SIMS[id];
      const pick = sim.controls(sim.initial)[0];
      if (pick.kind !== "choice") throw new Error(`${id}: examples expected`);
      expect(pick.value, id).toBe("0");
      expect(pick.options.some(([, title]) => title.startsWith("נגדית")), id).toBe(true);
      for (const [value, title] of pick.options) {
        const chosen = pick.set(value);
        const again = sim.controls(chosen)[0];
        expect(again.kind === "choice" && again.value, `${id} ${title}`).toBe(value);
        let s = sim.start?.(chosen) ?? chosen;
        let ended = false;
        for (let i = 0; i < 900 && !ended; i++) {
          if (i % 40 === 0) check(id, title, s);
          ({ state: s, done: ended } = sim.step(s, 0.05));
        }
        check(id, title, s);
        expect(ended, `${id} ${title} ends`).toBe(true);
        // and it can be played again
        expect(sim.step(sim.start?.(s) ?? s, 0.01).done, `${id} ${title} again`).toBe(false);
      }
    }
  });
  function check(id: SimId, title: string, s: SimState) {
    const v = drawSim(id, s, ["*"]).view;
    expect(v.svg, `${id} ${title}`).not.toMatch(/NaN|undefined|Infinity/);
    expect(v.svg.length, `${id} ${title}`).toBeGreaterThan(200);
    for (const f of v.facts) expect(f.value, `${id} ${title} ${f.id}`).not.toMatch(/NaN|undefined|Infinity/);
    for (const h of v.handles) expect(h.x >= 0 && h.x <= 640 && h.y >= 0 && h.y <= 380, `${id} ${title} ${h.id} ${h.x} ${h.y}`).toBe(true);
  }
  it("can be dragged by every handle to every place", () => {
    for (const id of NEW) {
      const sim = SIMS[id];
      const pick = sim.controls(sim.initial)[0];
      if (pick.kind !== "choice") continue;
      for (const [value, title] of pick.options) {
        const s = pick.set(value);
        for (const h of sim.draw(s, () => true).handles) for (const [x, y] of [[0, 0], [640, 380], [320, 190], [100, 300], [610, 20]]) check(id, `${title} ${h.id}`, sim.drag(s, h.id, x, y));
      }
    }
  });
});

describe("intermediate value", () => {
  it("halves towards a solution", () => {
    const f = compile("x^3-x-1").f;
    const [lo, hi] = bisect(f, 0, 2, 0, 20)!;
    expect(hi - lo).toBeCloseTo(2 / 2 ** 20);
    expect(f((lo + hi) / 2)).toBeCloseTo(0, 4);
    expect(bisect(f, 0, 1, 0, 5)).toBeNull();
    expect(bisect((x) => x, -1, 1, 0, 3)).toEqual([0, 0]);
  });
  it("tells a jump from a solution", () => {
    expect(ivt.draw({ ...ivt.initial, latex: r`\frac{1}{x}`, a: -1, b: 2 }, () => true).note).toMatch(/לא לפתרון/);
    expect(ivt.draw({ ...ivt.initial, y: 50 }, () => true).note).toMatch(/לא נמצא בין/);
    expect(continuous("a", compile(r`\sqrt{x}`).f, 0, 2)).toBe(true);
    expect(continuous("b", compile(r`\frac{\left|x\right|}{x}`).f, -1.03, 2)).toBe(false);
    expect(continuous("c", compile(r`\left|x\right|`).f, -1.03, 2)).toBe(true);
  });
});

describe("fundamental theorem", () => {
  const area = (latex: string, a: number, left: number, right: number) => areaFrom({ latex, a, left, right })!;
  it("collects the integral, to both sides", () => {
    const { F } = area(r`\cos x`, 0, -1, 7);
    for (const x of [-0.7, 0, 0.4, 3, 6.9]) expect(F(x)).toBeCloseTo(Math.sin(x), 8);
    const [l, r2] = slopes(F, 2);
    expect(l).toBeCloseTo(Math.cos(2), 3);
    expect(r2).toBeCloseTo(Math.cos(2), 3);
  });
  it("stops where the function isn't bounded or isn't defined", () => {
    const one = area(r`\frac{1}{x}`, 1, -1, 3);
    expect(one.F(Math.E)).toBeCloseTo(1, 6);
    expect(one.from).toBeGreaterThanOrEqual(0);
    expect(one.F(-0.5)).toBeNaN();
    expect(area(r`\sqrt{x}`, 1, -1, 3).F(0.2)).toBeCloseTo((2 / 3) * (0.2 ** 1.5 - 1), 4);
    expect(ftc.draw({ ...ftc.initial, latex: r`\ln x`, a: -0.5 }, () => true).note).toBeTruthy();
  });
  it("has a corner at a jump, and nowhere else", () => {
    const step = { latex: r`\frac{\left|x\right|}{x}+1`, a: -2, left: -2.5, right: 2.5 };
    expect(facts(ftc, { ...step, x: 0 }).slope).toBe("לא קיים");
    expect(facts(ftc, { ...step, x: 1 })).toMatchObject({ slope: "2", F: "2" });
  });
});

describe("uniform continuity", () => {
  it("finds the largest δ at a point", () => {
    expect(deltaAt(Math.sqrt, 0, 0.5, 0, 4)).toBeCloseTo(0.25, 6);
    expect(deltaAt((x) => 1 / x, 1, 0.5, 0, 3)).toBeCloseTo(1 / 3, 6);
    expect(deltaAt((x) => 1 / x, 0.01, 0.5, 0, 3)).toBeCloseTo(0.01 - 1 / 100.5, 8);
    expect(deltaAt((x) => x * x, 10, 1, 0, Infinity)).toBeCloseTo(Math.sqrt(101) - 10, 6);
  });
  it("is decided by the ends, not by the picture", () => {
    const on = (latex: string, left: number, right: number, ray = false) => isUniform({ latex, left, right, ray });
    expect(on(r`\sqrt{x}`, 0, 4)).toBe(true);
    expect(on(r`\sqrt{x}`, 0, 4, true)).toBe(true);
    expect(on("x^2", 0, 3)).toBe(true);
    expect(on("x^2", 0, 3, true)).toBe(false);
    expect(on(r`\frac{1}{x}`, 0, 3)).toBe(false);
    expect(on(r`\frac{1}{x}`, 1, 3, true)).toBe(true);
    expect(on(r`\sin\left(\frac{1}{x}\right)`, 0, 1)).toBe(false);
    expect(on(r`\frac{1}{x-10}`, 0, 5, true)).toBeNull();
    expect(on(r`\frac{1}{x-1}`, 0, 5)).not.toBe(true);
  });
});

it("the inverse has the reciprocal slope, and needs a one to one function", () => {
  expect(facts(inverse, { latex: "x^2", a: 0, b: 2, x: 2, left: -1, right: 4 })).toMatchObject({ slope: "4", inverse: "1/4", one: "כן" });
  expect(facts(inverse, { latex: "x^3", a: -1, b: 1, x: 0 }).inverse).toMatch(/אנכי/);
  const c = compile("x^2");
  expect(oneToOne("x^2", c, -1, 2)).toBe(false);
  expect(oneToOne("x^2", c, 0, 2)).toBe(true);
  expect(oneToOne(r`\frac{1}{x}`, compile(r`\frac{1}{x}`), -1, 2)).toBeNull();
  expect(facts(inverse, { latex: "x^2", a: -1.5, b: 2 })).not.toHaveProperty("inverse");
});

describe("sequences", () => {
  it("follows the rule and finds where it stands still", () => {
    expect(orbit((x) => x * x, 2, 3)).toEqual([2, 4, 16, 256]);
    expect(fixedPoints((x) => x * x, -0.2, 4)).toEqual([0, 1]);
    expect(fixedPoints(Math.cos, 0, 2)[0]).toBeCloseTo(0.739085, 6);
    // 1/x jumps over the line y = x at 0 without meeting it
    expect(fixedPoints((x) => 1 / x, -2, 2)).toEqual([expect.closeTo(-1), expect.closeTo(1)]);
  });
  it("doesn't call a solution of L = f(L) a limit", () => {
    expect(goesTo({ latex: "x^2", first: 1.1 })).toBeNull();
    expect(goesTo({ latex: "x^2", first: 0.9 })).toBeCloseTo(0);
    expect(goesTo({ latex: r`3.2x\left(1-x\right)`, first: 0.15 })).toBeNull();
    expect(facts(cobweb).limit).toContain("2");
  });
  it("finds N and the partial limits", () => {
    const t = termOf(r`\frac{2n+1}{n+3}`);
    // 5 / (n + 3) < 0.5 from n = 8 on
    expect(lastOutside(t.values, 2, 0.5, "all")).toBe(7);
    expect(termOf(r`(-1)^n\left(1+\frac{1}{n}\right)`).limits).toMatchObject({ all: "none", even: expect.closeTo(1), odd: expect.closeTo(-1) });
    expect(termOf(r`\sin n`).limits).toMatchObject({ all: "none", even: "none", odd: "none" });
    expect(termOf(r`\sqrt{n}`).limits.all).toBe(Infinity);
    expect(facts(sequence, { latex: r`(-1)^n\left(1+\frac{1}{n}\right)`, pick: "even", eps: 0.1 })).toMatchObject({ limit: "1", N: "10" });
  });
});

describe("integral test", () => {
  it("compares the sum with the area on the right side", () => {
    for (const latex of [r`\frac{1}{x}`, r`\frac{1}{x^2}`, r`\frac{1}{\sqrt{x}}`]) for (const n of [1, 5, 40]) {
      const above = compareSums({ latex, n, side: "above" });
      expect(above.sum).toBeGreaterThan(above.area);
      const below = compareSums({ latex, n, side: "below" });
      expect(below.sum - compile(latex).f(1)).toBeLessThanOrEqual(below.area + 1e-12);
    }
    expect(compareSums({ latex: r`\frac{1}{x}`, n: 4, side: "above" }).area).toBeCloseTo(Math.log(5));
  });
  it("gives both answers", () => {
    expect(verdicts(r`\frac{1}{x}`)).toEqual({ series: "diverges", integral: "diverges", falls: true });
    expect(verdicts(r`\frac{1}{x^2}`)).toEqual({ series: "converges", integral: "converges", falls: true });
    expect(verdicts(r`\frac{\ln x}{x}`)).toEqual({ series: "diverges", integral: "diverges", falls: true });
    expect(verdicts(r`\sin^2\left(\pi x\right)`)).toEqual({ series: "converges", integral: "diverges", falls: false });
    expect(integralTest.draw({ ...integralTest.initial, latex: r`\sin^2\left(\pi x\right)` }, () => true).note).toMatch(/לא חל/);
  });
});

describe("probability", () => {
  it("the bounds hold exactly when the condition does", () => {
    for (const [of, law] of Object.entries(LAWS)) for (let a = 0.1; a < 14; a += 0.1) {
      const c = bound({ kind: "chebyshev", of, a });
      expect(c.exact, `${of} ${a}`).toBeLessThanOrEqual(c.bound + 1e-9);
      const m = bound({ kind: "markov", of, a });
      if (law.least >= 0) expect(m.exact, `${of} ${a}`).toBeLessThanOrEqual(m.bound + 1e-9);
    }
    expect(bound({ kind: "markov", of: "edge", a: 4 })).toEqual({ exact: 0.25, bound: 0.25 });
    expect(bound({ kind: "chebyshev", of: "three", a: 2 })).toEqual({ exact: 0.25, bound: 0.25 });
    expect(bound({ kind: "markov", of: "signs", a: 10 })).toEqual({ exact: 0.5, bound: 0 });
    expect(facts(bounds)).toMatchObject({ mean: "1", exact: "≈ 0.0498", bound: "≈ 0.3333" });
  });
  it("binomial gets close to Poisson only when np stays", () => {
    const gap = (over: object) => compare({ ...poissonLimit.initial, ...over }).gap;
    expect(gap({ n: 200 })).toBeLessThan(0.003);
    expect(gap({ n: 200 })).toBeLessThan(gap({ n: 10 }) / 10);
    // here the two peaks keep the ratio √(1 − p) between their heights
    const free = compare({ ...poissonLimit.initial, mode: "free", n: 200 });
    expect(Math.max(...free.poisson) / Math.max(...free.binomial)).toBeCloseTo(Math.sqrt(0.6), 1);
    expect(poissonPmf(0, 2)).toBeCloseTo(Math.exp(-2));
  });
  it("arrivals have Poisson counts and exponential waiting times", () => {
    for (const rate of [0.5, 3, 10]) for (let seed = 1; seed < 6; seed++) {
      const { counts, gaps, times } = seen({ ...poissonLimit.initial, mode: "times", rate, seed, t: 400 });
      expect(counts).toHaveLength(400);
      expect(Math.abs(counts.reduce((a, b) => a + b) / 400 - rate)).toBeLessThan(5 * Math.sqrt(rate / 400));
      expect(Math.abs((gaps.reduce((a, b) => a + b) / gaps.length) * rate - 1)).toBeLessThan(5 / Math.sqrt(gaps.length));
      expect(times.every((t, i) => i === 0 || t > times[i - 1])).toBe(true);
    }
    expect(poissonLimit.draw({ ...poissonLimit.initial, mode: "times", t: 0 }, () => true).svg).not.toMatch(/NaN|Infinity/);
  });
  it("the sum is the convolution, except for dependent variables", () => {
    for (const [id, d] of Object.entries(PAIRS)) {
      if (d.discrete) {
        for (let s = 0; s <= 14; s++) {
          const v = Array.from({ length: 20 }, (_, k) => d.x(k) * d.y(s - k)).reduce((a, b) => a + b, 0);
          expect(d.sum(s)).toBeCloseTo(v, 12);
        }
        expect(d.cdf(12)).toBeCloseTo(1);
        expect(d.cdf(1)).toBe(0);
        continue;
      }
      for (const s of [0.3, 0.9, 1.4, 1.9, 2.6]) {
        const cuts = [-12, 0, Math.min(1, s), Math.max(1, s), s, s - 1, 14].sort((a, b) => a - b);
        const v = cuts.slice(1).reduce((t, c, i) => t + (c > cuts[i] ? quad((x) => d.x(x) * d.y(s - x), cuts[i], c) : 0), 0);
        expect((d.wrong ?? d.sum)(s), `${id} ${s}`).toBeCloseTo(v, 6);
        const e = 1e-5;
        if (s < d.to) expect((d.cdf(s + e) - d.cdf(s - e)) / (2 * e), `${id} ${s}`).toBeCloseTo(d.sum(s), 5);
      }
    }
    expect(facts(sumSim, { of: "dice", s: 7 })).toEqual({ s: "7", value: "1/6", cdf: "7/12" });
    expect(sumSim.draw({ of: "same", s: 1 }, () => true).note).toMatch(/תלויים/);
  });
});

it("a simulation on the board opens in the panel with its own function and range", () => {
  expect(fieldsOf("ivt", { ...ivt.initial, a: 0, b: 2, y: 3 })).toMatchObject({ "sims.from": "0", "sims.to": "2", "sims.point": "3" });
  expect(fieldsOf("ftc", { ...ftc.initial, a: 1, left: -1, right: 7 })).toMatchObject({ "sims.from": "-1", "sims.to": "7", "sims.point": "1" });
  expect(fieldsOf("cobweb", { ...cobweb.initial, first: 0.5, left: 0, right: 3 })).toMatchObject({ "sims.from": "0", "sims.to": "3", "sims.point": "0.5" });
  expect(fieldsOf("limit", { latex: "x", a: 1, left: 0, right: 3 })).toEqual({ "sims.id": "limit", "sims.f": "x", "sims.from": "0", "sims.to": "3", "sims.point": "1" });
  expect(fieldsOf("sequence", sequence.initial)).toEqual({ "sims.id": "sequence", "sims.term": sequence.initial.latex });
  expect(fieldsOf("integral-test", integralTest.initial)).toEqual({ "sims.id": "integral-test", "sims.f": integralTest.initial.latex });
});
