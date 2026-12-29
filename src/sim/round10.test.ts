import { describe, expect, it } from "vitest";
import { beam, forcesOf } from "./beam";
import { converge, familyOf } from "./converge";
import { drawSim, SIMS } from "./index";
import { pValue, pValueSim, statistic } from "./pValue";
import type { SimId, SimState } from "./types";
import { cellOf, imageArea, warp, warpOf } from "./warp";

const r = String.raw;
const clean = (t: string) => t.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
const draw = (id: SimId, s: SimState = {}) => SIMS[id].draw({ ...SIMS[id].initial, ...s }, () => true);
const facts = (id: SimId, s: SimState = {}) => Object.fromEntries(draw(id, s).facts.map((f) => [f.id, clean(f.value)]));
const good = (id: SimId, state: SimState, title: string) => {
  const v = draw(id, state);
  expect(v.svg, title).not.toMatch(/NaN|undefined|Infinity/);
  for (const h of v.handles) expect(h.x > 0 && h.x < 640 && h.y > 0 && h.y < 380, `${title} ${h.id} ${h.x} ${h.y}`).toBe(true);
};

it.each(["converge", "warp", "p-value", "beam"] as const)("%s: every choice draws, plays to the end and can be played again", (id) => {
  const sim = SIMS[id];
  for (const c of sim.controls(sim.initial)) {
    if (c.kind !== "choice" && c.kind !== "tools") continue;
    for (const [value, title] of c.options) {
      let state = c.set(value);
      expect((sim.controls(state).find((x) => x.label === c.label) as { value: string } | undefined)?.value ?? value, title).toBe(value);
      good(id, state, title);
      state = sim.start!(state);
      let done = false;
      for (let i = 0; i < 400 && !done; i++) {
        ({ state, done } = sim.step(state, 0.1));
        if (i % 7 === 0 || done) good(id, state, title);
      }
      expect(done, title).toBe(true);
      expect(sim.step(sim.start!(state), 0.01).done, title).toBe(false);
    }
  }
}, 30000);

