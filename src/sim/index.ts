import { geo } from "../geo/sim";
import { buildDynamic } from "../geo/templates";
import { bayesSim } from "./bayes";
import { beam } from "./beam";
import { bounds } from "./bounds";
import { cltSim } from "./cltSim";
import { complexPower, complexProduct } from "./complexSims";
import { cobweb } from "./cobweb";
import { converge } from "./converge";
import { composeSim } from "./compose";
import { objective } from "./objective";
import { pathsSim } from "./paths";
import { pValueSim } from "./pValue";
import { warp } from "./warp";
import { coverage } from "./coverage";
import { ftc } from "./ftc";
import { gridPaths } from "./gridPaths";
import { inscribed } from "./inscribed";
import { integralTest } from "./integralTest";
import { inverse } from "./inverse";
import { ivt } from "./ivt";
import { limitSim } from "./limit";
import { detSim, eigenSim, linearMap, projection } from "./linear";
import { density } from "./density";
import { improper } from "./improper";
import { ellipseSim, repeatSim } from "./linearMore";
import { locusSim } from "./locus";
import { mapping } from "./mapping";
import { markovSim } from "./markov";
import { meanValue } from "./meanValue";
import { compareSim } from "./compare";
import { numberline } from "./numberline";
import { normalSim } from "./normalSim";
import { optimumSim } from "./optimum";
import { arcLength } from "./arcLength";
import { arrivals } from "./arrivals";
import { poissonLimit } from "./poissonLimit";
import { powerSim } from "./powerSim";
import { riemannSim } from "./riemann";
import { secant } from "./secant";
import { sequence } from "./sequence";
import { parametersSim } from "./parameters";
import { phase } from "./phase";
import { sandwich } from "./sandwich";
import { seriesArea } from "./seriesArea";
import { slope } from "./slope";
import { slopeGraph } from "./slopeGraph";
import { solid } from "./solid";
import { bodySim, type BodyState } from "./space/bodySim";
import { frontOf, type Kind } from "./space/bodies";
import { camFor, linesSim } from "./space/linesSim";
import { coneSim } from "./space/coneSim";
import { directional } from "./space/directional";
import { gram } from "./space/gramSim";
import { sectionSim } from "./space/sectionSim";
import { slice } from "./space/slice";
import { uvwSim } from "./space/uvwSim";
import { spring } from "./spring";
import { stairs } from "./stairs";
import { crossSim } from "./space/crossSim";
import { fourSim } from "./space/fourSim";
import { sumSim } from "./sum";
import { ltr, text } from "./svg";
import { lagrangeSim, levelSim } from "./surfaces";
import { collisionSim, motion, pendulum, projectileSim } from "./mechanics";
import { motionGraphs } from "./motionGraphs";
import { sweep } from "./sweep";
import { taylorSim } from "./taylorSim";
import { areaRulesSim } from "./areaRules";
import { river } from "./river";
import { reflect } from "./reflect";
import { motionCard, wordMotion } from "./wordMotion";
import { rootsSim } from "./roots";
import { fourierSim } from "./fourier";
import { heatSim, stringSim } from "./separation";
import { tracerSim } from "./tracer";
import { ratesSim } from "./rates";
import { tripleSim } from "./triple";
import { transformSim } from "./transform";
import { trials } from "./trials";
import { H, readState, W, type Sim, type SimId, type SimState } from "./types";
import { beamSim, chargesSim, circuitSim, rcSim, resonanceSim } from "./electricity";
import { uniform } from "./uniform";
import { regressionSim } from "./regression";
import { twoBases } from "./twoBases";
import { twoTriangles } from "./twoTriangles";
import { unitWave } from "./unitWave";
import { waves } from "./waves";
import { circles } from "./circles/circlesSim";
import { walkSim } from "./walk";
import { flowSim, workSim } from "./vectorField";

// each simulation knows its own state; the rest of the app only passes it around
export const SIMS = {
  geo, inscribed, "unit-wave": unitWave,
  secant, limit: limitSim, "mean-value": meanValue, optimum: optimumSim, taylor: taylorSim, riemann: riemannSim, solid,
  ivt, uniform, inverse, compose: composeSim, objective, paths: pathsSim, ftc,
  sequence, cobweb, "integral-test": integralTest,
  trials, bayes: bayesSim, normal: normalSim, clt: cltSim,
  bounds, poisson: poissonLimit, arrivals, sum: sumSim,
  markov: markovSim, walk: walkSim,
  coverage, power: powerSim, regression: regressionSim,
  "two-triangles": twoTriangles, "two-bases": twoBases,
  projection, cross: crossSim, "four-spaces": fourSim, det: detSim, "linear-map": linearMap, eigen: eigenSim, ellipse: ellipseSim, "power-steps": repeatSim,
  level: levelSim, lagrange: lagrangeSim, sweep, work: workSim, flow: flowSim,
  slope, spring, phase,
  motion, "motion-graphs": motionGraphs, projectile: projectileSim, pendulum, collision: collisionSim, river,
  charges: chargesSim, circuit: circuitSim, rc: rcSim, cyclotron: beamSim, resonance: resonanceSim,
  stairs, "series-area": seriesArea, "complex-product": complexProduct, "complex-power": complexPower, "slope-graph": slopeGraph, parameters: parametersSim,
  body: bodySim, section: sectionSim, "cone-cut": coneSim, lines: linesSim, uvw: uvwSim, locus: locusSim, transform: transformSim, fourier: fourierSim, heat: heatSim, string: stringSim,
  roots: rootsSim, "area-rules": areaRulesSim,
  tracer: tracerSim, rates: ratesSim, triple: tripleSim,
  improper, directional, density, converge, warp, "p-value": pValueSim, beam, gram, waves, circles, sandwich, "arc-length": arcLength, slice, mapping, "grid-paths": gridPaths, "word-motion": wordMotion, reflect,
  numberline,
  compare: compareSim,
} as unknown as Record<SimId, Sim<SimState>>;
export const SIM_LIST = Object.values(SIMS);

