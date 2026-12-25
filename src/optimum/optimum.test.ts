import { describe, expect, it } from "vitest";
import { evaluate, parseExpr } from "../investigate/expr";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { drawSim } from "../sim";
import { extremum, optimumSim } from "../sim/optimum";
import { SITUATIONS, situation, type SituationId } from "./situations";
import { findOptimum, solveSituation, type Optimum } from "./solve";

const valid = (o: Optimum, story = "") => {
  expect(o.verified).toBe(true);
  for (const { latex = "", text = "", why = "" } of [{ text: story }, ...o.steps] as { latex?: string; text?: string; why?: string }[]) {
    expect(latex + text + why).not.toMatch(/NaN|undefined|ℯ|\d\.\d{6}/);
    for (const m of [latex, ...mathFragments(parseParagraph(`${text} ${why}`))]) if (m) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
  }
  return o;
};
/** x and the value, worked out by hand for the first numbers of each situation. */
const ANSWERS: Record<SituationId, [number, number]> = {
  parabola: [2, 32],
  box: [2, 200],
  fence: [10, 200],
  circle: [5 * Math.SQRT2, 50],
  triangle: [4, 12],
  cone: [4, 48 * Math.PI],
  sphere: [2 * Math.sqrt(3), 96 * Math.sqrt(3) * Math.PI],
  can: [2, 24 * Math.PI],
  distance: [3.5, Math.sqrt(15) / 2],
  segment: [1, 4],
  axes: [4, 12],
};
const first = (id: SituationId) => situation(id).params.map((p) => p.initial);

describe("maximum and minimum problems", () => {
  it.each(SITUATIONS.map((s) => [s.id, s] as const))("solves %s", (id, s) => {
    const b = s.build(first(id));
    const o = valid(solveSituation(b, s.goal, s.what), b.story);
    expect(o.x).toBeCloseTo(ANSWERS[id][0], 9);
    expect(o.value).toBeCloseTo(ANSWERS[id][1], 9);
  });
  it.each(SITUATIONS.map((s) => [s.id, s] as const))("the picture of %s follows x, and other numbers work too", (_, s) => {
    for (const pick of [0.15, 0.5, 0.9]) {
      const params = s.params.map((p) => p.min + Math.round(((p.max - p.min) * pick) / p.step) * p.step);
      if (s.wrong?.(params)) continue;
      const b = s.build(params);
      const o = valid(solveSituation(b, s.goal, s.what), b.story);
      const [lo, hi] = b.view;
      expect(extremum((x) => evaluate(b.f, { x }), lo, hi, s.goal)).toBeCloseTo(o.x, 5);
      for (const t of [0.2, 0.5, 0.8]) {
        const x = lo + (hi - lo) * t;
        const { svg, handle } = b.picture(x);
        expect(svg).not.toMatch(/NaN|undefined/);
        expect(handle[0] >= 0 && handle[0] <= 316 && handle[1] >= 0 && handle[1] <= 380, `${s.id} ${handle}`).toBe(true);
        // dragging the point to where it is changes nothing
        expect(b.read(...handle as [number, number])).toBeCloseTo(x, 6);
      }
    }
  });
  it("refuses numbers that make no shape", () => {
    expect(situation("segment").wrong!([0, -1])).toBeTruthy();
    expect(situation("segment").wrong!([2, 3])).toBeNull();
  });
});

describe("a function of the teacher's own", () => {
  const f = (s: string) => parseExpr(s);
  it("compares the ends of a closed interval", () => {
    const o = valid(findOptimum(f("x^3-3x"), "x", "f", 0, 3, "max", true));
    expect([o.x, o.value]).toEqual([3, 18]);
    expect(valid(findOptimum(f("x^3-3x"), "x", "f", 0, 3, "min", true)).x).toBeCloseTo(1);
  });
  it("doesn't call a local extremum the largest value", () => {
    expect(() => findOptimum(f("x^3-3x"), "x", "f", -Infinity, Infinity, "max")).toThrow("אין מקסימום מוחלט");
    expect(() => findOptimum(f("x^2"), "x", "f", 1, 2, "max")).toThrow("אין מקסימום");
    expect(() => findOptimum(f("5"), "x", "f", 0, 1, "max")).toThrow("קבועה");
  });
  it("works with roots, exponents and logarithms", () => {
    expect(valid(findOptimum(f("x*ℯ^(-x)"), "x", "f", 0, Infinity, "max")).x).toBeCloseTo(1);
    expect(valid(findOptimum(f("x-ln(x)"), "x", "f", 0, Infinity, "min")).x).toBeCloseTo(1);
    expect(valid(findOptimum(f("x*sqrt(6-x)"), "x", "f", 0, 6, "max")).x).toBeCloseTo(4);
  });
});

describe("the simulation", () => {
  const all = () => true;
  it("builds the graph where the point has been", () => {
    const s = optimumSim.initial;
    const moved = optimumSim.drag(s, "graph", 480, 100);
    expect(moved.x).toBeGreaterThan(s.x);
    expect([moved.from, moved.to]).toEqual([s.x, moved.x]);
    const back = optimumSim.drag(moved, "graph", 0, 0);
    expect(back.x).toBeLessThan(s.x);
    expect(back.to).toBe(moved.to);
  });
  it("covers the largest value like any other answer", () => {
    const facts = Object.fromEntries(optimumSim.draw(optimumSim.initial, all).facts.map((x) => [x.id, x.value]));
    expect(facts.best).toBe("32, כאשר x = 2");
    expect(optimumSim.draw(optimumSim.initial, () => false).svg).not.toContain("32,");
  });
  it("starts again with another situation, and says when the numbers don't fit", () => {
    const choice = optimumSim.controls(optimumSim.initial)[0];
    if (choice.kind !== "choice") throw new Error("choice");
    for (const [id] of choice.options) {
      const s = choice.set(id);
      const { svg, handles, note } = optimumSim.draw({ ...s, tangent: true, all: true }, all);
      expect(note).toBeUndefined();
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      for (const h of handles) expect(h.x >= 0 && h.x <= 640 && h.y >= 0 && h.y <= 380).toBe(true);
      const played = optimumSim.step(optimumSim.start!(s), 100);
      expect(played.done).toBe(true);
    }
    expect(drawSim("optimum", { kind: "nothing", p1: 1e9 }, []).view.note).toBeUndefined();
  });
});
