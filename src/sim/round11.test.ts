import { describe, expect, it } from "vitest";
import { ENDS, modes, readSeparation, solutionOf } from "../separation/separate";
import { HEAT_EXAMPLES, heatSim, stringSim, travelling, WAVE_EXAMPLES } from "./separation";

const clean = (svg: string) => expect(svg).not.toMatch(/NaN|Infinity|undefined/);
const value = (v: { facts: { id: string; value: string }[] }, id: string) => Number(/-?[\d.]+(?=[^\d.]*$)/.exec(v.facts.find((f) => f.id === id)!.value.replace("−", "-"))![0]);

describe("a rod that cools down", () => {
  it.each(HEAT_EXAMPLES.map((e) => [e.title, e] as const))("draws %s at every time", (_, e) => {
    for (const t of [0, 0.1, 1]) for (const first of [false, true]) {
      const v = heatSim.draw({ ...heatSim.initial, ...e.state, t, first }, () => true);
      expect(v.note).toBeUndefined();
      clean(v.svg);
    }
  });
  it("an insulated rod keeps its average, and a rod with cold ends doesn't", () => {
    const average = (state: object, t: number) => value(heatSim.draw({ ...heatSim.initial, ...state, t }, () => true), "average");
    expect(average(HEAT_EXAMPLES[1].state, 0)).toBeCloseTo(1, 2);
    expect(average(HEAT_EXAMPLES[1].state, 0.6)).toBeCloseTo(1, 2);
    expect(average(HEAT_EXAMPLES[0].state, 0.6)).toBeLessThan(0.2);
  });
  it("a function that can't be used says why, and the point stays on the rod", () => {
    const bad = heatSim.draw({ ...heatSim.initial, rows: "\\ln x~0~1" }, () => true);
    expect(bad.note).toBeTruthy();
    expect(heatSim.controls({ ...heatSim.initial, rows: "?" }).length).toBe(4);
    expect(heatSim.drag(heatSim.initial, "x", 9999, 0).x).toBe(1);
    expect(heatSim.start!({ ...heatSim.initial, t: 1 }).t).toBe(0);
  });
});
describe("a string that moves", () => {
  it.each(WAVE_EXAMPLES.map((e) => [e.title, e] as const))("draws %s", (_, e) => {
    for (const t of [0, 0.3, 1]) for (const first of [false, true]) {
      const v = stringSim.draw({ ...stringSim.initial, ...e.state, t, first, running: !first }, () => true);
      expect(v.note).toBeUndefined();
      clean(v.svg);
    }
  });
  it("after a whole period the string is back", () => {
    const v = (t: number) => value(stringSim.draw({ ...stringSim.initial, t }, () => true), "u");
    expect(v(1)).toBeCloseTo(v(0), 2);
    expect(v(0.5)).toBeCloseTo(-v(0), 2);
  });
  it("the two running waves add up to the string, with every kind of ends", () => {
    for (const ends of ENDS) {
      const p = readSeparation({ kind: "wave", ends, rows: [{ f: "x", from: "0", to: "2" }], g: "x-1", rate: "3" });
      const { right, left } = travelling(p, modes(p, 30));
      const u = solutionOf(p, modes(p, 30));
      for (const [x, t] of [[0.3, 0.1], [1.2, 0.7], [1.9, 2]]) expect(right(x, t) + left(x, t)).toBeCloseTo(u(x, t), 9);
      // each part only moves, and doesn't change its form
      expect(right(0.5, 0.2)).toBeCloseTo(right(1.1, 0.4), 9);
      expect(left(1.1, 0.2)).toBeCloseTo(left(0.5, 0.4), 9);
    }
  });
});
