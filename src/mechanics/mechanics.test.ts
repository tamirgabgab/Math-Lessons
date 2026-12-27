import { describe, expect, it } from "vitest";
import { afterCrash, flight, smallPeriod, swing, truePeriod } from "../sim/mechanics";
import { allExamples } from "../physics/check";
import { amount, is, pre, readSi } from "../physics/core";
import { ballistic, collision, drag, energy, heavyPulley, impulse, lift, orbit, pendulumTask, rolling, springMass } from "./energy";
import { block, cone, curve, elevator, loop, pulley, train } from "./forces";
import { constant, meeting, projectile, river, velocityGraph, vertical } from "./kinematics";
import { readPoints } from "./points";
import { MECHANICS } from "./subjects";

describe("numbers", () => {
  it("reads and writes them as in physics", () => {
    expect([readSi("2.2k"), readSi("47u"), readSi("1.6e-19"), readSi("3*10^8"), readSi("3·10^(-6)"), readSi("1/2"), readSi("abc")]).toEqual([2200, 47e-6, 1.6e-19, 3e8, 3e-6, 0.5, null]);
    expect(amount(6.67e-11)).toBe("6.67\\cdot 10^{-11}");
    expect(amount(1e6)).toBe("10^{6}");
    expect(is(2.5, "m/s^2")).toBe("=2.5\\,\\mathrm{m/s^2}");
    expect(is(1 / 3)).toBe("\\approx 0.3333");
    expect(pre(4.7e-5, "F")).toBe("47\\,\\mathrm{\\mu F}");
    expect(pre(2200, "Ω")).toBe("2.2\\,\\mathrm{k\\Omega}");
    expect(pre(0.25, "A")).toBe("0.25\\,\\mathrm{A}");
  });
});

