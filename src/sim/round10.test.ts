import { describe, expect, it } from "vitest";
import { arrivals, correlation, counts, MOST_RUNS, runs, TIME } from "./arrivals";

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const clean = (svg: string) => expect(svg).not.toMatch(/NaN|Infinity|undefined/);

describe("arrivals of a Poisson process", () => {
  const long = { ...arrivals.initial, run: MOST_RUNS };
  it("the counts follow their laws", () => {
    for (const seed of [1, 7]) {
      const { a } = counts({ ...long, seed });
      expect(mean(a)).toBeCloseTo(4.5, 0);
      const split = counts({ ...long, seed, mode: "split" });
      expect(Math.abs(mean(split.a) - 6)).toBeLessThan(0.4);
      expect(Math.abs(mean(split.b) - 9)).toBeLessThan(0.4);
      expect(Math.abs(correlation(split.a, split.b)!)).toBeLessThan(0.12);
      const given = counts({ ...long, seed, mode: "given" });
      expect(Math.abs(mean(given.a) - 6 * 0.3)).toBeLessThan(0.15);
    }
    expect(correlation([1, 1], [2, 3])).toBeNull();
  });
  it("the same state gives the same runs, and more runs keep the first ones", () => {
    const few = runs({ ...arrivals.initial, run: 3 }).map((r) => r.map((x) => x.t));
    runs({ ...arrivals.initial, mode: "given" });
    expect(runs({ ...arrivals.initial, run: 9 }).slice(0, 3).map((r) => r.map((x) => x.t))).toEqual(few);
    expect(few.flat().every((t) => t > 0 && t <= TIME)).toBe(true);
    expect(runs({ ...arrivals.initial, mode: "given", n: 4, run: 5 }).every((r) => r.length === 4)).toBe(true);
  });
  it("draws every mode, and the window keeps its order", () => {
    for (const mode of ["window", "split", "given"]) for (const run of [1, 40]) clean(arrivals.draw({ ...arrivals.initial, mode, run }, () => true).svg);
    clean(arrivals.draw({ ...arrivals.initial, from: 8, to: -3 }, () => true).svg);
    const moved = arrivals.drag(arrivals.initial, "from", 600, 0);
    expect(moved.from).toBeLessThan(moved.to);
    expect(arrivals.step({ ...arrivals.initial, run: MOST_RUNS }, 0.1).done).toBe(true);
    expect(arrivals.start!(long).run).toBe(1);
  });
});
