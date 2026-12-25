import { describe, expect, it } from "vitest";
import { BUILTIN } from "../library/content";
import { compile, slopeAt } from "./plane";
import { CARD_SIMS, drawSim, SIM_LIST, simPicture, SIMS } from "./index";
import { inscribed, restingArc } from "./inscribed";
import { riemannSim, sums } from "./riemann";
import { secant } from "./secant";
import { at } from "./svg";
import { binomial, running, series, trials } from "./trials";
import { readState, type Sim, type SimState } from "./types";
import { unitWave } from "./unitWave";

const all = () => true;
/** Plays from the start until it ends, or for the given number of seconds. */
function play<S extends SimState>(sim: Sim<S>, from: S, seconds = 60) {
  let state = sim.start?.(from) ?? from;
  for (let t = 0; t < seconds; t += 0.05) {
    const next = sim.step(state, 0.05);
    state = next.state;
    if (next.done) return { state, done: true, t };
  }
  return { state, done: false, t: seconds };
}

describe("every simulation", () => {
  it("draws its first state, its controls and its picture for the PDF", () => {
    for (const sim of SIM_LIST) {
      const { view, controls } = drawSim(sim.id, undefined, ["*"]);
      expect(view.note, sim.id).toBeUndefined();
      expect(view.svg, sim.id).not.toMatch(/NaN|undefined|Infinity/);
      expect(view.facts.length, sim.id).toBeGreaterThan(1);
      expect(controls.length, sim.id).toBeGreaterThan(0);
      expect(simPicture(sim.id, undefined, ["*"]).height).toBeGreaterThan(simPicture(sim.id, undefined, []).height);
    }
  });

  it("keeps covered values out of the picture", () => {
    expect(simPicture("inscribed", undefined, []).svg).not.toContain("110°");
    expect(simPicture("inscribed", undefined, ["central"]).svg).toContain("110°");
  });

  it("survives a broken saved state", () => {
    expect(readState(secant.initial, { x0: "2", h: NaN, latex: "f(x)=x", extra: 1 } as never)).toEqual({ ...secant.initial, latex: "f(x)=x" });
    expect(drawSim("secant", { latex: "\\foo" }, []).view.note).toBeTruthy();
    expect(drawSim("riemann", { latex: "ax" }, []).view.note).toMatch(/פרמטר/);
  });

  it("is linked from cards that exist, with a state it knows", () => {
    const ids = new Set(BUILTIN.map((i) => i.id));
    for (const [card, { sim, state }] of Object.entries(CARD_SIMS)) {
      expect(ids, card).toContain(card);
      expect(readState(SIMS[sim].initial, state), card).toMatchObject(state ?? {});
      expect(drawSim(sim, state, []).view.note, card).toBeUndefined();
    }
  });
});

describe("inscribed angle", () => {
  it("is half of the central angle wherever the points are (measured from the coordinates)", () => {
    for (let a = 0; a < 360; a += 47) for (let b = a + 23; b < a + 340; b += 61) for (let p = 5; p < 360; p += 37) {
      if ([a, b].some((o) => Math.abs((((p - o) % 360) + 540) % 360 - 180) < 3)) continue;
      const [A, B, C] = [a, b, p].map((d) => at([0, 0], 100, d));
      const [u, v] = [A, B].map((q) => [q[0] - C[0], q[1] - C[1]]);
      const angle = (Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180) / Math.PI;
      expect(angle).toBeCloseTo(restingArc({ a, b, p }).sweep / 2, 6);
    }
  });
  it("stays the same while P moves along the arc", () => {
    const before = restingArc(inscribed.initial).sweep;
    let s = inscribed.initial;
    for (let i = 0; i < 1000; i++) {
      s = inscribed.step(s, 0.05).state;
      expect(restingArc(s).sweep).toBe(before);
    }
    expect(s.p).not.toBe(inscribed.initial.p);
  });
  it("has a right angle on a diameter, and moves P to the other arc", () => {
    const [diameter, other] = inscribed.controls(inscribed.initial);
    if (diameter.kind !== "button" || other.kind !== "button") throw new Error("buttons expected");
    expect(restingArc(diameter.apply()).sweep / 2).toBe(90);
    expect(restingArc(other.apply()).sweep).toBe(360 - restingArc(inscribed.initial).sweep);
  });
  it("doesn't let two points meet", () => {
    const [x, y] = at([320, 194], 150, inscribed.initial.b + 2);
    expect(inscribed.drag(inscribed.initial, "a", x, y)).toBe(inscribed.initial);
  });
});