describe("a sequence of functions", () => {
  const of = (latex: string, range: string, kind = "sequence", first = 1) => familyOf({ kind, latex, range, first });
  it("knows the limit and the greatest distance from it", () => {
    for (const [latex, range, f, sup] of [
      ["x^n", "[0,1)", () => 0, () => 1],
      ["x^n", "[0,1]", (x: number) => (x === 1 ? 1 : 0), () => 1],
      ["x^n", "[0,1/2]", () => 0, (n: number) => 0.5 ** n],
      [r`\frac{nx}{1+n^2x^2}`, "[0,2]", () => 0, () => 0.5],
      [r`\frac{x}{1+nx^2}`, "R", () => 0, (n: number) => 1 / (2 * Math.sqrt(n))],
      [r`\frac{nx}{1+nx}`, "[0,1]", (x: number) => (x ? 1 : 0), () => 1],
      [r`\sqrt{x^2+\frac{1}{n}}`, "R", Math.abs, (n: number) => 1 / Math.sqrt(n)],
      [r`\arctan(nx)`, "R", (x: number) => (Math.sign(x) * Math.PI) / 2, () => Math.PI / 2],
      [r`\left(1+\frac{x}{n}\right)^n`, "[0,2]", Math.exp, (n: number) => Math.exp(2) - (1 + 2 / n) ** n],
      [r`\frac{x^n}{n!}`, "[-1,1]", () => 0, (n: number) => 1 / [1, 1, 2, 6, 24, 120, 720, 5040][n]],
    ] as const) {
      const F = of(latex, range);
      for (const x of [0, 0.01, 0.3, 0.5]) expect(F.f(x), `${latex} ${x}`).toBeCloseTo((f as (x: number) => number)(x), 4);
      for (const n of [1, 2, 5, 7]) expect(F.gap(n).y, `${latex} ${n}`).toBeCloseTo((sup as (n: number) => number)(n), 4);
    }
  });
  it("says when it's uniform, also when the hill is thin or in the middle", () => {
    for (const [latex, range, verdict] of [
      ["x^n", "[0,1)", "not"], ["x^n", "[0,0.99]", "uniform"], [r`\frac{\sin(nx)}{n}`, "R", "uniform"], [r`\frac{x}{n}`, "[0,3]", "uniform"], [r`\frac{x}{n}`, "R", "not"],
      [r`\frac{nx}{1+n^2x^2}`, "[1,3]", "uniform"], [r`\frac{n\left(x-\frac{1}{2}\right)}{1+n^2\left(x-\frac{1}{2}\right)^2}`, "[0,1]", "not"], [r`\arctan(n(x-0.3))`, "[0,1]", "not"],
      [r`n^2x(1-x)^n`, "[0,1]", "not"], [r`x(1-x)^n`, "[0,1]", "uniform"], [r`\left(1+\frac{x}{n}\right)^n`, "R", "not"],
    ]) expect(of(latex, range).verdict, `${latex} ${range}`).toBe(verdict);
    expect(of(r`\frac{x}{n}`, "R").gap(4).y).toBe(Infinity);
  });
  it("finds the first N for ε, and only one that holds from there on", () => {
    const F = of("x^n", "[0,0.8]");
    expect(F.reach(0.2)).toBe(8);
    expect(F.gap(7).y).toBeGreaterThan(0.2);
    expect(of(r`\frac{\sin(nx)}{n}`, "R").reach(0.01)).toBe(101);
    expect(of("x^n", "[0,1)").reach(0.2)).toBeNull();
    // it isn't uniform, but a wide strip holds all of them
    expect(of(r`\frac{nx}{1+n^2x^2}`, "[0,2]").reach(0.6)).toBe(1);
  });
  it("the partial sums of a series", () => {
    const g = of("x^n", "[0,1)", "series", 0);
    expect([g.f(0.5), g.at(2, 0.5), g.gap(3).y, g.verdict, g.reach(1)]).toEqual([2, 1.75, Infinity, "not", null]);
    const h = of("x^n", "[-1/2,1/2]", "series", 0);
    expect(h.gap(3).y).toBeCloseTo(0.125, 9);
    expect([h.verdict, h.reach(0.1)]).toEqual(["uniform", 4]);
    const e = of(r`\sum_{n=0}^{\infty}\frac{x^n}{n!}`, "[-2,2]", "series");
    expect(e.first).toBe(0);
    expect(e.f(2)).toBeCloseTo(Math.exp(2), 9);
    // a sum without a formula: Σ sin(nx)/n² at π/2 is Catalan's constant
    expect(of(r`\frac{\sin(nx)}{n^2}`, r`[0,2\pi]`, "series").f(Math.PI / 2)).toBeCloseTo(0.915966, 5);
    const j = of(r`\frac{x^2}{\left(1+x^2\right)^n}`, "[-1,1]", "series", 0);
    expect([j.f(0), j.verdict]).toEqual([0, "not"]);
    expect(j.f(0.01)).toBeCloseTo(1.0001, 6);
    expect(j.gap(5).y).toBeCloseTo(1, 5);
  });
  it("a limit that jumps at an end, close numbers, and slow series", () => {
    for (const [latex, range, verdict, f1] of [
      [r`x^{\frac{1}{n}}`, "[0,1]", "not", 1], [r`\sqrt[n]{x}`, "(0,1]", "not", 1], [r`x^{\frac{1}{n}}`, "[0.1,1]", "uniform", 1],
      [r`n^2\left(1-\cos\frac{x}{n}\right)`, "[0,3]", "uniform", 0.5], [r`\frac{x^n}{1+x^n}`, "[0,2]", "not", 0.5], [r`nxe^{-nx^2}`, "[0,1]", "not", 0],
    ] as const) {
      const F = of(latex, range);
      expect([F.verdict, F.f(1)], `${latex} ${range}`).toEqual([verdict, expect.closeTo(f1, 4)]);
    }
    expect(of(r`\sqrt[n]{x}`, "(0,1]").gap(5).y).toBeCloseTo(1, 6);
    expect(of(r`n\left(\sqrt{x+\frac{1}{n}}-\sqrt{x}\right)`, "(0,2]").gap(5).y).toBe(Infinity);
    for (const [latex, range, x, y] of [
      [r`\frac{x}{n^2}`, "[0,20]", 6, Math.PI ** 2], [r`\frac{1}{n^x}`, "[1.2,3]", 1.2, 5.5915824], [r`\frac{(-1)^nx}{\sqrt{n}}`, "[0,1]", 1, -0.6048986], [r`\frac{\sin(nx)}{n}`, r`[0,2\pi]`, 1, (Math.PI - 1) / 2],
    ] as const) expect(of(latex, range, "series").f(x), latex).toBeCloseTo(y, 3);
    // the harmonic series and 1/(n ln n) are slow too, and they don't converge
    for (const latex of [r`\frac{x}{n}`, r`\frac{x}{n\ln n}`]) expect(() => of(latex, "[1,2]", "series", 2), latex).toThrow("בכל הקטע");
    // near 0 the sum isn't found, and there it's the farthest
    expect(facts("converge", { kind: "series", latex: r`\frac{\sin(nx)}{n}`, range: r`[0,2\pi]` })).toMatchObject({ sup: expect.stringMatching(/^לפחות/), N: "לא הוכרע" });
    expect(of("x^n", "[0,0.999]", "series", 0).reach(0.5)).toBeNaN();
  });
  it("reads powers that are typed by hand", () => {
    expect(of("x^12/n", "[0,1]").at(2, 0.9)).toBeCloseTo(0.9 ** 12 / 2, 12);
    expect(of("e^(-nx)", "[1,2]").at(2, 1)).toBeCloseTo(Math.exp(-2), 12);
    expect(of("x^(2(n+1))", "[0,1/2]").at(1, 0.5)).toBeCloseTo(0.5 ** 4, 12);
    expect(of("x^{2n}", "[0,1/2]").at(1, 0.5)).toBeCloseTo(0.25, 12);
  });
  it("throws the reason when there is no limit, and keeps the controls", () => {
    expect(() => of("(-1)^n x", "[0,1]")).toThrow("לא מתכנסת בכל הקטע");
    expect(() => of("x^n", "[0,2]")).toThrow("לא מתכנסת");
    expect(() => of("x^n", "[0,2]", "series")).toThrow("מתבדר");
    expect(() => of("x^2", "[0,1]")).toThrow("x וגם n");
    const { view, controls } = drawSim("converge", { latex: "x^", range: "[0,1" }, []);
    expect(view.note).toBeTruthy();
    expect(controls.length).toBeGreaterThan(3);
  });
  it("covers the numbers, and the strip is dragged", () => {
    expect(facts("converge")).toEqual({ sup: "1", N: "אין כזה", verdict: "לא, רק נקודתית" });
    const [h] = converge.draw(converge.initial, () => false).handles;
    const wide = converge.drag(converge.initial, "eps", h.x, h.y - 30);
    expect(wide.eps).toBeGreaterThan(converge.initial.eps);
    expect(converge.drag(converge.initial, "eps", h.x, 379).eps).toBeGreaterThan(0);
  });
});