/** How the panel is divided. Dynamic geometry has a tool of its own. */
export const SIM_GROUPS: { title: string; sims: SimId[] }[] = [
  { title: "פונקציות וגרפים", sims: ["mapping", "transform", "compose", "tracer", "objective", "word-motion"] },
  { title: "גבולות, רציפות ונגזרות", sims: ["limit", "sandwich", "ivt", "uniform", "inverse", "secant", "slope-graph", "mean-value", "taylor", "roots", "optimum", "rates", "parameters"] },
  { title: "אינטגרלים", sims: ["riemann", "area-rules", "ftc", "improper", "arc-length", "solid"] },
  { title: "סדרות וטורים", sims: ["stairs", "series-area", "sequence", "cobweb", "integral-test", "converge", "fourier", "circles"] },
  { title: "מספרים מרוכבים", sims: ["complex-product", "complex-power"] },
  { title: "שני משתנים", sims: ["level", "directional", "paths", "lagrange", "sweep", "warp", "triple"] },
  { title: "שדות וקטוריים", sims: ["work", "flow"] },
  { title: "משוואות דיפרנציאליות", sims: ["slope", "spring", "phase", "heat", "string"] },
  { title: "מכניקה", sims: ["motion-graphs", "motion", "projectile", "river", "pendulum", "waves", "collision", "beam"] },
  { title: "חשמל ומגנטיות", sims: ["charges", "circuit", "rc", "cyclotron", "resonance"] },
  { title: "הסתברות", sims: ["grid-paths", "trials", "bayes", "poisson", "arrivals", "density", "slice", "normal", "sum", "bounds", "clt", "markov", "walk"] },
  { title: "סטטיסטיקה", sims: ["regression", "coverage", "p-value", "power"] },
  { title: "וקטורים ולינארית", sims: ["projection", "cross", "gram", "det", "two-bases", "linear-map", "four-spaces", "eigen", "power-steps", "ellipse"] },
  { title: "גאומטריה במרחב", sims: ["body", "section", "cone-cut", "lines", "uvw"] },
  { title: "גאומטריה וטריגונומטריה", sims: ["inscribed", "two-triangles", "unit-wave", "locus", "reflect"] },
];