describe("secant to tangent", () => {
  it("ends at the derivative", () => {
    const { state, done } = play(secant, secant.initial);
    expect(done).toBe(true);
    const c = compile(state.latex);
    expect((c.f(state.x0 + state.h) - c.f(state.x0)) / state.h).toBeCloseTo(2, 2);
    expect(slopeAt(c, state.x0)).toBeCloseTo(2);
    // and can be played again
    expect(secant.start!(state).h).toBeGreaterThan(1);
  });
  it("says when there is no derivative", () => {
    expect(slopeAt(compile(String.raw`f(x)=\left|x\right|`), 0)).toBeNull();
    expect(slopeAt(compile(String.raw`f(x)=\sqrt{x}`), 0)).toBeNull();
    expect(slopeAt(compile(String.raw`f(x)=\left|x\right|`), 2)).toBeCloseTo(1);
  });
});

describe("Riemann sums", () => {
  it("get close to the integral", () => {
    expect(sums(riemannSim.initial).sum).toBeCloseTo(1.75);
    const { state, done } = play(riemannSim, riemannSim.initial);
    expect(done).toBe(true);
    const r = sums(state);
    expect(r.integral).toBeCloseTo(8 / 3);
    expect(Math.abs(r.sum - r.integral)).toBeLessThan(0.05);
  });
  it("don't guess on an interval where the function has no value", () => {
    const { view } = drawSim("riemann", { latex: String.raw`\frac{1}{x}`, a: -1, b: 1, left: -2, right: 2 }, ["*"]);
    expect(view.note).toBeTruthy();
    expect(view.facts).toEqual([]);
  });
});

describe("unit circle", () => {
  it("turns twice and stops", () => {
    expect(play(unitWave, { deg: 0, fn: "sin" })).toMatchObject({ done: true, state: { deg: 720 } });
  });
  it("can be dragged past a full turn, and stops at round angles", () => {
    const p = at([138, 190], 104, 11);
    expect(unitWave.drag({ deg: 350, fn: "sin" }, "p", ...p).deg).toBe(371);
    const q = at([138, 190], 104, 31);
    expect(unitWave.drag({ deg: 20, fn: "sin" }, "p", ...q).deg).toBe(30);
  });
  it("shows exact values", () => {
    const facts = Object.fromEntries(unitWave.draw({ deg: 30, fn: "sin" }, all).facts.map((f) => [f.id, f.value]));
    expect(facts).toEqual({ angle: "30° = π/6", sin: "1/2", cos: "√3/2" });
  });
});

describe("repeated trials", () => {
  it("get close to the probability, for several seeds", () => {
    for (const [coin, p] of [["coin", 1 / 2], ["die", 1 / 6]] as const) for (let seed = 1; seed < 20; seed++) {
      const sums = running({ ...trials.initial, coin, seed, count: 2000 });
      expect(sums).toHaveLength(2000);
      expect(Math.abs(sums[1999] / 2000 - p)).toBeLessThan(0.05);
    }
  });
  it("give binomial counts in a series", () => {
    const list = series({ ...trials.initial, mode: "series", count: 2000 });
    expect(Math.abs(list.reduce((a, b) => a + b) / 2000 - 5)).toBeLessThan(0.2);
    const theory = binomial(10, 0.5);
    expect(theory.reduce((a, b) => a + b)).toBeCloseTo(1);
    theory.forEach((v, k) => expect(Math.abs(list.filter((x) => x === k).length / 2000 - v)).toBeLessThan(0.04));
  });
  it("stop at the limit", () => {
    expect(play(trials, trials.initial)).toMatchObject({ done: true, state: { count: 2000 } });
  });
});