describe("a change of variables", () => {
  const of = (x: string, y: string, us = "0, 2", vs = "0, 2") => ({ ...warp.initial, x, y, us, vs });
  it("knows the Jacobian, with u and v or r and θ, typed with or without LaTeX", () => {
    expect(warpOf(of(r`r\cos\theta`, r`r\sin\theta`, "0, 3", "0, 2π")).jacobian).toBe("r");
    expect(warpOf(of("r cos θ", "r sin θ", "0, 3", "0, 2π")).jacobian).toBe("r");
    expect(warpOf(of("2u+v", "u+2v")).jacobian).toBe("3");
    expect(warpOf(of("v", "u")).J(1, 1)).toBe(-1);
    expect(warpOf(of("uv", "u^2-v^2")).J(1, 2)).toBeCloseTo(-10);
  });
  it("the area of the picture is right, and its ratio comes to |J|", () => {
    // a piece of a ring: (r₂² − r₁²)/2 · Δθ
    const s = { ...warp.initial, u: 1, v: 0.5, du: 1, dv: 1 };
    expect(imageArea(s)).toBeCloseTo(1.5, 9);
    const at = { ...of("u^2-v^2", "2uv"), u: 1, v: 0.5 };
    const off = [0.4, 0.2, 0.1].map((d) => Math.abs(imageArea({ ...at, du: d, dv: d }) / (d * d) - 5));
    expect(off[1]).toBeLessThan(off[0]);
    expect(off[2]).toBeLessThan(0.7);
  });
  it("the cell stays inside the ranges and doesn't turn over", () => {
    const far = warp.drag(warp.initial, "p", 0, 0);
    expect(cellOf(far)).toMatchObject({ u: 0 });
    expect(far.v + far.dv).toBeCloseTo(2 * Math.PI);
    const small = warp.drag(warp.initial, "q", 0, 380);
    expect(small.du).toBeGreaterThan(0);
    expect(small.dv).toBeGreaterThan(0);
  });
  it("throws the reason", () => {
    expect(() => warpOf(of("a+b", "u"))).toThrow("u ו-v");
    expect(() => warpOf(of("u", "v", "2, 0"))).toThrow("הקטן קודם");
    expect(() => warpOf(of(r`\sqrt{-1-u^2}`, "v"))).toThrow("לא מוגדרת");
    good("warp", of(r`\frac{1}{u}`, r`\ln v`), "1/u");
  });
});

