import { OWN_TOOL } from "./edit";
import { describe, expect, it } from "vitest";
import { bayes } from "./bayes";
import { cltSim, lawOf, withinOne } from "./cltSim";
import { SIM_GROUPS, SIMS } from "./index";
import { bestOf } from "../epsilon/measure";
import { realLimit } from "../epsilon/question";
import { limitSim } from "./limit";
import { detSim, direction, eigen, eigenSim, linearMap, projection } from "./linear";
import { meanPoints, meanValue } from "./meanValue";
import { normalArea, normalSim } from "./normalSim";
import { compile } from "./plane";
import { solid, volume } from "./solid";
import { approximation, taylorSim } from "./taylorSim";
import type { Sim, SimState } from "./types";

const facts = <S extends SimState>(sim: Sim<S>, s: Partial<S> = {}) => Object.fromEntries(sim.draw({ ...sim.initial, ...s }, () => true).facts.map((f) => [f.id, f.value]));
const r = String.raw;

it("every simulation can be picked, plays, and keeps drawing", () => {
  const picked = SIM_GROUPS.flatMap((g) => g.sims);
  expect([...picked, "geo", ...Object.keys(OWN_TOOL)].sort()).toEqual(Object.keys(SIMS).sort());
  for (const id of picked) {
    const sim = SIMS[id];
    let s = sim.start?.(sim.initial) ?? sim.initial;
    for (let i = 0; i < 700; i++) {
      const next = sim.step(s, 0.05);
      s = next.state;
      if (i % 25 === 0 || next.done) {
        const v = sim.draw(s, () => true);
        expect(v.svg, id).not.toMatch(/NaN|undefined|Infinity/);
        for (const h of v.handles) expect(h.x >= 0 && h.x <= 640 && h.y >= 0 && h.y <= 380, `${id} ${h.id} ${h.x} ${h.y}`).toBe(true);
      }
      if (next.done) break;
    }
  }
});

describe("limit", () => {
  it("finds the largest δ", () => {
    const at = (latex: string, a: number) => { const c = compile(latex); return { f: c.expr, v: c.v, a, side: null, whole: false }; };
    const limitAt = (latex: string, a: number) => realLimit(at(latex, a));
    // |x² − 1| < 0.21 for 1 − δ < x < 1 + δ: the right side decides, √1.21 − 1
    expect(bestOf({ ...at("x^2", 1), L: 1 }, 2).at(0.21)).toBeCloseTo(0.1, 8);
    expect(limitAt(r`\frac{\sin x}{x}`, 0)).toBeCloseTo(1);
    expect(limitAt(r`\frac{1}{x}`, 0)).toBe("none");
    expect(limitAt(r`\frac{\left|x\right|}{x}`, 0)).toBe("none");
    expect(limitAt(r`\left|x\right|`, 0)).toBeCloseTo(0);
  });
  it("judges a δ that was dragged", () => {
    expect(facts(limitSim, { auto: false, delta: 0.1, eps: 0.5 }).works).toMatch(/^כן/);
    expect(facts(limitSim, { auto: false, delta: 0.9, eps: 0.5 }).works).toMatch(/^לא/);
  });
  it("takes δ from the proof when it's too small to measure", () => {
    const { delta } = facts(limitSim, { claim: String.raw`\lim_{x\to 0^{+}}\ln x=-\infty`, K: 20 });
    expect(delta).toMatch(/^≈ 2\.061·10⁻⁹$/);
  });
  it("shows a sequence that alternates as one that does, also when it's seen from far", () => {
    const { svg } = limitSim.draw({ ...limitSim.initial, claim: String.raw`\lim_{n\to\infty}(-1)^n=1`, eps: 0.5, auto: false, delta: 120 }, () => true);
    const heights = new Set([...svg.matchAll(/<circle[^>]*cy="([\d.]+)"/g)].map((m) => m[1]));
    expect(heights.size).toBeGreaterThan(1);
  });
});

it("Taylor gets close to the function, and has no expansion at a corner", () => {
  const s = { ...taylorSim.initial, n: 9 };
  expect(approximation(s)(2)).toBeCloseTo(Math.sin(2), 3);
  expect(taylorSim.draw({ ...s, latex: r`\ln x`, at: 0 }, () => true).note).toBeTruthy();
});

it("Lagrange finds every point, and only when the conditions hold", () => {
  const m = meanPoints(compile("x^3"), -1, 1)!;
  expect(m.points.map((x) => Math.abs(x))).toEqual([expect.closeTo(1 / Math.sqrt(3), 8), expect.closeTo(1 / Math.sqrt(3), 8)]);
  expect(meanPoints(compile(r`\sqrt{x}`), 0, 4)!.points[0]).toBeCloseTo(1);
  expect(meanPoints(compile("2x+1"), 0, 4)!.everywhere).toBe(true);
  expect(meanPoints(compile(r`\left|x\right|`), -1, 2)).toBeNull();
  expect(meanPoints(compile(r`x+\left|x-0.3\right|`), -1, 2)).toBeNull();
  expect(meanPoints(compile(r`\frac{\left|x\right|}{x}`), -1, 2)).toBeNull();
  expect(meanPoints(compile(r`\frac{1}{x}`), -1, 1)).toBeNull();
  expect(meanValue.draw({ ...meanValue.initial, latex: r`\left|x\right|` }, () => true).note).toMatch(/תנאי/);
});

