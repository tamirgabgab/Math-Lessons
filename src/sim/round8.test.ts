import { describe, expect, it } from "vitest";
import { river } from "../mechanics/kinematics";
import { SIMS } from "./index";
import { aims, crossing, nearest } from "./river";
import { conicOf, equationOf, inSpace } from "./space/coneSim";
import type { SimId, SimState } from "./types";

const clean = (t: string) => t.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
const draw = (id: SimId, s: SimState = {}) => SIMS[id].draw({ ...SIMS[id].initial, ...s }, () => true);
const facts = (id: SimId, s: SimState = {}) => Object.fromEntries(draw(id, s).facts.map((f) => [f.id, clean(f.value)]));
const NEW: SimId[] = ["cone-cut", "river"];
const play = (id: SimId, s: SimState) => {
  const sim = SIMS[id];
  let state = sim.start!(s);
  for (let i = 0; i < 2000; i++) {
    const next = sim.step(state, 0.05);
    state = next.state;
    expect(draw(id, state).svg, id).not.toMatch(/NaN|undefined|Infinity/);
    if (next.done) return state;
  }
  throw new Error("never ends");
};

it("every example of the new simulations draws, plays to the end, and has its handles inside the picture", () => {
  for (const id of NEW) {
    const sim = SIMS[id];
    for (const c of sim.controls(sim.initial)) {
      if (c.kind !== "choice") continue;
      for (const [value, title] of c.options) {
        const state = c.set(value);
        const v = sim.draw(state, () => true);
        expect(v.svg, title).not.toMatch(/NaN|undefined|Infinity/);
        for (const h of v.handles) expect(h.x > 0 && h.x < 640 && h.y > 0 && h.y < 380, `${title} ${h.id}`).toBe(true);
        expect((sim.controls(state).find((x) => x.label === c.label) as { value: string }).value, title).toBe(value);
        play(id, state);
      }
    }
  }
});