describe("a p-value", () => {
  const s = pValueSim.initial;
  it("is the area beyond the result, in the direction of H₁", () => {
    expect(statistic(s)).toBeCloseTo(1.6);
    expect(pValue(s)).toBeCloseTo(0.1096, 4);
    expect(pValue({ ...s, tail: "right" })).toBeCloseTo(0.0548, 4);
    expect(pValue({ ...s, tail: "left" })).toBeCloseTo(0.9452, 4);
    // t₈: 2.306 is the value of the table for 0.05
    expect(pValue({ ...s, law: "t", n: 9, sd: "3", mu: "0", mean: "2.306" })).toBeCloseTo(0.05, 4);
  });
  it("the decision changes exactly where the border of α is", () => {
    const at = (mean: string) => facts("p-value", { mean, sd: "6", n: 36, mu: "0" }).answer;
    expect([at("1.95"), at("1.97"), at("-1.97")]).toEqual(["לא דוחים את H₀", "דוחים את H₀", "דוחים את H₀"]);
  });
  it("is dragged by round means, and a wrong field says which", () => {
    const [h] = pValueSim.draw(s, () => false).handles;
    expect(pValueSim.drag(s, "x", h.x, h.y).mean).toBe("104");
    expect(Number(pValueSim.drag(s, "x", 640, 0).mean)).toBeGreaterThan(110);
    expect(drawSim("p-value", { sd: "0" }, []).view.note).toMatch("חיובית");
    expect(drawSim("p-value", { mean: "" }, []).view.note).toMatch("ממוצע");
    good("p-value", { mean: "300" }, "far");
  });
  it("a small standard error beside a large mean", () => {
    const small = { ...s, mu: "1000", mean: "1000", sd: "2", n: 100 };
    let [state, done, frames] = [pValueSim.start!(small), false, 0];
    while (!done && frames++ < 2000) ({ state, done } = pValueSim.step(state, 1 / 60));
    expect([done, Number(state.mean)]).toEqual([true, expect.closeTo(1000.8, 6)]);
    for (const mean of ["1000.4", "1000.8", "999.6"]) expect(pValueSim.draw(small, () => false).svg).toContain(`${mean}<`);
    // an arrow key moves the handle by 7
    const left = { ...s, tail: "left", mu: "500", sd: "20", n: 25, mean: "492" };
    const [h] = pValueSim.draw(left, () => false).handles;
    expect([-7, 7].map((d) => Number(pValueSim.drag(left, "x", h.x + d, h.y).mean))).toEqual([expect.closeTo(491.6, 1), expect.closeTo(492.4, 1)]);
  });
});

describe("a beam", () => {
  const s = beam.initial;
  it("the forces and the moments add up to zero", () => {
    for (const loads of ["3,200", "2,150;6,250", "0,50;10,80;7,300"]) {
      const two = { ...s, loads };
      const F = forcesOf(two);
      expect(F.A + F.B).toBeCloseTo(F.W);
      expect(F.A * two.a + F.B * two.b).toBeCloseTo(F.moment);
      const cable = { ...s, mode: "cable", loads };
      const C = forcesOf(cable);
      const [sin, cos] = [Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)];
      expect(C.T * sin * cable.hook).toBeCloseTo(C.moment);
      expect([C.V + C.T * sin, C.H - C.T * cos]).toEqual([expect.closeTo(C.W), expect.closeTo(0)]);
    }
  });
  it("tips where a support would have to pull", () => {
    const at = (x: number) => forcesOf({ ...s, own: 100, a: 1, b: 7, loads: `${x},200` }).tips;
    // 200·(x − 7) = 100·2
    expect([at(7.9), at(8), at(8.1)]).toEqual([0, 0, 1]);
    expect(forcesOf({ ...s, a: 6, b: 9, loads: "" }).tips).toBe(-1);
    expect(forcesOf({ ...s, mode: "seesaw", own: 0, loads: "2,200;9,150" }).tips).toBe(0);
    expect(forcesOf({ ...s, mode: "seesaw", own: 0, loads: "2,200;9,160" }).tips).toBe(1);
  });
  it("supports don't cross, weights stay on the beam, and at most three are added", () => {
    expect(beam.drag(s, "a", 600, 0).a).toBe(8);
    expect(beam.drag(s, "b", 0, 0).b).toBe(2);
    expect(beam.drag(s, "w0", 700, 0).loads).toBe("10,200");
    let state = s;
    for (let i = 0; i < 5; i++) {
      const add = beam.controls(state).find((c) => c.kind === "button" && c.label === "הוסף משקולת");
      if (add?.kind === "button") state = add.apply();
    }
    expect(state.loads.split(";")).toHaveLength(3);
    good("beam", state, "three");
  });
  it("the forces are only in the picture when they are uncovered", () => {
    expect(facts("beam")).toMatchObject({ A: "200 N", B: "100 N" });
    const covered = beam.draw(s, () => false).svg;
    expect(covered).toBe(beam.draw({ ...s, loads: s.loads }, () => false).svg);
    expect(beam.draw(s, (id) => id === "A").svg).not.toBe(covered);
  });
});
