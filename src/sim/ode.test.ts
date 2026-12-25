import { describe, expect, it } from "vitest";
import { drawSim } from "./index";
import { slope } from "./slope";
import { rootsAt, run, spring, timeOf } from "./spring";
import type { SimId, SimState } from "./types";

const see = (id: SimId, state: Partial<SimState>) => drawSim(id, state, ["*"]);
const facts = (id: SimId, state: Partial<SimState>) => Object.fromEntries(see(id, state).view.facts.map((f) => [f.id, f.value]));
const number = (s: string) => Number(s.replace(/^\u2248 /, "").replace(/^y\(.*?\) *(=|\u2248)? */, ""));

describe("direction field", () => {
  it("every example draws, and one of them goes against the theorem", () => {
    const pick = slope.controls(slope.initial)[0];
    if (pick.kind !== "choice") throw new Error();
    expect(pick.options.some(([, title]) => title.startsWith("נגדית"))).toBe(true);
    for (const [value] of pick.options) for (const show of ["solution", "euler", "iso"]) {
      const { view } = see("slope", { ...pick.set(value), show });
      expect(view.note).toBeUndefined();
      expect(view.svg).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
  it("knows the slope and the solution", () => {
    const s = facts("slope", { f: "x-y", x: 0, y: 0 });
    expect(s.slope).toBe("0");
    // y = x − 1 + e^(−x)
    expect(number(s.end)).toBeCloseTo(3 + Math.exp(-4), 2);
    expect(facts("slope", { f: "y^2", x: 0, y: 1, left: -3, right: 3, low: -4, high: 4 }).end).toMatch(/יוצא מהציור/);
  });
  it("Euler gets closer with a smaller step", () => {
    const error = (h: number) => number(facts("slope", { f: "x-y", x: 0, y: 0, show: "euler", h }).error);
    expect(error(0.1)).toBeLessThan(error(0.5));
  });
  it("says when there is more than one solution, and when there is none", () => {
    expect(see("slope", { f: "3\\sqrt[3]{y^2}", x: 0, y: 0 }).view.hint).toMatch(/יותר מפתרון אחד/);
    expect(see("slope", { f: "\\frac{1}{x}", x: 0, y: 0 }).view.hint).toMatch(/לא מוגדרת/);
    expect(see("slope", { f: "y", x: 0, y: 0 }).view.hint).toBeUndefined();
  });
  it("the point is dragged to round places inside the picture", () => {
    const s = slope.drag(slope.initial, "p", 5000, -5000);
    expect([s.x, s.y]).toEqual([4, 2.5]);
  });
});

describe("spring", () => {
  const free = { ...spring.initial, y0: 1.5, v0: 0 };
  it("three cases by the roots", () => {
    expect(rootsAt({ b: 0, k: 1 })).toMatchObject({ roots: "\u00b1 i", kind: expect.stringContaining("בלי ריסון") });
    expect(rootsAt({ b: 2, k: 5 })).toMatchObject({ roots: "-1 \u00b1 2i", form: "e^(-t)·(C₁cos(2t) + C₂sin(2t))" });
    expect(rootsAt({ b: 2, k: 1 }).kind).toContain("קריטי");
    expect(rootsAt({ b: 5, k: 4 })).toMatchObject({ roots: "-4 , -1", kind: expect.stringContaining("חזק") });
  });
  it("moves as the formula says", () => {
    const s = { ...free, b: 2, k: 5 };
    const ys = run(s);
    const long = timeOf(s);
    for (const i of [300, 900, 2000]) {
      const t = (i / 2400) * long;
      expect(ys[i]).toBeCloseTo(1.5 * Math.exp(-t) * (Math.cos(2 * t) + Math.sin(2 * t) / 2), 6);
    }
  });
  it("grows without a limit only at resonance", () => {
    const most = (w: number) => Math.max(...run({ ...free, b: 0, k: 1, F: 0.3, w, y0: 0 }).map(Math.abs));
    expect(most(1)).toBeGreaterThan(3);
    expect(most(2)).toBeLessThan(0.3);
    expect(see("spring", { b: 0, k: 1, F: 0.3, w: 1, y0: 0 }).view.hint).toMatch(/תהודה/);
  });
});