describe("a plane that cuts a cone", () => {
  const cone = (tilt: number, beta: number, h: number) => ({ tilt, beta, h, az: 0, el: 0 });
  it("the curve in the plane is really on the cone, and fits its own equation", () => {
    for (const beta of [35, 45, 60]) for (let tilt = 0; tilt <= 90; tilt += 5) {
      const s = cone(tilt, beta, 1.5);
      const { kind, k, p, A, a, b, e, c } = conicOf(s);
      for (const u of [-3, -1, 0.2, 0.7, 2]) {
        const v2 = 2 * p * u - A * u * u;
        if (v2 < 0) continue;
        const [x, y, z] = inSpace(s, u, Math.sqrt(v2));
        expect(x * x + y * y, `${tilt} ${beta} ${u}`).toBeCloseTo(k * k * z * z, 8);
        // around the middle of the curve
        const X = kind === "parabola" ? u : A > 0 ? u - a : u + a;
        if (kind === "parabola") expect(v2).toBeCloseTo(2 * p * X, 8);
        else expect((X * X) / a ** 2 + ((A > 0 ? 1 : -1) * v2) / b ** 2).toBeCloseTo(1, 8);
        // the distance from a focus is e times the distance from its directrix
        if (kind === "ellipse" || kind === "hyperbola") expect(Math.hypot(X - c, Math.sqrt(v2))).toBeCloseTo(e * Math.abs(X - a / e), 7);
      }
    }
  });
  it("names the curve by the angle", () => {
    expect([0, 20, 45, 46, 90].map((t) => conicOf(cone(t, 45, 1)).kind)).toEqual(["circle", "ellipse", "parabola", "hyperbola", "hyperbola"]);
    expect(equationOf(conicOf(cone(0, 45, 2))).text).toBe("x² + y² = 4");
    expect(facts("cone-cut", { tilt: 45, beta: 45, h: 2 })).toMatchObject({ kind: expect.stringMatching(/^פרבולה/), e: expect.stringMatching(/^1,/) });
    expect(facts("cone-cut", { tilt: 90, h: 0 })).toEqual({ kind: expect.stringMatching(/^שני ישרים/) });
    expect(facts("cone-cut", { tilt: 0, h: 0 })).toEqual({ kind: expect.stringMatching(/^נקודה/) });
    expect(facts("cone-cut", { tilt: 45, beta: 45, h: 0 })).toEqual({ kind: expect.stringMatching(/^ישר אחד/) });
  });
  it("a small section doesn't become zero, and from the side the plane isn't dragged", () => {
    for (const beta of [35, 70]) for (const tilt of [0, 1, 20, beta, 90]) {
      const f = facts("cone-cut", { tilt, beta, h: 0.1 });
      expect(`${f.equation} ${f.foci}`, `${tilt} ${beta}`).not.toMatch(/\/0(?![.\d])|[=≈] 0(?![.\d])|±0(?![.\d])/);
    }
    const top = { az: -90, el: 88 };
    expect(draw("cone-cut", top).handles).toEqual([]);
    expect(draw("cone-cut", top).hint).toMatch(/במחוון/);
  });
  it("every state of the sliders draws, and dragging a handle to its own place changes nothing much", () => {
    const sim = SIMS["cone-cut"];
    for (const beta of [35, 52, 70]) for (let tilt = 0; tilt <= 90; tilt += 6) for (const h of [0, 0.1, 1, 3]) {
      const s = { ...sim.initial, tilt, beta, h };
      const v = sim.draw(s, () => true);
      expect(v.svg).not.toMatch(/NaN|undefined|Infinity/);
      for (const id of ["P", "tilt"]) {
        const at = v.handles.find((x) => x.id === id)!;
        expect(at).toBeDefined();
        const next = sim.drag!(s, id, at.x, at.y);
        expect(Math.abs((next.h as number) - h), `${id} ${tilt} ${beta} ${h}`).toBeLessThan(0.11);
        expect(Math.abs((next.tilt as number) - tilt), `${id} ${tilt} ${beta} ${h}`).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("a boat in a river", () => {
  it("every heading that is offered ends at the target, in the time that is written", () => {
    for (const boat of [2, 3, 5]) for (const stream of [0, 2, 3, 5]) for (const x of [-120, 0, 60, 150]) {
      const s = { d: 100, boat, stream, x };
      const found = aims(s);
      for (const { deg, time } of found) {
        const c = crossing({ ...s, deg });
        expect(c.drift, JSON.stringify({ ...s, deg })).toBeCloseTo(x, 4);
        expect(c.time).toBeCloseTo(time, 4);
        expect(c.across).toBeGreaterThan(0);
      }
      // and nothing is missed: some whole angle comes near it, or none does
      const near = Array.from({ length: 1799 }, (_, i) => crossing({ ...s, deg: (i - 899) / 10 })).some((c) => c.across > 0.05 && Math.abs(c.drift - x) < 0.5);
      if (near && Math.abs(x - nearest(s)) > 2) expect(found.length, JSON.stringify(s)).toBeGreaterThan(0);
      if (found.length) expect(x).toBeGreaterThanOrEqual(nearest(s) - 1e-6);
    }
  });
  it("the smallest drift when the current is faster", () => {
    const s = { d: 100, boat: 3, stream: 5 };
    const least = Math.min(...Array.from({ length: 1700 }, (_, i) => crossing({ ...s, deg: i / 20 }).drift));
    expect(nearest(s)).toBeCloseTo(least, 1);
    expect(nearest({ ...s, stream: 2 })).toBe(-Infinity);
  });
  it("says what happens", () => {
    expect(facts("river")).toMatchObject({ speed: "5 מ׳/ש", time: "25 שניות", drift: "75 מ׳ במורד הנהר" });
    expect(facts("river", { boat: 5, deg: (Math.asin(0.6) * 180) / Math.PI }).drift).toMatch(/חוצה ישר/);
    expect(facts("river", { boat: 3, stream: 5, goal: true, x: 50 }).aim).toMatch(/^אי אפשר.*133\.3/);
    expect(facts("river", { boat: 3, stream: 3, goal: true, x: 0 }).aim).toMatch(/^אי אפשר/);
    expect(facts("river", { boat: 3, stream: 5, goal: true, x: 200 }).aim2).toBeDefined();
  });
  it("the button aims at the target, and the handles are dragged", () => {
    const sim = SIMS.river;
    const s = { ...sim.initial, goal: true, x: 40 };
    const aimed = (sim.controls(s).find((c) => c.kind === "button") as { apply: () => SimState }).apply();
    expect(crossing(aimed as never).drift).toBeCloseTo(40, 6);
    for (const h of sim.draw(s, () => true).handles) expect(sim.drag!(s, h.id, h.x, h.y)).toEqual(s);
  });
  it("values from outside the sliders stay, and the target stays in the picture", () => {
    const sim = SIMS.river;
    const fast = { ...sim.initial, stream: 30, boat: 31, deg: 89.5 };
    for (const h of sim.draw(fast, () => true).handles) expect(sim.drag!(fast, h.id, h.x, h.y)).toMatchObject({ stream: 30 });
    const s = sim.drag!({ ...sim.initial, goal: true }, "goal", 620, 62);
    const narrow = (sim.controls(s).find((c) => c.label === "רוחב הנהר") as { set: (v: number) => SimState }).set(50);
    const goal = sim.draw(narrow, () => true).handles.find((h) => h.id === "goal")!;
    expect(goal.x).toBeGreaterThan(300);
    expect(goal.x).toBeLessThan(632);
  });
  it("the question of the mechanics tool opens the simulation with its numbers", () => {
    const sims = [river(120, 5, 3, "across"), river(120, 5, 3, "straight")].map((a) => a.sim!);
    expect(sims.map((s) => [s.id, clean(draw("river", s.state).facts[2].value)])).toEqual([["river", "72 מ׳ במורד הנהר"], ["river", "אין, הסירה חוצה ישר"]]);
  });
});