describe("mechanics", () => {
  it("every example is solved, verified and can be drawn", () => allExamples(MECHANICS), 60_000);

  it("constant acceleration: any three quantities give the other two", () => {
    const real = { v0: 3, v: 11, a: 2, t: 4, x: 28 };
    const keys = Object.keys(real) as (keyof typeof real)[];
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      const given = Object.fromEntries(keys.filter((_, k) => k !== i && k !== j).map((k) => [k, real[k]]));
      const s = constant(given);
      expect(s.verified, `${keys[i]},${keys[j]}`).toBe(true);
      expect(s.solutions.some((o) => keys.every((k) => Math.abs(o[k] - real[k]) < 1e-9)), `${keys[i]},${keys[j]}`).toBe(true);
    }
    // passes the same place twice
    expect(constant({ v0: 10, a: -2, x: 16 }).solutions.map((s) => s.t)).toEqual([2, 8]);
    expect(constant({ v0: 5, a: 0, x: 20 }).solutions[0].t).toBe(4);
    expect(() => constant({ v0: 2, a: -2, x: 16 })).toThrow(/אין תנועה/);
    expect(() => constant({ v0: 2, a: -2 })).toThrow(/שלושה/);
  });

  it("falls and throws", () => {
    expect(vertical(45, 0, 10)).toMatchObject({ T: 3, end: -30 });
    expect(vertical(25, 20, 10)).toMatchObject({ T: 5, top: 45, end: -30 });
    const p = projectile({ h: 0, v0: 20, angle: 30, g: 10 });
    expect([p.T, p.top]).toEqual([expect.closeTo(2), expect.closeTo(5)]);
    expect(p.range).toBeCloseTo((400 * Math.sin(Math.PI / 3)) / 10);
    expect(projectile({ h: 20, v0: 15, angle: 0, g: 10 }).range).toBeCloseTo(30);
    expect(projectile({ h: 15, v0: 20, angle: 30, g: 10 }).T).toBeCloseTo(3);
  });

  it("meetings, graphs of the velocity and a river", () => {
    expect(meeting({ x: 0, v: 0, a: 2, late: 0 }, { x: 24, v: 5, a: 0, late: 0 }).times).toEqual([8]);
    expect(meeting({ x: 0, v: 12, a: 0, late: 0 }, { x: 100, v: -8, a: 0, late: 0 }).times).toEqual([5]);
    expect(meeting({ x: 0, v: 6, a: 0, late: 0 }, { x: 0, v: 10, a: 0, late: 4 }).times).toEqual([10]);
    expect(meeting({ x: 0, v: 1, a: 0, late: 0 }, { x: 10, v: 3, a: 0, late: 0 }).times).toEqual([]);
    expect(velocityGraph(readPoints("0,0; 4,8; 10,8; 12,0"))).toMatchObject({ displacement: 72, distance: 72 });
    expect(velocityGraph(readPoints("0,6; 6,-6; 8,-6"))).toMatchObject({ displacement: -12, distance: 30 });
    expect(river(120, 5, 3, "across")).toMatchObject({ time: 24, drift: 72 });
    expect(river(120, 5, 3, "straight")).toMatchObject({ time: 30, drift: 0 });
    expect(() => river(120, 3, 5, "straight")).toThrow(/לא יכולה/);
  });

  it("forces on a plane, with and without friction", () => {
    const base = { m: 5, angle: 30, mus: 0.4, muk: 0.3, F: 0, beta: 0, g: 10, state: "rest" as const };
    expect(block(base).a).toBeCloseTo(-(10 * 0.5 - 0.3 * 10 * Math.cos(Math.PI / 6)));
    expect(block({ ...base, angle: 20, mus: 0.5 })).toMatchObject({ a: 0, f: expect.closeTo(50 * Math.sin(Math.PI / 9)) });
    expect(block({ ...base, state: "up" }).a).toBeCloseTo(-(5 + 3 * Math.cos(Math.PI / 6)));
    expect(block({ ...base, mus: 0, muk: 0 }).a).toBeCloseTo(-5);
    expect(block({ ...base, angle: 0, F: 30, beta: 0 }).a).toBeCloseTo(3);
    expect(() => block({ ...base, angle: 0, F: 100, beta: 60 })).toThrow(/מרים/);
    expect(pulley({ m1: 2, m2: 3, angle: 90, mus: 0, muk: 0, g: 10, d: null })).toMatchObject({ a: 2, T: 24 });
    expect(pulley({ m1: 4, m2: 3, angle: 0, mus: 0.3, muk: 0.2, g: 10, d: 1 }).a).toBeCloseTo(22 / 7);
    expect(pulley({ m1: 8, m2: 2, angle: 0, mus: 0.4, muk: 0.3, g: 10, d: null })).toMatchObject({ a: 0, T: 20 });
    expect(pulley({ m1: 10, m2: 1, angle: 30, mus: 0, muk: 0, g: 10, d: null })).toMatchObject({ a: expect.closeTo(40 / 11), T: expect.closeTo(150 / 11) });
    expect(train(2, 3, 25, 0.2, 10)).toMatchObject({ a: 3, T: 10 });
    expect(elevator(60, -10, 10).N).toBe(0);
  });

  it("circles", () => {
    expect(loop(0.5, 0.8, 7, 10, "string")).toMatchObject({ full: true, top: expect.closeTo(Math.sqrt(17)) });
    expect(loop(0.5, 0.8, 5, 10, "track")).toMatchObject({ full: false, top: null });
    expect(cone(1, 60, 1, 10).period).toBeCloseTo(2 * Math.PI * Math.sqrt(0.05));
    expect(curve(50, 0.8, 15, 1200, 10).max).toBeCloseTo(20);
  });

  it("energy: the unknown may be anywhere", () => {
    expect(energy({ m: 2, h1: 5 }, "v2", 10, 0).value).toBeCloseTo(10);
    expect(energy({ m: 0.1, x1: 0.2, k: 200 }, "h2", 10, 0).value).toBeCloseTo(4);
    expect(energy({ m: 3, v1: 6, mu: 0.3 }, "d", 10, 0).value).toBeCloseTo(6);
    expect(energy({ m: 3, v1: 6, d: 6 }, "mu", 10, 0).value).toBeCloseTo(0.3);
    expect(energy({ m: 2, v1: 5, k: 800 }, "x2", 10, 0).value).toBeCloseTo(0.25);
    expect(energy({ v1: 5, k: 800, x2: 0.25 }, "m", 10, 0).value).toBeCloseTo(2);
    expect(energy({ m: 2, v1: 3, v2: 7 }, "W", 10, 0).value).toBeCloseTo(40);
    expect(() => energy({ m: 2, h1: 1, h2: 3 }, "v2", 10, 0)).toThrow(/אנרגיה/);
    expect(lift(500, 12, 20, 75, 10).input).toBeCloseTo(4000);
  });

  it("collisions keep the momentum", () => {
    expect(collision({ m1: 2, v1: 6, m2: 4, v2: 0, kind: "elastic" })).toMatchObject({ u1: -2, u2: 4, lost: 0 });
    expect(collision({ m1: 3, v1: 4, m2: 2, v2: -5, kind: "plastic" })).toMatchObject({ u1: expect.closeTo(0.4), lost: expect.closeTo(48.6) });
    expect(collision({ m1: 1, v1: 5, m2: 1, v2: -3, kind: "elastic" })).toMatchObject({ u1: -3, u2: 5 });
    expect(() => collision({ m1: 1, v1: 1, m2: 1, v2: 3, kind: "elastic" })).toThrow(/לא מתנגשים/);
    expect(ballistic(0.01, 1.99, 400, 1, 10).h).toBeCloseTo(0.2);
    expect(impulse(0.2, 15, -10, 0.02).F).toBeCloseTo(-250);
  });

  it("oscillations, satellites and rigid bodies", () => {
    expect(springMass(0.5, 200, 0.1, 0.06, null).T).toBeCloseTo(Math.PI / 10);
    expect(pendulumTask(1.6, 60, 0.3, 10)).toMatchObject({ v: expect.closeTo(4) });
    const station = orbit({ M: null, R: 6.37e6, g0: 9.8, h: 4e5, T: null });
    expect(station.T / 60).toBeCloseTo(92.7, 0);
    const still = orbit({ M: 5.972e24, R: 6.371e6, g0: null, h: null, T: 86164 });
    expect(still.r / 1e6).toBeCloseTo(42.16, 1);
    expect(rolling("sphere", 30, 1.4, 10)).toMatchObject({ a: expect.closeTo(5 / 1.4), v: expect.closeTo(Math.sqrt(20)) });
    expect(heavyPulley(2, 3, 2, 10)).toMatchObject({ a: expect.closeTo(10 / 6) });
    expect(drag(2, 0.5, 4, 10).v).toBeCloseTo(40 * (1 - Math.exp(-1)));
  });
});

describe("the simulations of mechanics", () => {
  it("agree with the formulas", () => {
    expect(flight({ h: 0, v0: 20, angle: 45, g: 10 }).range).toBeCloseTo(40);
    expect(flight({ h: 0, v0: 20, angle: 30, g: 10 }).range).toBeCloseTo(flight({ h: 0, v0: 20, angle: 60, g: 10 }).range);
    expect(afterCrash({ m1: 2, m2: 4, v1: 6, v2: 0, e: 1 })).toMatchObject({ u1: -2, u2: 4 });
    // the known expansion of the period: 1 + θ²/16 + 11θ⁴/3072
    const q = (40 * Math.PI) / 180;
    expect(truePeriod(1, 10, 40) / smallPeriod(1, 10)).toBeCloseTo(1 + q ** 2 / 16 + (11 * q ** 4) / 3072, 4);
    // after one exact period the swing is back where it started
    const s = { L: 1, deg: 40, g: 10, b: 0, t: 1 };
    const list = swing(s);
    const i = Math.round((truePeriod(1, 10, 40) / (3 * smallPeriod(1, 10))) * (list.length - 1));
    expect(list[i][0]).toBeCloseTo(q, 3);
  });
});
