import { inscribed } from "./inscribed";
import { riemannSim } from "./riemann";
import { secant } from "./secant";
import { ltr, text } from "./svg";
import { trials } from "./trials";
import { H, readState, W, type Sim, type SimId, type SimState } from "./types";
import { unitWave } from "./unitWave";

// each simulation knows its own state; the rest of the app only passes it around
export const SIMS = { inscribed, secant, riemann: riemannSim, "unit-wave": unitWave, trials } as unknown as Record<SimId, Sim<SimState>>;
export const SIM_LIST = Object.values(SIMS);

/** Everything is revealed. Used where answers aren't covered. */
export const ALL = "*";
export const isShown = (shown: readonly string[]) => (fact: string) => shown.includes(ALL) || shown.includes(fact);

/** Library cards that have a simulation, with the state it opens in. Card ids never change. */
export const CARD_SIMS: Record<string, { sim: SimId; state?: SimState }> = {
  "geo.circle/inscribed": { sim: "inscribed" },
  "geo.circle/diameter": { sim: "inscribed", state: { a: 180, b: 0, p: 70 } },
  "geo.circle/cyclic": { sim: "inscribed", state: { a: 200, b: 320, p: 90 } },
  "calc.derivative/definition": { sim: "secant" },
  "calc.derivative/tangent": { sim: "secant", state: { tangent: true } },
  "inf.derivative/differentiable": { sim: "secant" },
  "calc.integral/fundamental": { sim: "riemann" },
  "inf.riemann/darboux": { sim: "riemann", state: { kind: "lower" } },
  "inf.riemann/criterion": { sim: "riemann", state: { kind: "upper" } },
  "inf.riemann/sum": { sim: "riemann", state: { kind: "right" } },
  "inf.riemann/ftc": { sim: "riemann" },
  "trig.identities/pythagorean": { sim: "unit-wave", state: { fn: "both" } },
  "trig.equations/sin": { sim: "unit-wave", state: { fn: "sin", deg: 30 } },
  "trig.equations/cos": { sim: "unit-wave", state: { fn: "cos", deg: 60 } },
  "prob.binomial/bernoulli": { sim: "trials", state: { mode: "series" } },
  "prob.binomial/binomial-expectation": { sim: "trials", state: { mode: "series" } },
  "prob.discrete-dist/binomial": { sim: "trials", state: { mode: "series" } },
  "prob.limits/wlln": { sim: "trials", state: { mode: "share" } },
};

/** A drawing that can't be made (a saved formula that no longer reads) must not take the board down with it. */
export function drawSim(id: SimId, saved: Partial<SimState> | undefined, shown: readonly string[]) {
  const sim = SIMS[id];
  const state = readState(sim.initial, saved);
  try {
    return { state, view: sim.draw(state, isShown(shown)), controls: sim.controls(state) };
  } catch (e) {
    const message = (e as Error).message;
    return { state, view: { svg: "", handles: [], facts: [], note: /[א-ת]/.test(message) ? message : "אי אפשר לצייר את ההדמיה עם הפונקציה הזאת" }, controls: [] };
  }
}

/** The simulation as a still picture, for previews, thumbnails and the PDF. Covered values stay out of it. */
export function simPicture(id: SimId, saved: Partial<SimState> | undefined, shown: readonly string[]): { svg: string; width: number; height: number } {
  const { view } = drawSim(id, saved, shown);
  const facts = view.facts.filter((f) => isShown(shown)(f.id));
  const height = H + (facts.length ? 14 + facts.length * 26 : 0);
  const body = [
    `<rect width="${W}" height="${height}" fill="#ffffff"/>`,
    view.svg,
    ...view.handles.map((h) => `<circle cx="${h.x.toFixed(1)}" cy="${h.y.toFixed(1)}" r="7" fill="${h.color}" stroke="#ffffff" stroke-width="2"/>`),
    ...facts.map((f, i) => text(W - 20, H + 18 + i * 26, `${f.label}: ${/[א-ת]/.test(f.value) ? f.value : ltr(f.value)}`, { anchor: "end" })),
  ].join("");
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${height * 2}" viewBox="0 0 ${W} ${height}">${body}</svg>`, width: W, height };
}
