import { OWN_TOOL } from "./edit";
import { expect, it } from "vitest";
import { coverage, intervals, SAMPLES } from "./coverage";
import { errors, limitFor, powerSim } from "./powerSim";
import { drawSim, SIM_GROUPS, SIM_LIST } from "./index";

const share = (state: Partial<typeof coverage.initial>) => {
  let hits = 0;
  for (let seed = 1; seed <= 40; seed++) hits += intervals({ ...coverage.initial, ...state, seed }).filter((x) => x.hit).length;
  return hits / (40 * SAMPLES);
};

it("the right intervals cover as often as promised, and S with Z doesn't", () => {
  // the standard error of the share is at most 0.7%
  for (const level of [80, 95, 99]) for (const how of ["t", "sigma"]) expect(Math.abs(share({ level, how, n: 5 }) - level / 100), `${how} ${level}`).toBeLessThan(0.022);
  expect(share({ how: "wrong", n: 5 })).toBeLessThan(0.91);
  expect(share({ how: "wrong", n: 100 })).toBeGreaterThan(0.925);
});

it("a larger sample makes shorter intervals", () => {
  const length = (n: number) => intervals({ ...coverage.initial, how: "sigma", n })[0];
  const [a, b] = [length(10), length(40)];
  expect((a.high - a.low) / (b.high - b.low)).toBeCloseTo(2, 8);
});

it("one error grows when the other one shrinks, and a larger sample helps", () => {
  const s = powerSim.initial;
  expect(errors(s).alpha).toBeCloseTo(0.05, 3);
  expect(errors(s).beta).toBeCloseTo(0.361, 2);
  const strict = { ...s, c: limitFor(s, 0.01) };
  expect(errors(strict).alpha).toBeCloseTo(0.01, 8);
  expect(errors(strict).beta).toBeGreaterThan(errors(s).beta);
  const n = powerSim.controls(s).find((c) => c.kind === "slider" && c.label.includes("n"))!;
  if (n.kind !== "slider") throw new Error();
  const more = n.set(100);
  expect(errors(more).alpha).toBeCloseTo(0.05, 3);
  expect(errors(more).beta).toBeLessThan(0.02);
});

it("both draw, play to the end and hide the answers", () => {
  for (const sim of [coverage, powerSim]) {
    let state = (sim.start as (s: object) => object)?.(sim.initial) ?? sim.initial;
    let done = false;
    for (let i = 0; i < 2000 && !done; i++) ({ state, done } = (sim.step as (s: object, dt: number) => { state: object; done: boolean })(state, 1 / 30));
    expect(done).toBe(true);
    expect(drawSim(sim.id, state as never, []).view.svg).not.toMatch(/NaN|undefined/);
  }
  expect(drawSim("power", undefined, []).view.svg).not.toContain("β =");
});

it("every simulation is in the panel", () => {
  const listed = SIM_GROUPS.flatMap((g) => g.sims);
  for (const sim of SIM_LIST) if (sim.id !== "geo" && !(sim.id in OWN_TOOL)) expect(listed, sim.id).toContain(sim.id);
});