/** What fits the program of 4 units. */
export const FOUR_SIMS: readonly SimId[] = ["transform", "secant", "riemann", "optimum", "normal", "regression", "inscribed", "two-triangles", "word-motion"];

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
const lines = (what: string) => ({ sim: "lines" as const, state: { what, ...camFor({ ...linesSim.initial, what }) } });
const solidFigure = (kind: Kind, state: Partial<BodyState>) => ({ sim: "body" as const, state: { kind, ...frontOf(kind), ...state } as SimState });
const charge = { mode: "charge", a: "2, 0, 0", b: "0, 2, 0" };
export const CARD_SIMS: Record<string, { sim: SimId; state?: SimState }> = {
  "space.angles/line-plane": { sim: "body" }, "space.angles/find": { sim: "body" }, "space.angles/perpendicular": solidFigure("pyramid4", { a: 6, b: 6, h: 4, show: "drop" }),
  "space.angles/planes": solidFigure("pyramid4", { a: 6, b: 6, h: 4, pick: "plane" }), "space.solids/box": { sim: "body" }, "space.solids/cube": { sim: "section" },
  "space.solids/prism": solidFigure("prism", { a: 4, b: 4, h: 5 }), "space.solids/pyramid": solidFigure("pyramid4", { a: 6, b: 6, h: 4 }), "space.solids/equal-edges": solidFigure("pyramid3", { a: 6, h: 5 }),
  "space.round/cylinder": solidFigure("cylinder", { a: 3, h: 5, show: "net" }), "space.round/cone": solidFigure("cone", { a: 3, h: 4, show: "net" }),
  "linalg.inner/gramschmidt": { sim: "gram" }, "linalg.inner/ex-gramschmidt": { sim: "gram" },
  "vec.basics/decompose": { sim: "uvw" }, "vec.basics/division": { sim: "uvw" }, "vec.basics/between": { sim: "uvw" },
  "vec.lines/two-lines": lines("skew"), "vec.lines/angle": lines("skew"), "vec.lines/point-line": lines("off"), "vec.lines/point-line-f": lines("off"), "vec.lines/skew": lines("skew"), "vec.lines/skew-steps": lines("skew"), "space.angles/skew": lines("skew"),
  "vec.planes/line-plane": lines("cut"), "vec.planes/line-plane-angle": lines("cut"), "vec.planes/planes-angle": lines("planes"), "vec.planes/intersection": lines("planes"), "vec.planes/point-plane": lines("point"), "vec.planes/foot": lines("point"),
  "ana.parabola/equation": { sim: "cone-cut", state: { tilt: 45, beta: 45, h: 2 } }, "ana.ellipse/equation": { sim: "cone-cut" },
  "ana.parabola/tangent": { sim: "reflect", state: { kind: "parabola", u: 4 } }, "ana.ellipse/tangent": { sim: "reflect" }, "ana.ellipse/radii": { sim: "reflect" },
  "word.motion/meeting": { sim: "word-motion", state: motionCard("meeting") }, "word.motion/average": { sim: "word-motion", state: motionCard("round") }, "word.motion/river": { sim: "word-motion", state: motionCard("river") },
  "ana.locus/steps": { sim: "locus" }, "ana.locus/known": { sim: "locus" }, "ana.locus/midpoints": { sim: "locus", state: { kind: "chords", ax: 2, ay: 0, bx: 0, by: 0, k: 4, deg: 60 } },
  "ana.parabola/definition": { sim: "locus", state: { kind: "directrix", ax: 1, ay: 0, k: -1, px: 3, py: 1 } }, "ana.ellipse/definition": { sim: "locus", state: { kind: "sum", ax: -3, ay: 0, bx: 3, by: 0, k: 10, px: 2, py: 2 } },
  "cx.locus/steps": { sim: "locus", state: { kind: "z", cond: "|z-1|=|z+i|", px: 3, py: 2 } }, "cx.locus/bisector": { sim: "locus", state: { kind: "z", cond: "|z-1|=|z+i|", px: 3, py: 2 } }, "cx.locus/circle": { sim: "locus", state: { kind: "z", cond: "|z-3|=2|z|", px: 2, py: 3 } },
  "calc.related/shift": { sim: "transform" }, "calc.related/scale": { sim: "transform", state: { latex: "f(x)=\\sin x", A: 2, B: 2, C: 0, D: 0 } }, "calc.related/negative": { sim: "transform", state: { A: -1, C: 0, D: 0 } },
  "fs.fourier/series": { sim: "fourier" }, "fs.fourier/coefficients": { sim: "fourier" }, "fs.fourier/dirichlet": { sim: "fourier", state: { x: 0 } }, "fs.fourier/parseval": { sim: "fourier" }, "fs.fourier/example-x": { sim: "fourier", state: { rows: "x~-π~π", x: 2 } },
  "fs.fourier/general-period": { sim: "fourier", state: { rows: "0~-2~0;1~0~1;0~1~2", n: 8, x: 0.5 } },
  "em.field/lines": { sim: "charges" }, "em.field/point": { sim: "charges", state: { charges: "3,0,0" } }, "em.field/sum": { sim: "charges", state: { charges: "3,-2,0;3,2,0" } },
  "em.potential/equipotential": { sim: "charges", state: { levels: true } }, "em.potential/many": { sim: "charges", state: { charges: "3,-2,0;3,2,0", px: 0, py: 0, levels: true } },
  "em.current/same": { sim: "circuit" }, "em.current/power-choice": { sim: "circuit", state: { R1: 6, R2: 12, R3: 4 } }, "em.circuits/emf": { sim: "circuit", state: { r: 2, R1: 4, R2: 6, R3: 3 } },
  "em.rc/charge": { sim: "rc" }, "em.rc/discharge": { sim: "rc", state: { up: false } }, "em.rc/ends": { sim: "rc", state: { t: 0.2 } },
  "em.particles/radius": { sim: "cyclotron" }, "em.particles/independent": { sim: "cyclotron", state: { v: 4 } }, "em.particles/selector": { sim: "cyclotron", state: { E: 2 } }, "em.magnetic/no-work": { sim: "cyclotron" },
  "em.phasors/resonance": { sim: "resonance" }, "em.phasors/lead-lag": { sim: "resonance", state: { f: 100 } }, "em.phasors/rlc": { sim: "resonance" },
  ...Object.fromEntries(Object.entries(FIGURES).map(([card, id]) => [card, figure(id)])),
  "geo.circle/inscribed": { sim: "inscribed" },
  "geo.circle/diameter": { sim: "inscribed", state: { a: 180, b: 0, p: 70 } },
  "calc.optimization/steps": { sim: "optimum" },
  "s4.instead/optimization": { sim: "optimum" },
  "s4.instead/links": { sim: "optimum", state: { kind: "circle", p1: 5, p2: 0, x: 3, from: 3, to: 3 } },
  "s4.normal/z": { sim: "normal", state: { kind: "below", z1: 1 } },
  "s4.normal/between": { sim: "normal" },
  "calc.optimization/geometry": { sim: "optimum", state: { kind: "circle", p1: 5, p2: 0, x: 3, from: 3, to: 3 } },
  "calc.optimization/distance": { sim: "optimum", state: { kind: "distance", p1: 4, p2: 0, x: 1, from: 1, to: 1 } },
  "calc.optimization/graph-segment": { sim: "optimum", state: { kind: "segment", p1: 2, p2: 3, x: 0, from: 0, to: 0 } },
  "seq.arithmetic/sum-ends": { sim: "stairs" },
  "seq.arithmetic/sum": { sim: "stairs" },
  "seq.arithmetic/naturals": { sim: "stairs", state: { a: 1, d: 1, n: 6 } },
  "seq.geometric/infinite": { sim: "series-area" },
  "cx.polar/product": { sim: "complex-product" },
  "cx.locus/rotation": { sim: "complex-product", state: { zx: 0, zy: 1, wx: 3, wy: 1 } },
  "cx.polar/de-moivre": { sim: "complex-power" },
  "cx.polar/roots": { sim: "complex-power", state: { mode: "roots", r: 8, deg: 0, n: 3 } },
  "cx.polar/sum-roots": { sim: "complex-power", state: { mode: "roots", r: 1, deg: 0, n: 6 } },
  "calc.derivative/definition": { sim: "secant" },
  "calc.derivative/tangent": { sim: "secant", state: { tangent: true } },
  "inf.derivative/differentiable": { sim: "secant" },
  "calc.integral/fundamental": { sim: "riemann" },
  "inf.riemann/darboux": { sim: "riemann", state: { kind: "lower" } },
  "inf.riemann/criterion": { sim: "riemann", state: { kind: "upper" } },
  "inf.riemann/sum": { sim: "riemann", state: { kind: "right" } },
  "inf.sequences/sandwich": { sim: "sandwich", state: { kind: "seq", low: "-\\frac{1}{n}", mid: "\\frac{\\sin n}{n}", high: "\\frac{1}{n}", t: 0.15 } }, "inf.limits/arithmetic": { sim: "sandwich" },
  "inf.applications/arc-length": { sim: "arc-length" }, "vf.line/length": { sim: "arc-length", state: { kind: "path", f: "(\\cos t,\\sin t)", from: "0", to: "2π" } }, "prob.joint/conditional": { sim: "slice" }, "prob.condexp/conditional-expectation": { sim: "slice", state: { f: "2", low: "x", high: "1" } },
  "inf.riemann/ftc": { sim: "ftc" },
  "inf.riemann/ftc-proof": { sim: "ftc" },
  "inf.riemann/mean": { sim: "ftc", state: { mean: true, x: 1.5 } },
  "inf.applications/average": { sim: "ftc", state: { mean: true, x: 1.5 } },
  "inf.applications/variable-limits": { sim: "ftc" },
  "inf.continuity/ivt": { sim: "ivt" },
  "inf.continuity/ivt-proof": { sim: "ivt" },
  "inf.continuity/root": { sim: "ivt" },
  "inf.continuity/ivt-direction": { sim: "ivt", state: { latex: "f(x)=x^3-3x", a: -2.2, b: 2, y: 0.5, left: -2.5, right: 2.5 } },
  "inf.uniform/uniform": { sim: "uniform" },
  "inf.uniform/cantor": { sim: "uniform", state: { latex: "f(x)=x^2", left: 0, right: 3, eps: 1, delta: 0.16, x: 1 } },
  "inf.uniform/open": { sim: "uniform", state: { latex: "f(x)=\\frac{1}{x}", left: 0, right: 3, eps: 0.5, delta: 0.4, x: 2.4 } },
  "inf.uniform/disprove": { sim: "uniform", state: { latex: "f(x)=x^2", left: 0, right: 5, ray: true, eps: 2, delta: 0.6, x: 0.8 } },
  "inf.uniform/unbounded-derivative": { sim: "uniform" },
  "inf.functions/inverse": { sim: "inverse" },
  "inf.functions/composition": { sim: "compose" },
  "inf.functions/injective": { sim: "inverse", state: { latex: "f(x)=x^2", a: 0, b: 2, x: 1, left: -1, right: 4 } },
  "inf.functions/arcs": { sim: "inverse", state: { latex: "f(x)=\\sin x", a: -1.5708, b: 1.5708, x: 0.6, left: -2, right: 2 } },
  "inf.continuity/inverse": { sim: "inverse" },
  "inf.derivative/inverse": { sim: "inverse" },
  "inf.sequences/limit": { sim: "sequence" },
  "inf.sequences/epsilon-proof": { sim: "limit", state: { claim: "\\lim_{n\\to\\infty}\\frac{2n+1}{n+3}=2", eps: 0.4 } },
  "inf.sequences/infinite": { sim: "limit", state: { claim: "\\lim_{n\\to\\infty}(n^2-3n)=\\infty", K: 40 } },
  "inf.sequences/e": { sim: "sequence", state: { latex: "a_n=\\left(1+\\frac{1}{n}\\right)^n", eps: 0.2 } },
  "inf.sequences/recursion": { sim: "cobweb" },
  "inf.sequences/recursion-exists": { sim: "cobweb", state: { latex: "f(x)=x^2", first: 1.1, left: -0.2, right: 4 } },
  "inf.cauchy/subsequence": { sim: "sequence", state: { latex: "a_n=(-1)^n\\left(1+\\frac{1}{n}\\right)", eps: 0.4, L: 1 } },
  "inf.cauchy/limsup": { sim: "sequence", state: { latex: "a_n=(-1)^n\\left(1+\\frac{1}{n}\\right)", eps: 0.4, L: 1 } },
  "inf.cauchy/diverge": { sim: "sequence", state: { latex: "a_n=(-1)^n\\left(1+\\frac{1}{n}\\right)", eps: 0.4, L: 1 } },
  "inf.cauchy/consecutive": { sim: "sequence", state: { latex: "a_n=\\sqrt{n}", eps: 0.5, L: 4 } },
  "inf.tests/integral": { sim: "integral-test" },
  "inf.series/harmonic": { sim: "integral-test" },
  "inf.series/p-series": { sim: "integral-test", state: { latex: "f(x)=\\frac{1}{x^2}", side: "below" } },
  "me.kinematics/position": { sim: "motion" },
  "me.kinematics/throw-up": { sim: "motion", state: { x0: 0, v0: 20, a: -10, end: 4 } },
  "me.kinematics/relative": { sim: "river" },
  "me.graphs/slope": { sim: "motion-graphs", state: { kind: "steady", points: "0,0; 3,6; 5,6; 9,-2", seeX: true, seeV: false, help: true } },
  "me.graphs/area": { sim: "motion-graphs", state: { help: true } },
  "me.graphs/shape": { sim: "motion", state: { x0: 0, v0: 8, a: -4, end: 5 } },
  "me.projectile/steps": { sim: "projectile" },
  "me.projectile/path": { sim: "projectile", state: { h: 15, angle: 40 } },
  "me.projectile/range": { sim: "projectile", state: { h: 0, angle: 30, twin: true } },
  "me.projectile/horizontal": { sim: "projectile", state: { h: 20, v0: 15, angle: 0 } },
  "me.momentum/conservation": { sim: "collision" },
  "me.momentum/plastic": { sim: "collision", state: { e: 0 } },
  "me.momentum/elastic-rest": { sim: "collision", state: { m1: 1, m2: 6 } },
  "me.momentum/equal": { sim: "collision" },
  "me.oscillation/pendulum": { sim: "pendulum", state: { deg: 8 } },
  "me.oscillation/amplitude": { sim: "pendulum", state: { deg: 80 } },
  "me.oscillation/spring": { sim: "spring", state: { b: 0, k: 1, F: 0, w: 1, y0: 1.5, v0: 0 } },
  "me.energy/conservation": { sim: "pendulum", state: { deg: 60 } },
  "trig.identities/pythagorean": { sim: "unit-wave", state: { fn: "both" } },
  "trig.equations/sin": { sim: "unit-wave", state: { fn: "sin", deg: 30 } },
  "trig.equations/cos": { sim: "unit-wave", state: { fn: "cos", deg: 60 } },
  "prob.binomial/bernoulli": { sim: "trials", state: { mode: "series" } },
  "prob.binomial/binomial-expectation": { sim: "trials", state: { mode: "series" } },
  "prob.discrete-dist/binomial": { sim: "trials", state: { mode: "series" } },
  "inf.limits/epsilon-delta": { sim: "limit" },
  "inf.limits/epsilon-delta-proof": { sim: "limit", state: { claim: "\\lim_{x\\to 2}x^2=4", eps: 1 } },
  "inf.limits/at-infinity": { sim: "limit", state: { claim: "\\lim_{x\\to\\infty}\\frac{3x-1}{x+2}=3", eps: 0.5 } },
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
  "linalg.eigen/eigenspace": { sim: "eigen", state: { deg: 45 } },
  "linalg.eigen/powers": { sim: "power-steps", state: { a: 1, b: 1, c: 1, d: 0, x: 1, y: 0, unit: false } },
  "linalg.bilinear/quadratic": { sim: "level", state: { f: "5x^2+4xy+2y^2", size: 3, x: 1, y: 0.5 } },
  "linalg.bilinear/quadratic2": { sim: "level", state: { f: "x^2+4xy+y^2", size: 3, x: 1, y: 0.5 } },
  "inf.derivative/parametric": { sim: "tracer" },
  "inf.derivative/implicit": { sim: "rates" },
  "mi.triple/triple": { sim: "triple", state: { kind: "tetra", sys: "cart" } },
  "mi.triple/triple-bounds": { sim: "triple", state: { kind: "tetra", sys: "cart" } },
  "mi.triple/cylindrical": { sim: "triple", state: { kind: "cone", sys: "cyl" } },
  "mi.triple/spherical": { sim: "triple", state: { kind: "icecream", sys: "sph" } },
  "mi.polar/polar-area": { sim: "tracer", state: { kind: "polar", latex: "1+\\cos\\theta", from: "0", to: "2π", t: 2, tangent: false, area: true, wheel: "none" } },
  "linalg.det/2x2": { sim: "det" },
  ...Object.fromEntries(["linalg.maps/def", "linalg.maps/ranknullity", "linalg.maps/ex-linmap"].map((card) => [card, { sim: "four-spaces" as const }])),
  "vec.basics/cross": { sim: "cross" }, "vec.basics/cross-area": { sim: "cross" }, "vec.basics/triple": { sim: "cross", state: { a: "2, 0, 0", b: "0.5, 2, 0", c: "0.5, 0.5, 2", box: true } },
  "em.magnetic/force-charge": { sim: "cross", state: charge }, "em.magnetic/right-hand": { sim: "cross", state: charge }, "em.magnetic/force-wire": { sim: "cross", state: { mode: "wire", a: "1.5, 1.5, 0", b: "0, 2, 0" } },
  "me.rotation/angular": { sim: "cross", state: { mode: "momentum", a: "2, 0, 0", b: "0, 2, 0" } },
  "linalg.maps/changebasis": { sim: "two-bases" },
  "trig.plane/ambiguous": { sim: "two-triangles" },
  "trig.plane/sine-law": { sim: "two-triangles" },
  ...Object.fromEntries(["s4.regression/scatter", "s4.regression/r-meaning", "s4.regression/line", "stat.regression/model", "stat.regression/line", "stat.regression/r"].map((card) => [card, { sim: "regression" as const }])),
  "stat.regression/least-squares": { sim: "regression", state: { guess: true } },
  "linalg.maps/repmatrix": { sim: "linear-map" },
  "linalg.eigen/def": { sim: "eigen" },
  "linalg.eigen/charpoly2": { sim: "eigen" },
  "prob.moments/markov": { sim: "bounds" },
  "prob.moments/chebyshev": { sim: "bounds", state: { kind: "chebyshev", of: "normal", a: 2 } },
  "prob.moments/which-bound": { sim: "bounds" },
  "prob.discrete-dist/poisson-limit": { sim: "poisson" },
  "prob.discrete-dist/poisson": { sim: "poisson" },
  "prob.continuous-dist/poisson-process": { sim: "arrivals" },
  "prob.continuous-dist/exponential": { sim: "poisson", state: { mode: "times" } },
  "prob.sums/convolution": { sim: "sum" },
  "prob.sums/convolution-steps": { sim: "sum" },
  "prob.sums/closed": { sim: "sum", state: { of: "normal", s: 1 } },
  "prob.sums/sum-densities": { sim: "sum" },
  "stat.sampling/mean": { sim: "clt" },
  "stat.intervals/definition": { sim: "coverage" },
  "stat.intervals/meaning": { sim: "coverage" },
  "stat.intervals/z-or-t": { sim: "coverage", state: { n: 5 } },
  "stat.testing/errors": { sim: "power" },
  "stat.testing/power": { sim: "power" },
  "stat.testing/tradeoff": { sim: "power" },
  "stat.testing/power-steps": { sim: "power" },
  "mv.functions/level": { sim: "level" },
  "mv.functions/no-limit": { sim: "paths" },
  "mv.functions/lines": { sim: "paths", state: { f: "\\frac{x^2y}{x^4+y^2}", shape: "up", k: 1 } },
  "mv.functions/has-limit": { sim: "paths", state: { f: "\\frac{x^2y}{x^2+y^2}" } },
  "mv.gradient/gradient": { sim: "level" },
  "mv.gradient/directional": { sim: "directional" },
  "mv.gradient/directional-angle": { sim: "directional", state: { f: "x^2-y^2" } },
  "inf.improper/definition": { sim: "improper" },
  "inf.improper/split": { sim: "improper", state: { latex: "f(x)=\\frac{1}{\\sqrt{x}}", from: "0", to: "1", b: 0.5 } },
  "fs.uniform/pointwise": { sim: "converge" },
  "fs.uniform/uniform": { sim: "converge" },
  "fs.uniform/check": { sim: "converge", state: { latex: "\\frac{nx}{1+n^2x^2}", range: "[0,2]" } },
  "fs.uniform/disprove": { sim: "converge", state: { latex: "\\frac{nx}{1+n^2x^2}", range: "[0,2]" } },
  "fs.uniform/limits": { sim: "converge", state: { latex: "\\arctan(nx)", range: "R", eps: 0.5 } },
  "fs.power/uniform-inside": { sim: "converge", state: { kind: "series", latex: "x^n", first: 0, range: "[0,1)", eps: 0.5 } },
  "mi.jacobian/jacobian": { sim: "warp" },
  "mi.jacobian/change": { sim: "warp" },
  "mi.jacobian/list": { sim: "warp" },
  "mi.jacobian/ellipse": { sim: "warp", state: { x: "3r\\cos θ", y: "2r\\sin θ", us: "0, 1", u: 0.5, du: 0.25 } },
  "mi.polar/polar": { sim: "warp" },
  "mi.polar/jacobian-r": { sim: "warp" },
  "stat.testing/p-value": { sim: "p-value" },
  "stat.testing/p-meaning": { sim: "p-value" },
  "stat.testing/one-or-two": { sim: "p-value", state: { border: true } },
  "me.rotation/statics": { sim: "beam" },
  "me.rotation/torque": { sim: "beam", state: { mode: "seesaw", loads: "2,200;9,150", own: 0 } },
  "prob.continuous/cdf": { sim: "density", state: { kind: "exponential", p1: 0.5, t: 2, u: 4 } },
  "prob.continuous/quantile": { sim: "density", state: { kind: "exponential", p1: 0.5, mode: "inverse" } },
  "prob.continuous/constant": { sim: "density", state: { kind: "typed", t: 2, u: 2.5 } },
  "prob.discrete/cdf": { sim: "density", state: { kind: "die", p1: 6 } },
  "mv.gradient/perpendicular": { sim: "level", state: { f: "xy" } },
  "mv.gradient/steepest": { sim: "level", state: { f: "x^2+4y^2", x: 2, y: 0.5 } },
  "mv.extrema/critical": { sim: "level", state: { f: "x^3-3x+y^2", size: 3, x: -1, y: 0 } },
  "mv.lagrange/lagrange": { sim: "lagrange" },
  "mv.lagrange/steps": { sim: "lagrange", state: { f: "xy", g: "\\frac{x^2}{8}+\\frac{y^2}{2}=1" } },
  "mv.lagrange/distance": { sim: "lagrange", state: { f: "x^2+y^2", g: "x+2y=5", size: 5, t: 0.1 } },
  "mi.double/vertical": { sim: "sweep" },
  "mi.double/horizontal": { sim: "sweep", state: { order: "y" } },
  "mi.double/bounds": { sim: "sweep" },
  "mi.double/swap": { sim: "sweep", state: { order: "y" } },
  "vf.line/work": { sim: "work" },
  "vf.line/direction": { sim: "work", state: { two: false } },
  "vf.conservative/theorem": { sim: "work" },
  "vf.conservative/not-enough": { sim: "work", state: { p: "\\frac{-y}{x^2+y^2}", q: "\\frac{x}{x^2+y^2}", ax: 2, ay: 0, bx: -2, by: 0, mx: 0, my: 1.6, nx: 0, ny: -1.6 } },
  "vf.gauss/div": { sim: "flow" },
  "vf.gauss/meaning": { sim: "flow" },
  "vf.stokes/rot": { sim: "flow", state: { show: "rot", p: "-y", q: "x" } },
  "vf.stokes/meaning": { sim: "flow", state: { show: "rot", p: "y", q: "0", x: 0, y: 1 } },
  "de.basics/field": { sim: "slope" },
  "de.basics/general": { sim: "slope", state: { f: "2x", x: 1, y: 1.5, left: -3, right: 3, low: -2, high: 4 } },
  "de.basics/euler": { sim: "slope", state: { show: "euler" } },
  "de.existence/theorem": { sim: "slope", state: { f: "x^2+y^2", x: 0, y: 0, left: -2, right: 2, low: -2, high: 2 } },
  "de.existence/no-crossing": { sim: "slope", state: { f: "y(1-y)", x: 0, y: 0.5, left: -4, right: 4, low: -1, high: 2 } },
  "de.existence/not-unique": { sim: "slope", state: { f: "3\\sqrt[3]{y^2}", x: 0, y: 0, left: -2, right: 2, low: -2, high: 2 } },
  "de.existence/blow-up": { sim: "slope", state: { f: "y^2", x: 0, y: 1, left: -3, right: 3, low: -4, high: 4 } },
  "de.models/logistic": { sim: "slope", state: { f: "y(1-y)", x: -2, y: 0.2, left: -4, right: 4, low: -1, high: 2 } },
  "de.models/orthogonal": { sim: "slope", state: { f: "-\\frac{x}{y}", x: 0, y: 2 } },
  "de.constant/characteristic": { sim: "spring" },
  "de.oscillations/spring": { sim: "spring" },
  "de.oscillations/damping": { sim: "spring", state: { b: 2 } },
  "de.oscillations/resonance": { sim: "spring", state: { b: 0, F: 0.3, w: 1, y0: 0 } },
  "de.guess/resonance": { sim: "spring", state: { b: 0, F: 0.3, w: 1, y0: 0 } },
  "de.systems/definition": { sim: "phase" },
  "de.systems/real": { sim: "phase", state: { f: "-2x+y", g: "x-2y", x: 2.4, y: -1.2 } },
  "de.systems/complex": { sim: "phase", state: { f: "-\\frac{x}{4}-2y", g: "2x-\\frac{y}{4}", x: 2.7, y: 0 } },
  "de.systems/double": { sim: "phase", state: { f: "-x+y", g: "-y", x: -2.4, y: 2.4 } },
  "inf.functions/function": { sim: "mapping" },
  "prob.binomial/choose": { sim: "grid-paths" }, "prob.counting/identities": { sim: "grid-paths" }, "inf.sup/newton": { sim: "grid-paths" },
  "de.phase/plane": { sim: "phase", state: { f: "-\\frac{x}{4}-2y", g: "2x-\\frac{y}{4}", x: 2.7, y: 0 } },
  "de.phase/types": { sim: "phase", state: { show: "many" } },
  "de.phase/draw": { sim: "phase", state: { show: "many" } },
  "de.phase/stability": { sim: "phase", state: { f: "2y", g: "-x", x: 2.1, y: 0 } },
  "de.nonlinear/steps": { sim: "phase", state: { f: "x(3-x-2y)", g: "y(2-x-y)", left: -0.5, right: 4.5, low: -0.5, high: 4.5, x: 0.3, y: 0.4 } },
  "de.nonlinear/integral": { sim: "phase", state: { f: "y", g: "-\\sin x", left: -6, right: 6, low: -4, high: 4, x: 1.4, y: 0 } },
  "de.nonlinear/predator": { sim: "phase", state: { f: "x(2-y)", g: "y(x-1)", left: -0.5, right: 5.5, low: -0.5, high: 5.5, x: 1, y: 1 } },
  "de.nonlinear/nullclines": { sim: "phase", state: { f: "x(3-x-2y)", g: "y(2-x-y)", left: -0.5, right: 4.5, low: -0.5, high: 4.5, x: 0.3, y: 0.4, show: "null" } },
  "prob.markov/matrix": { sim: "markov", state: { P: "0.8 0.2; 0.4 0.6", names: "שמש, גשם" } },
  "prob.markov/distribution": { sim: "markov", state: { mode: "law" } },
  "prob.markov-states/recurrent": { sim: "markov", state: { P: "1/2 1/2 0 0; 1/4 1/4 1/2 0; 0 0 1/2 1/2; 0 0 1/4 3/4" } },
  "prob.markov-states/period": { sim: "markov", state: { P: "0 1 0; 0 0 1; 1 0 0", mode: "law" } },
  "prob.markov-limit/limit": { sim: "markov", state: { mode: "law" } },
  "prob.markov-limit/ergodic": { sim: "markov", state: { mode: "walk" } },
  "prob.random-walk/definition": { sim: "walk" },
  "prob.random-walk/moments": { sim: "walk", state: { p: 0.6 } },
  "prob.random-walk/recurrence": { sim: "walk", state: { n: 200 } },
  "prob.random-walk/segment": { sim: "markov", state: { P: "2/3 1/3 0 0; 2/3 0 1/3 0; 0 2/3 0 1/3; 0 0 2/3 1/3", names: "0,1,2,3" } },
  "prob.limits/wlln": { sim: "trials", state: { mode: "share" } },
};