it("the solid has the volume of the integral", () => {
  expect(volume((x) => Math.sqrt(x), 0, 4)).toBeCloseTo(8 * Math.PI);
  expect(facts(solid)).toMatchObject({ V: "8π", disk: "2π", r: "√2" });
  expect(volume((x) => 1 / x, 0, 1)).toBeNull();
});

describe("probability", () => {
  it("Bayes agrees with the formula", () => {
    expect(bayes({ a: 0.01, b1: 0.95, b0: 0.05 }).posterior).toBeCloseTo(0.0095 / 0.059);
    expect(bayes({ a: 0.4, b1: 0.6, b0: 0.6 }).posterior).toBeCloseTo(0.4);
    expect(facts({ ...SIMS.bayes, initial: { a: 0.5, b1: 0, b0: 0, up: true } } as never).posterior).toBe("לא מוגדר");
  });
  it("normal areas", () => {
    expect(normalArea({ kind: "between", z1: -1, z2: 1 })).toBeCloseTo(0.6827, 4);
    expect(normalArea({ kind: "outside", z1: -2, z2: 2 })).toBeCloseTo(0.0455, 4);
    expect(normalArea({ kind: "below", z1: 1, z2: 0 }) + normalArea({ kind: "above", z1: 1, z2: 0 })).toBeCloseTo(1);
    expect(normalSim.drag(normalSim.initial, "z1", 600, 0).z1).toBeLessThan(1);
  });
  it("the standardised sum gets close to the normal one", () => {
    for (const of of ["uniform", "exponential"]) {
      expect(Math.abs(withinOne(lawOf({ of, n: 60 })) - 0.6827)).toBeLessThan(0.005);
    }
    expect(withinOne(lawOf({ of: "die", n: 1 }))).toBeCloseTo(4 / 6);
    expect(facts(cltSim, { n: 10 }).mean).toBe("35");
  });
});

describe("the plane", () => {
  it("eigenvectors really are", () => {
    for (const m of [{ a: 2, b: 1, c: 1, d: 2 }, { a: 1, b: 1, c: 0, d: 1 }, { a: 1, b: 0, c: 0, d: 0 }, { a: 0, b: 2, c: 3, d: -1 }, { a: -1, b: 0, c: 2, d: 3 }]) {
      const e = eigen(m);
      expect(e.values.length).toBeGreaterThan(0);
      e.vectors.forEach((v, i) => {
        if (v === "all") throw new Error("not a multiple of I");
        expect(Math.hypot(...v)).toBeGreaterThan(0);
        expect(m.a * v[0] + m.b * v[1]).toBeCloseTo(e.values[i] * v[0]);
        expect(m.c * v[0] + m.d * v[1]).toBeCloseTo(e.values[i] * v[1]);
      });
    }
    expect(eigen({ a: 0, b: -1, c: 1, d: 0 }).values).toEqual([]);
    expect(eigen({ a: 2, b: 0, c: 0, d: 2 })).toEqual({ values: [2], vectors: ["all"] });
    expect(facts(eigenSim)).toMatchObject({ values: "3 , 1", vectors: "(1, 1) , (1, -1)" });
    expect(direction([-0.5, 1])).toBe("(1, -2)");
  });
  it("stops on an eigenvector", () => {
    const s = eigenSim.drag(eigenSim.initial, "x", 320 + 40, 187 - 41);
    expect(s.deg).toBeCloseTo(45);
    expect(facts(eigenSim, s).here).toBe("כן, λ = 3");
    expect(facts(eigenSim).here).toMatch(/^לא/);
  });
  it("areas and determinants", () => {
    expect(facts(linearMap)).toMatchObject({ det: "5/2", area: "5/2" });
    expect(facts(linearMap, { a: 1, b: 2, c: 2, d: 4 }).kind).toMatch(/לא הפיכה/);
    let s = detSim.initial;
    const d = () => s.ux * s.vy - s.uy * s.vx;
    const before = d();
    for (let i = 0; i < 400; i++) s = detSim.step(s, 0.05).state;
    expect(d()).toBeCloseTo(before);
  });
  it("projection is perpendicular to the rest", () => {
    expect(facts(projection, { ux: 2, uy: 3, vx: 4, vy: 0 })).toMatchObject({ dot: "8", projection: "(2, 0)", rest: "3" });
    const b = projection.controls(projection.initial)[0];
    if (b.kind !== "button") throw new Error("button expected");
    expect(facts(projection, b.apply()).dot).toBe("0");
  });
});
