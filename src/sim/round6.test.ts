import { describe, expect, it } from "vitest";
import { SIMS, CARD_SIMS } from "./index";
import { singular, stage, walk } from "./linearMore";
import type { SimId, SimState } from "./types";

const clean = (t: string) => t.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
const draw = (id: SimId, s: SimState = {}) => SIMS[id].draw({ ...SIMS[id].initial, ...s }, () => true);
const facts = (id: SimId, s: SimState = {}) => Object.fromEntries(draw(id, s).facts.map((f) => [f.id, clean(f.value)]));
const NEW: SimId[] = ["tracer", "rates", "triple", "ellipse", "power-steps"];

it("every choice of the new simulations draws, and playing it to the end does too", () => {
  for (const id of NEW) {
    const sim = SIMS[id];
    for (const c of sim.controls(sim.initial)) {
      if (c.kind !== "choice") continue;
      for (const [value, title] of c.options) expect(sim.draw(c.set(value), () => true).svg, `${id} ${title}`).not.toMatch(/NaN|undefined|Infinity/);
    }
    let s = sim.start ? sim.start(sim.initial) : sim.initial;
    for (let i = 0; i < 60; i++) {
      const next = sim.step(s, 0.25);
      s = next.state;
      expect(sim.draw(s, () => true).svg, id).not.toMatch(/NaN|undefined|Infinity/);
      if (next.done) break;
    }
  }
});
it("the cards open them in a state that draws", () => {
  for (const [card, { sim, state }] of Object.entries(CARD_SIMS)) if (NEW.includes(sim) || card.startsWith("linalg.")) {
    const v = draw(sim, state as SimState);
    expect(v.svg, card).not.toMatch(/NaN|undefined/);
    expect(v.note, card).toBeUndefined();
  }
});

describe("the circle and the ellipse", () => {
  it("the three stages together are the matrix", () => {
    for (const m of [{ a: 1, b: 1, c: 0, d: 1 }, { a: 1, b: 2, c: 2, d: 1 }, { a: 1, b: 2, c: 0.5, d: 1 }, { a: 0, b: -1, c: 1, d: 0 }, { a: -3, b: 0.5, c: 2, d: 2.5 }, { a: 0, b: 0, c: 0, d: 0 }, { a: 0, b: 3, c: 0, d: 0 }]) {
      const f = stage(m, 3);
      for (const [x, y] of [[1, 0], [0, 1], [0.6, -0.8]]) {
        const p = f([x, y]);
        expect(p[0]).toBeCloseTo(m.a * x + m.b * y, 9);
        expect(p[1]).toBeCloseTo(m.c * x + m.d * y, 9);
      }
      const { s, v } = singular(m);
      expect(s[0]).toBeGreaterThanOrEqual(s[1]);
      expect(v[0][0] * v[1][0] + v[0][1] * v[1][1]).toBeCloseTo(0, 12);
    }
  });
  it("facts", () => {
    expect(facts("ellipse", { a: 2, b: 1, c: 1, d: 2 })).toMatchObject({ sigma: "σ₁ = 3 , σ₂ = 1", v: "(1, 1) , (1, -1)" });
    expect(facts("ellipse", { a: 1, b: 2, c: 2, d: 1 }).stage).toContain("שיקוף");
  });
});
describe("again and again", () => {
  it("Fibonacci, and the dominant direction", () => {
    expect(walk({ a: 1, b: 1, c: 1, d: 0 }, [1, 0], 6, false).at(-1)).toEqual([13, 8]);
    expect(facts("power-steps", { n: 10 }).rayleigh).toMatch(/3/);
    expect(draw("power-steps", { a: 0, b: 2, c: 2, d: 0 }).note).toMatch(/לא מתייצב/);
    expect(draw("power-steps", { a: 1, b: -1, c: 1, d: 1 }).note).toMatch(/להסתובב/);
    expect(draw("power-steps", { x: 2, y: -2 }).note).toMatch(/נשאר עליו/);
  });
});