/** A drawing that can't be made (a saved formula that no longer reads) must not take the board down with it. */
/** The fields stay when the picture can't be drawn, so that what was typed in them can be put right. */
const controlsOf = (sim: Sim<SimState>, state: SimState) => { try { return sim.controls(state); } catch { return []; } };
export function drawSim(id: SimId, saved: Partial<SimState> | undefined, shown: readonly string[]) {
  const sim = SIMS[id];
  const state = readState(sim.initial, saved);
  try {
    return { state, view: sim.draw(state, isShown(shown)), controls: sim.controls(state) };
  } catch (e) {
    const message = (e as Error).message;
    return { state, view: { svg: "", handles: [], facts: [], note: /[א-ת]/.test(message) ? message : "אי אפשר לצייר את ההדמיה עם הפונקציה הזאת" }, controls: controlsOf(sim, state) };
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
    ...view.handles.map((h) => `<circle cx="${h.x.toFixed(1)}" cy="${h.y.toFixed(1)}" r="7" fill="${h.hollow ? "#ffffff" : h.color}" stroke="${h.hollow ? h.color : "#ffffff"}" stroke-width="2.5"/>`),
    ...facts.map((f, i) => text(W - 20, H + 18 + i * 26, `${f.label}: ${/[א-ת]/.test(f.value) ? f.value : ltr(f.value)}`, { anchor: "end" })),
  ].join("");
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${height * 2}" viewBox="0 0 ${W} ${height}">${body}</svg>`, width: W, height };
}
