import { describe, expect, it } from "vitest";
import { behaviour } from "../letters/study";
import { cartesian, cis, mul, pow } from "./complexSims";
import { drawSim, SIMS } from "./index";
import { casesOn } from "./parameters";
import { partial, pieces, term } from "./seriesArea";
import { build, turns } from "./slopeGraph";

describe("a geometric series as an area", () => {
  it.each([0.5, 1 / 3, 0.8])("cuts pieces in the ratio of the terms, q = %s", (q) => {
    const list = pieces(q, 9);
    list.forEach((p, i) => expect(p.w * p.h).toBeCloseTo((1 - q) * q ** i, 10));
  });
  it("adds the terms", () => {
    for (const [a, q] of [[3, 2], [4, -0.5], [2, 1]]) expect(partial({ a, q }, 6)).toBeCloseTo([1, 2, 3, 4, 5, 6].reduce((s, k) => s + term({ a, q }, k), 0), 10);
  });
});

describe("complex numbers", () => {
  it("multiplies sizes and adds angles", () => {
    const w = mul(cis(2, 30), cis(3, 45));
    expect(Math.hypot(...w)).toBeCloseTo(6, 10);
    expect((Math.atan2(w[1], w[0]) * 180) / Math.PI).toBeCloseTo(75, 10);
    expect(cartesian(mul([1, 2], [3, -1]))).toBe("5 + 5i");
  });
  it("has n roots that give the number back", () => {
    for (let k = 0; k < 5; k++) { const back = pow(cis(32 ** (1 / 5), (40 + 360 * k) / 5), 5); const z = cis(32, 40); expect(back[0]).toBeCloseTo(z[0], 8); expect(back[1]).toBeCloseTo(z[1], 8); }
  });
});

it("a function and its derivative always fit", () => {
  for (const nodes of [[{ x: -2, y: 2 }, { x: 1, y: -1 }], [{ x: -3, y: -1 }, { x: 0, y: 2 }, { x: 2, y: 2.5 }], [{ x: 1, y: -2 }]]) {
    const { f, df } = build(nodes, 1);
    for (const p of nodes) { expect(f(p.x)).toBeCloseTo(p.y, 6); expect(df(p.x)).toBeCloseTo(0, 6); }
    for (let x = -4.05; x < 4; x += 0.37) expect((f(x + 1e-5) - f(x - 1e-5)) / 2e-5).toBeCloseTo(df(x), 3);
    for (const x of turns(df, -5, 5)) expect((df(x + 1e-3) - df(x - 1e-3)) / 2e-3).toBeCloseTo(0, 1);
  }
});

describe("the values of a letter where the graph changes its kind", () => {
  it.each([
    ["f(x)=x^3-3ax", [0]],
    ["f(x)=x^2-2ax+4", [-2, 2]],
    ["f(x)=\\frac{x^2+a}{x-1}", [-1, 0]],
    ["f(x)=xe^{ax}", [0]],
  ])("%s", (latex, at) => {
    const marks = casesOn(behaviour(latex), "a", { a: 1 }, 5).marks.map((m) => m.at + 0);
    expect(marks.length).toBe(at.length);
    marks.forEach((m, i) => expect(m).toBeCloseTo(at[i], 6));
  });
});

it("draws the six new simulations", () => {
  for (const id of ["series-area", "stairs", "complex-product", "complex-power", "slope-graph", "parameters"]) {
    expect(Object.keys(SIMS)).toContain(id);
    const sim = SIMS[id as keyof typeof SIMS];
    expect(drawSim(id as never, sim.initial as never, ["*"]).view, id).toBeTruthy();
  }
});
