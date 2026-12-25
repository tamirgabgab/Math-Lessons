import { geo } from "../geo/sim";
import { buildDynamic } from "../geo/templates";
import { bayesSim } from "./bayes";
import { cltSim } from "./cltSim";
import { inscribed } from "./inscribed";
import { limitSim } from "./limit";
import { detSim, eigenSim, linearMap, projection } from "./linear";
import { meanValue } from "./meanValue";
import { normalSim } from "./normalSim";
import { riemannSim } from "./riemann";
import { secant } from "./secant";
import { solid } from "./solid";
import { ltr, text } from "./svg";
import { taylorSim } from "./taylorSim";
import { trials } from "./trials";
import { H, readState, W, type Sim, type SimId, type SimState } from "./types";
import { unitWave } from "./unitWave";

// each simulation knows its own state; the rest of the app only passes it around
export const SIMS = {
  geo, inscribed, "unit-wave": unitWave,
  secant, limit: limitSim, "mean-value": meanValue, taylor: taylorSim, riemann: riemannSim, solid,
  trials, bayes: bayesSim, normal: normalSim, clt: cltSim,
  projection, det: detSim, "linear-map": linearMap, eigen: eigenSim,
} as unknown as Record<SimId, Sim<SimState>>;
export const SIM_LIST = Object.values(SIMS);

/** How the panel is divided. Dynamic geometry has a tool of its own. */
export const SIM_GROUPS: { title: string; sims: SimId[] }[] = [
  { title: "חדו״א", sims: ["secant", "limit", "mean-value", "taylor", "riemann", "solid"] },
  { title: "הסתברות", sims: ["trials", "bayes", "normal", "clt"] },
  { title: "וקטורים ולינארית", sims: ["projection", "det", "linear-map", "eigen"] },
  { title: "גאומטריה וטריגונומטריה", sims: ["inscribed", "unit-wave"] },
];

/** Everything is revealed. Used where answers aren't covered. */
export const ALL = "*";
export const isShown = (shown: readonly string[]) => (fact: string) => shown.includes(ALL) || shown.includes(fact);

/** Library cards that have a simulation, with the state it opens in. Card ids never change. */
const figure = (id: string) => ({ sim: "geo" as const, state: { doc: JSON.stringify(buildDynamic(id)) } });
const FIGURES: Record<string, string> = {
  "geo.triangles/angles": "triangle", "geo.triangles/exterior": "exterior", "geo.triangles/isosceles": "isosceles", "geo.triangles/isosceles-lines": "isosceles",
  "geo.triangles/median-hypotenuse": "hypotenuse", "geo.triangles/midline": "midline", "geo.triangles/medians": "medians", "geo.triangles/angle-bisector": "bisector",
  "geo.triangles/perpendicular-bisector": "circumcircle", "geo.triangles/altitude": "right", "geo.triangles/median-area": "median",
  "geo.quads/parallelogram": "parallelogram", "geo.quads/rhombus": "rhombus", "geo.quads/kite": "kite", "geo.quads/trapezoid-midline": "trapezoid-midline", "geo.quads/trapezoid-midline-f": "trapezoid-midline",
  "geo.similarity/thales": "thales", "geo.similarity/thales-extended": "thales",
  "geo.circle/two-tangents": "tangents", "geo.circle/tangent-chord": "tangent-chord", "geo.circle/intersecting-chords": "chords", "geo.circle/secants": "secants",
  "geo.circle/tangent-secant": "tangent-secant", "geo.circle/two-circles": "two-circles", "geo.circle/inradius": "incircle", "geo.circle/cyclic": "quadrilateral",
};
export const CARD_SIMS: Record<string, { sim: SimId; state?: SimState }> = {
  ...Object.fromEntries(Object.entries(FIGURES).map(([card, id]) => [card, figure(id)])),
  "geo.circle/inscribed": { sim: "inscribed" },
  "geo.circle/diameter": { sim: "inscribed", state: { a: 180, b: 0, p: 70 } },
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
  "inf.limits/epsilon-delta": { sim: "limit" },
  "inf.limits/epsilon-delta-proof": { sim: "limit" },
  "inf.limits/sinx": { sim: "limit", state: { latex: "\\frac{\\sin x}{x}", a: 0, eps: 0.3, left: -5, right: 5 } },
  "inf.mvt/lagrange": { sim: "mean-value" },
  "inf.mvt/rolle": { sim: "mean-value", state: { latex: "f(x)=x^3-3x", a: 0, b: 1.732, t: 0.2 } },
  "inf.taylor/polynomial": { sim: "taylor" },
  "inf.taylor/exp": { sim: "taylor", state: { latex: "f(x)=e^x", left: -4, right: 3 } },
  "inf.taylor/sin-cos": { sim: "taylor" },
  "inf.taylor/ln-geometric": { sim: "taylor", state: { latex: "f(x)=\\ln(1+x)", x: 0.5, left: -1, right: 3 } },
  "calc.volume/disk": { sim: "solid" },
  "inf.applications/volume-x": { sim: "solid" },
  "prob.conditional/conditional": { sim: "bayes" },
  "prob.conditional/bayes": { sim: "bayes" },
  "prob.conditional/total": { sim: "bayes" },
  "prob.normal/rule": { sim: "normal" },
  "prob.normal/z": { sim: "normal", state: { kind: "below", z1: 1 } },
  "prob.continuous-dist/normal": { sim: "normal" },
  "prob.limits/clt": { sim: "clt" },
  "prob.limits/binomial": { sim: "clt", state: { of: "coin", n: 30 } },
  "vec.basics/dot": { sim: "projection" },
  "vec.basics/perpendicular": { sim: "projection", state: { ux: -1, uy: 3, vx: 3, vy: 1 } },
  "vec.basics/angle": { sim: "projection" },
  "linalg.inner/projection": { sim: "projection" },
  "linalg.det/2x2": { sim: "det" },
  "linalg.maps/def": { sim: "linear-map" },
  "linalg.maps/repmatrix": { sim: "linear-map" },
  "linalg.eigen/def": { sim: "eigen" },
  "linalg.eigen/charpoly2": { sim: "eigen" },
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
