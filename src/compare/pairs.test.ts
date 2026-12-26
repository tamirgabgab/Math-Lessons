import { describe, expect, it } from "vitest";
import { quad } from "../analysis/quadrature";
import { broken } from "../steps/broken";
import { PROFILE_LIST } from "../profiles/profiles";
import { drawSim, simPicture } from "../sim";
import { compareSim, compareState, stepped } from "../sim/compare";
import { damped, draws, halves, misses, newton, PAIRS, pairGroups, pairOf, sinTaylor, sumOf, twoSteps } from "./pairs";

const every = (id: string) => { const { min, max, step } = pairOf(id).slider; return Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => Number((min + i * step).toFixed(6))); };

describe("ready pairs", () => {
  it("draw at every place of the slider, with values", () => {
    for (const p of PAIRS) {
      expect(p.slider.start, p.id).toBeGreaterThanOrEqual(p.slider.min);
      expect(p.slider.start, p.id).toBeLessThanOrEqual(p.slider.max);
      const all = every(p.id);
      for (const t of all.length > 40 ? all.filter((_, i) => i % 5 === 0 || i === all.length - 1) : all) {
        const { view, controls } = drawSim("compare", { pair: p.id, t }, ["*"]);
        expect(view.note, `${p.id} ${t}`).toBeUndefined();
        expect(view.svg + JSON.stringify(view.facts), `${p.id} ${t}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(view.facts.length, p.id).toBeGreaterThan(1);
        expect(controls[0]).toMatchObject({ kind: "slider", value: t });
        for (const h of view.handles) expect(h.x > 0 && h.x < 640 && h.y > 0 && h.y < 380, `${p.id} ${t}`).toBe(true);
      }
    }
  }, 60_000);

  it("have formulas that can be drawn and names of their own", () => {
    expect(broken({ steps: PAIRS.flatMap((p) => p.sides.map((s) => ({ latex: s.latex ?? "", text: "" }))) })).toEqual([]);
    expect(new Set(PAIRS.map((p) => p.id)).size).toBe(PAIRS.length);
  });

  it("every profile has some, and 4 units only its own", () => {
    for (const p of PROFILE_LIST) expect(pairGroups(p.id, Boolean(p.closed)).filter((g) => g.mine).length, p.id).toBeGreaterThan(0);
    expect(pairGroups("u4", true).every((g) => g.mine)).toBe(true);
    for (const p of PROFILE_LIST) expect(pairGroups(p.id, false).flatMap((g) => g.pairs)).toHaveLength(PAIRS.length);
  });

  it("plays from one end to the other, on the steps of the slider", () => {
    let s = compareSim.start!({ pair: "riemann-n", t: 25 });
    expect(s.t).toBe(1);
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) { const next = compareSim.step(s, 0.05); s = next.state; seen.add(stepped(s)); if (next.done) break; }
    expect([...seen].sort((a, b) => a - b)).toEqual(every("riemann-n"));
  });

  it("dragging a point on either side moves both", () => {
    const s = compareState("derivative");
    const view = compareSim.draw(s, () => true);
    expect(view.handles).toHaveLength(2);
    for (const h of view.handles) {
      const next = compareSim.drag(s, h.id, h.x + 40, h.y);
      expect(next.t).toBeGreaterThan(s.t + 0.4);
      const moved = compareSim.draw(next, () => true).handles;
      expect(moved.map((x) => x.x > view.handles[moved.indexOf(x)].x)).toEqual([true, true]);
    }
    // the point of ln x is at eᵗ
    const e = compareState("exp-log");
    const ln = compareSim.draw(e, () => true).handles[1];
    expect(compareSim.drag(e, ln.id, ln.x, ln.y).t).toBeCloseTo(e.t, 6);
  });

  it("nothing is given away before a click", () => {
    const has = (shown: string[]) => simPicture("compare", compareState("throw"), shown).svg.includes("34.6 מ׳");
    expect([has([]), has(["first"])]).toEqual([false, true]);
  });
});

describe("the numbers", () => {
  const facts = (id: string, t: number) => Object.fromEntries(pairOf(id).facts(t).map((f) => [f.id, f.value]));
  it("rectangles", () => {
    expect(sumOf((x) => x * x, 0, 2, 4, "left")).toBeCloseTo((0 + 0.25 + 1 + 2.25) / 2, 12);
    for (const n of [1, 7, 60]) expect(sumOf((x) => x * x, 0, 2, n, "right") - sumOf((x) => x * x, 0, 2, n, "left")).toBeCloseTo(8 / n, 10);
  });
  it("sine by its polynomial", () => {
    expect(sinTaylor(3)(1.3)).toBeCloseTo(1.3 - 1.3 ** 3 / 6, 12);
    expect(sinTaylor(9)(2)).toBeCloseTo(2 - 8 / 6 + 32 / 120 - 128 / 5040 + 512 / 362880, 12);
  });
  it("roots", () => {
    const x = 1.324717957244746;
    for (let n = 0; n < 7; n++) { const [a, b] = halves(n); expect(b - a).toBeCloseTo(2 ** -n, 12); expect(a <= x && x <= b).toBe(true); }
    expect(newton(6)[6]).toBeCloseTo(x, 13);
  });
  it("drawing from a bag", () => {
    for (const N of [10, 45, 100]) for (const back of [true, false]) {
      const ps = draws(N, back);
      expect(ps.reduce((s, p) => s + p, 0)).toBeCloseTo(1, 12);
      expect(ps.reduce((s, p, k) => s + k * p, 0)).toBeCloseTo((4 * Math.round(0.4 * N)) / N, 12);
    }
    // n·p·q·(N−n)/(N−1)
    expect(Number(facts("draws", 10).second.replace("≈ ", ""))).toBeCloseTo((0.96 * 6) / 9, 3);
    expect(facts("draws", 10).first).toBe("0.96");
  });
  it("99% never misses more often than 95%", () => {
    for (let n = 5; n <= 60; n++) expect(misses(n, 2.576)).toBeLessThanOrEqual(misses(n, 1.96));
    expect([misses(16, 1.96), misses(16, 2.576)]).toEqual([2, 0]);
  });
  it("areas under the bells", () => {
    const bell = (s: number) => (x: number) => Math.exp(-(((x - 100) / s) ** 2) / 2) / (s * Math.sqrt(2 * Math.PI));
    expect(facts("spread", 110).first).toBe(`${(100 * quad(bell(5), 40, 110)!).toFixed(1)}%`);
    expect(facts("spread", 110).second).toBe(`${(100 * quad(bell(10), 0, 110)!).toFixed(1)}%`);
  });
  it("oscillations fit their equations", () => {
    const h = 1e-3;
    for (const z of [0.1, 1]) for (const t of [0.5, 3, 9]) {
      const y = damped(z);
      expect((y(t + h) - 2 * y(t) + y(t - h)) / h ** 2 + (2 * z * (y(t + h) - y(t - h))) / (2 * h) + y(t)).toBeCloseTo(0, 5);
    }
    expect([damped(0.1)(0), damped(1)(0)]).toEqual([1, 1]);
  });
  it("AB and BA", () => {
    const at = (first: boolean, v: [number, number]) => twoSteps(2, first)(v).map((x) => Math.round(x * 1e6) / 1e6 + 0);
    expect(at(true, [1, 0])).toEqual([0, 1]);
    expect(at(false, [1, 0])).toEqual([0, 2]);
    expect(at(true, [0, 1])).toEqual([-2, 0]);
    expect(at(false, [0, 1])).toEqual([-1, 0]);
  });
});
