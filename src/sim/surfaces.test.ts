import { describe, expect, it } from "vitest";
import { evaluate } from "../investigate/expr";
import { readSurface } from "../multi/common";
import { field, level } from "./contour";
import { lagrangeSim, levelSim, trackOf } from "./surfaces";
import { drawSim, SIMS } from "./index";
import { integralTex, sweep } from "./sweep";
import type { SimId, SimState } from "./types";

const grid = { left: -3, right: 3, bottom: -3, top: 3, nx: 90, ny: 90 };
const facts = (id: SimId, s: SimState) => Object.fromEntries(drawSim(id, s, ["*"]).view.facts.map((f) => [f.id, f.value]));

describe("level curves", () => {
  it("lie on the curve, and a circle is one closed chain", () => {
    const f = (x: number, y: number) => x * x + y * y;
    const chains = level(field(f, grid), 4);
    expect(chains).toHaveLength(1);
    expect(chains[0][0]).toEqual(chains[0][chains[0].length - 1]);
    for (const [x, y] of chains[0]) expect(Math.abs(f(x, y) - 4)).toBeLessThan(0.01);
  });
  it("a hyperbola has two parts, and a pole isn't a curve", () => {
    expect(level(field((x, y) => x * y, grid), 1)).toHaveLength(2);
    expect(level(field((x) => 1 / (x - 0.01), grid), 0)).toHaveLength(0);
  });
});

describe("the three simulations", () => {
  const IDS: SimId[] = ["level", "lagrange", "sweep"];
  const check = (id: SimId, s: SimState, name: string) => {
    const v = drawSim(id, s, ["*"]).view;
    expect(v.svg.length, name).toBeGreaterThan(300);
    expect(v.svg + v.facts.map((f) => f.value).join(), name).not.toMatch(/NaN|undefined|Infinity/);
    for (const h of v.handles) expect(h.x >= 0 && h.x <= 640 && h.y >= 0 && h.y <= 380, `${name} ${h.id}`).toBe(true);
  };
  it("draw, play to the end and can be dragged anywhere, in every example", () => {
    for (const id of IDS) {
      const sim = SIMS[id];
      const pick = sim.controls(sim.initial)[0];
      if (pick.kind !== "choice") throw new Error("examples expected");
      expect(pick.value, id).toBe("0");
      for (const [value, title] of pick.options) {
        const first = pick.set(value);
        for (const start of id === "sweep" ? [first, { ...first, order: "y" }] : [first]) {
          let s = sim.start?.(start) ?? start;
          let done = false;
          for (let i = 0; i < 400 && !done; i++) {
            if (i % 30 === 0) check(id, s, `${id} ${title}`);
            ({ state: s, done } = sim.step(s, 0.05));
          }
          expect(done, `${id} ${title}`).toBe(true);
          check(id, s, `${id} ${title} end`);
          expect(sim.step(sim.start?.(s) ?? s, 0.01).done).toBe(false);
          for (const h of sim.draw(start, () => true).handles) for (const [x, y] of [[0, 0], [640, 380], [320, 190], [100, 300], [610, 20]]) check(id, sim.drag(start, h.id, x, y), `${id} ${title} drag`);
        }
      }
    }
  });
  it("the directional derivative is largest along the gradient, and zero along the level curve", () => {
    const s = { ...levelSim.initial, f: "x^2+y^2", x: 1, y: 1 };
    expect(Number(facts("level", { ...s, t: 45 }).slope.replace("≈ ", ""))).toBeCloseTo(2 * Math.SQRT2, 2);
    expect(facts("level", { ...s, t: 135 }).slope).toBe("0");
    expect(facts("level", { ...s, f: "\\sqrt{x^2+y^2}", x: 0, y: 0 }).grad).toBe("לא קיים");
  });
  it("the road follows the constraint, and the gradients are parallel at the extreme value", () => {
    const s = lagrangeSim.initial;
    const track = trackOf(s);
    const g = readSurface("x^2+y^2");
    for (const [x, y] of track.points) expect(evaluate(g, { x, y })).toBeCloseTo(5, 6);
    const best = track.values.indexOf(Math.max(...track.values));
    expect(track.values[best]).toBeCloseTo(5, 2);
    expect(facts("lagrange", { ...s, t: track.at[best] }).angle).toMatch(/מקבילים/);
  });
  it("a sum under the integral is in brackets", () => {
    expect(integralTex({ ...sweep.initial, f: "x^2+y^2" })).toContain("\\left(x^{2}+y^{2}\\right)");
    expect(integralTex({ ...sweep.initial, f: "xy" })).not.toContain("left");
  });
  it("both orders sweep the same area", () => {
    const areas: Record<string, string> = { "x^2": "1/6", "0": "2", "y^2": "7/6" };
    const pick = sweep.controls(sweep.initial)[0];
    if (pick.kind !== "choice") throw new Error();
    for (const [value] of pick.options) {
      const s = pick.set(value);
      const [x, y] = (["x", "y"] as const).map((order) => facts("sweep", { ...s, order }).all);
      expect(x).toBe(y);
      if (s.high !== "√(4-x^2)") expect(x).toBe(areas[s.low]);
    }
  });
});
