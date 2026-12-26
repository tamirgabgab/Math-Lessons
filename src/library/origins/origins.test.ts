import { describe, expect, it } from "vitest";
import { near } from "../../exercises/checks/num";
import { broken } from "../../steps/broken";
import { readFormula, valueOf } from "../../units/formula";
import { BUILTIN } from "../content";
import { ORIGIN_IDS } from "./ids";
import { ORIGINS } from "./index";

/**
 * A number for each letter of a derivation, those that depend on others calculated here on their own. Every equality of its lines that
 * can be calculated has to hold. Greek letters are angles in radians unless they are something else.
 */
type At = Record<string, number>;
const [A, B, G] = ["\\alpha", "\\beta", "\\gamma"];
const { sin, cos, tan, sqrt, exp, log, PI } = Math;
/** A triangle by two sides and the angle between them. */
const triangle = (a: number, b: number, g: number): At => {
  const c = sqrt(a * a + b * b - 2 * a * b * cos(g));
  return { a, b, c, [G]: g, [A]: Math.acos((b * b + c * c - a * a) / 2 / b / c), [B]: Math.acos((a * a + c * c - b * b) / 2 / a / c) };
};
const right = (a: number, b: number): At => { const c = Math.hypot(a, b); return { a, b, c, p: (a * a) / c, q: (b * b) / c, h: (a * b) / c, [A]: Math.asin(a / c) }; };
const angles = { [A]: 0.7, [B]: 0.4, x: 0.55, y: 0.15 };

const AT: Record<string, At> = {
  "alg.basics/square": { a: 3, b: 1.7 },
  "alg.basics/diff-squares": { a: 3, b: 1.7 },
  "alg.basics/sum-cubes": { a: 3, b: 1.7 },
  "alg.equations/quadratic": { a: 2, b: -7, c: 3, x: 3, "x_1,2": 3 },
  "alg.equations/vieta": { a: 2, b: -7, c: 3, x: 1.3, x_1: 3, x_2: 0.5 },
  "alg.equations/vertex": { a: 2, b: -7, c: 3, x: 1.3, y: 2 * 1.69 - 9.1 + 3, x_v: 7 / 4, y_v: 2 * (49 / 16) - 49 / 4 + 3, "\\Delta": 25 },
  "seq.arithmetic/sum": { a_1: 3, d: 2, n: 5, a_n: 11, S_n: 35 },
  "seq.geometric/sum": { a_1: 3, q: 2, n: 5, S_n: 93 },
  "seq.geometric/infinite": { a_1: 3, q: 0.5, n: 4, S_n: 3 * (1 + 0.5 + 0.25 + 0.125) },
  "seq.general/squares": { n: 6, k: 4 },
  "exp.powers/negative": { a: 3, n: 2, m: 5 },
  "exp.powers/rational": { a: 3, n: 2, m: 5 },
  "exp.logs/product": { a: 3, x: 5, y: 7, u: log(5) / log(3), v: log(7) / log(3) },
  "exp.logs/power": { a: 3, x: 5, n: 4, u: log(5) / log(3) },
  "exp.logs/change-base": { a: 3, b: 5, c: 7, u: log(5) / log(3) },
  "exp.growth/half-life": { M_0: 80, q: 0.9, T: log(0.5) / log(0.9), t: 4, M_t: 80 * 0.9 ** 4 },
  "exp.growth/find-time": { M_0: 80, q: 0.9, t: 4, M_t: 80 * 0.9 ** 4 },
  "geo.triangles/pythagoras": right(3, 4),
  "geo.triangles/altitude": right(3, 4),
  "geo.quads/area-trapezoid": { a: 3, b: 5, h: 2, S: 8 },
  "trig.identities/pythagorean": right(3, 4),
  "trig.identities/tan-square": angles,
  "trig.identities/cos-sum": { ...angles, AB: 2 * sin(0.15) },
  "trig.identities/sin-sum": angles,
  "trig.identities/tan-sum": angles,
  "trig.identities/sin-double": angles,
  "trig.identities/cos-double": angles,
  "trig.identities/power-reduction": angles,
  "trig.identities/sin-to-product": angles,
  "trig.plane/area": { ...triangle(3, 4, 1), h: 4 * sin(1), S: 6 * sin(1) },
  "trig.plane/sine-law": (() => { const t = triangle(3, 4, 1); return { ...t, BC: 3, R: t.c / sin(1) / 2, BD: t.c / sin(1) }; })(),
  "trig.plane/cosine-law": { ...triangle(3, 4, 1), h: 4 * sin(1), CH: 4 * cos(1) },
  "trig.plane/median": (() => { const t = triangle(3, 4, 1); const m = sqrt(18 + 32 - t.c ** 2) / 2; return { ...t, m_c: m, "\\varphi": Math.acos((m * m + t.c ** 2 / 4 - 9) / (m * t.c)) }; })(),
  "ana.line/distance": { x_1: 1, x_2: 4, y_1: 2, y_2: 6, d: 5 },
  "ana.line/parallel": { [A]: 0.7, m_1: tan(0.7), m_2: -1 / tan(0.7) },
  "ana.line/point-line": { A: 3, B: 4, C: 5, x_0: 1, y_0: 2, t: -16 / 25, d: 16 / 5 },
  "ana.circle/equation": { x: 4, y: 6, a: 1, b: 2, R: 5 },
  "ana.circle/general": { D: -2, E: -4, F: -20, x: 4, y: 6, R: 5 },
  "ana.circle/tangent": { x_0: 4, y_0: 6, a: 1, b: 2, R: 5, x: 8, y: 3 },
  "ana.circle/tangency": { m: 0.75, n: 6.25, R: 5, x: -3, y: 4 },
  "ana.parabola/equation": { p: 2, x: 4, y: 4 },
  "ana.parabola/tangency": { p: 2, m: 0.5, n: 2, x: 4 },
  "ana.ellipse/equation": { a: 5, b: 4, c: 3, x: 3, y: 3.2 },
  "space.solids/equilateral": { a: 2, h: sqrt(3), S: sqrt(3), R: 2 / sqrt(3), r: 1 / sqrt(3) },
  "space.round/cone": { R: 3, h: 4, V: 12 * PI, M: 15 * PI, "\\ell": 5 },
  "space.round/sphere": { R: 3, V: 36 * PI, P: 36 * PI },
  "vec.planes/point-plane": { A: 1, B: 2, C: 2, D: 3, x_0: 1, y_0: 1, z_0: 2, t: -10 / 9, d: 10 / 3 },
  "explog.derivative/a-exp": { a: 3, x: 1.2 },
  "explog.derivative/log": { a: 3, x: 1.2 },
  "explog.derivative/ln": { x: 1.2 },
  "inf.functions/hyperbolic": { x: 1.2 },
  "inf.limits/sinx": { x: 0.8 },
  "inf.series/geometric": { a: 3, q: 0.5, N: 3, S_N: 5.625 },
  "mi.jacobian/ellipse": { a: 3, b: 2, S: 6 * PI },
  "de.models/newton": { T_s: 20, T_0: 90, u_0: 70, k: 0.3, t: 2, u: 70 * exp(-0.6) },
  "de.models/exponential": { y_0: 5, k: -0.3, t: 2, y: 5 * exp(-0.6), "T_1/2": log(2) / 0.3 },
  "de.models/logistic": (() => { const y = 50 / (1 + 4 * exp(-1)); return { K: 50, y_0: 10, A: 4, r: 0.5, t: 2, y }; })(),
  "de.constant/amplitude": { A: 5, "\\varphi": 0.6, C_1: 5 * cos(0.6), C_2: 5 * sin(0.6), [B]: 2, x: 0.3 },
  "linalg.det/2x2": { a: 2, b: 3, c: 1, d: 4, x: 5, y: 7, m: 31, n: 33 },
  "linalg.eigen/charpoly2": { a: 2, b: 3, c: 1, d: 4, "\\lambda": 1.7, p_A: 0.3 * 2.3 - 3 },
  "prob.binomial/choose": { n: 7, k: 3 },
  "prob.variables/geometric": { p: 0.4 },
  "prob.variables/uniform": { n: 6 },
  "prob.markov-limit/two-states": { a: 0.2, b: 0.3, "\\pi_1": 0.6, "\\pi_2": 0.4 },
  "s4.testing/error": { "\\sigma": 6, n: 9, "\\sigma_\\overlinex": 2 },
  "stat.testing/power-n": (() => { const [z1, z2, s, m0, m1] = [1.645, 1.28, 6, 50, 53]; const n = ((z1 + z2) * s / (m1 - m0)) ** 2; return { [`z_1-${A}`]: z1, [`z_1-${B}`]: z2, "\\sigma": s, "\\mu_0": m0, "\\mu_1": m1, n, c: m0 + z1 * s / sqrt(n) }; })(),
  "stat.regression/r2": { S_xy: 6, S_xx: 4, S_yy: 12, b_1: 1.5, SSE: 3, SST: 12, r: 6 / sqrt(48), R: 6 / sqrt(48) },
  "me.kinematics/position": { x_0: 2, v_0: 3, a: 2, t: 4, v: 11, x: 30 },
  "me.kinematics/no-time": { v_0: 3, a: 2, t: 4, v: 11 },
  "me.projectile/peak": { v_0: 20, [A]: 0.7, g: 10, y_0: 2, t: 2 * sin(0.7), "t_\\max": 2 * sin(0.7), "h_\\max": 2 + (20 * sin(0.7)) ** 2 / 20 },
  "me.projectile/range": { v_0: 20, [A]: 0.7, g: 10, t: 4 * sin(0.7), R: 40 * sin(1.4) },
  "me.projectile/path": { v_0: 20, [A]: 0.7, g: 10, x: 12, t: 12 / 20 / cos(0.7), y: 12 * tan(0.7) - 1440 / 800 / cos(0.7) ** 2 },
  "me.newton/atwood": { m_1: 2, m_2: 3, g: 10, a: 2, T: 24 },
  "me.newton/springs": { k_1: 20, k_2: 30, "k_\\parallel": 50, k_s: 12 },
  "me.friction/incline-a": { m: 2, g: 10, [A]: 0.7, "\\mu_k": 0.3, N: 20 * cos(0.7), a: 10 * (sin(0.7) - 0.3 * cos(0.7)) },
  "me.friction/critical": { m: 2, g: 10, [A]: 0.4, "\\alpha_c": 0.4, "\\mu_s": tan(0.4), f_s: 20 * sin(0.4), N: 20 * cos(0.4) },
  "me.circular/acceleration": { "\\omega": 3, r: 2, v: 6, a_r: 18 },
  "me.circular/loop-top": { m: 2, g: 10, r: 0.4, "v_\\min": 2, v: 3, N: 25 },
  "me.circular/cone": (() => { const [L, th, g, m] = [2, 0.5, 10, 3]; const r = L * sin(th); const v = sqrt(tan(th) * r * g); return { L, "\\theta": th, g, m, r, v, T_s: (m * g) / cos(th), T: (2 * PI * r) / v }; })(),
  "me.energy/kinetic": { m: 2, v_0: 3, v: 11, a: 2, x: 28, F: 4, W: 112, E_k: 121 },
  "me.energy/elastic": { k: 20, x: 0.3, F: 6, U_el: 20 * 0.045, "\\ell": 0.3 },
  "me.momentum/elastic": { m_1: 2, m_2: 1, v_1: 3, v_2: 0, u_1: 1, u_2: 4 },
  "me.momentum/elastic-rest": { m_1: 2, m_2: 1, v_1: 3, v_2: 0, u_1: 1, u_2: 4 },
  "me.oscillation/spring": { m: 2, k: 18, x: 0.3, a: -2.7, "\\omega": 3, T: (2 * PI) / 3 },
  "me.oscillation/pendulum": { L: 2.5, g: 10, "\\omega": 2, T: PI },
  "me.oscillation/speed": { m: 2, k: 18, "\\omega": 3, A: 5, x: 3, v: 12 },
  "me.gravitation/orbit": { G: 2, M: 9, m: 5, r: 2, v: 3 },
  "me.gravitation/kepler": { G: 2, M: 9, m: 5, r: 2, "\\omega": 1.5, T: (4 * PI) / 3 },
  "me.gravitation/escape": { G: 2, M: 9, m: 5, R: 4, v: 3, v_esc: 3 },
  "me.gravitation/orbit-energy": { G: 2, M: 9, m: 5, r: 2, v: 3, E_k: 22.5, E: -22.5 },
  "me.rotation/rolling-incline": { M: 2, g: 10, "\\theta": 0.5, R: 0.3, I_cm: 0.09, a: (10 * sin(0.5)) / 1.5, "\\alpha": (10 * sin(0.5)) / 0.45, f: 10 * sin(0.5) / 1.5 },
  "me.system/rocket": { v: 7, v_0: 7 - 4 * log(2.5), u: 4, m_0: 5, m: 2 },
  "me.system/drag": { m: 2, g: 10, b: 4, "v_\\infty": 5, u_0: 5, t: 0.7, u: 5 * exp(-1.4), v: 5 * (1 - exp(-1.4)) },
  "em.field/wire": { E: 3 / (4 * PI * 5), r: 2, L: 7, "\\lambda": 3, "\\varepsilon_0": 5, q_in: 21 },
  "em.capacitor/plates": { Q: 6, A: 2, "\\varepsilon_0": 0.5, E: 6, "\\sigma": 3, V: 0.6, d: 0.1, C: 10, "\\varepsilon_r": 1 },
  "em.capacitor/energy": { Q: 6, V: 0.6, C: 10, U: 1.8, q: 2 },
  "em.capacitor/series": { V: 5, V_1: 3, V_2: 2, Q: 6, C_1: 2, C_2: 3, C: 1.2 },
  "em.current/parallel": { V: 6, R_1: 2, R_2: 3, I_1: 3, I_2: 2, I: 5, R: 1.2, R_12: 1.2 },
  "em.circuits/dividers": { R_1: 2, R_2: 3, V: 10, I: 2 },
  "em.circuits/max-power": { r: 2, R: 2, "\\varepsilon": 6, P: 4.5, I: 1.5, "P_\\max": 4.5 },
  "em.rc/charge": { "\\varepsilon": 6, R: 2, C: 3, t: 4, q: 18 * (1 - exp(-2 / 3)), "q_\\infty": 18, V_C: 6 * (1 - exp(-2 / 3)), I: 3 * exp(-2 / 3), u: 18 * exp(-2 / 3) },
  "em.rc/time": { "\\varepsilon": 6, R: 2, C: 3, t: 4, V: 6 * (1 - exp(-2 / 3)) },
  "em.particles/radius": { q: 2, v: 6, B: 3, m: 5, R: 5 },
  "em.particles/period": { q: 2, v: 6, B: 3, m: 5, R: 5, T: (5 * PI) / 3 },
  "em.particles/spectrograph": { q: 2, v: 6, B: 3, m: 5, R: 5, V: 45 },
  "em.magnetic/parallel": { "\\mu_0": 4, I_1: 2, I_2: 3, d: 0.5, L: 7, B_1: 8 / PI, F: 168 / PI },
  "em.magnetic/solenoid": { B: 40, x: 0.3, "\\mu_0": 4, n: 5, I: 2, N: 35, L: 7 },
  "em.induction/rod": { B: 3, L: 2, v: 5, "\\varepsilon": 30, R: 6, I: 5 },
  "em.phasors/resonance": { L: 2, C: 8, "\\omega_0": 0.25, R: 0.1, Q: 5 },
  "em.transient/rl": { V: 6, R: 2, L: 3, t: 4, I: 3 * (1 - exp(-8 / 3)), "I_\\infty": 3, u: 3 * exp(-8 / 3), "\\tau": 1.5 },
};

/** What was compared, and what didn't come out. */
function checked(id: string): { count: number; wrong: string[] } {
  const out = { count: 0, wrong: [] as string[] };
  for (const { latex = "" } of ORIGINS[id]) {
    if (latex.includes("\\dots")) continue;
    let chains: ReturnType<typeof readFormula> = [];
    try { chains = readFormula(latex); } catch { continue; }
    for (const c of chains) {
      const v = c.sides.map((s) => { try { return valueOf(s.node, AT[id]); } catch { return null; } });
      c.signs.forEach((sign, i) => {
        const [a, b] = [v[i], v[i + 1]];
        if (a === null || b === null || !["=", "\\le", "\\ge"].includes(sign)) return;
        out.count++;
        if (!(sign === "=" ? near(a, b, 1e-9) : sign === "\\le" ? a <= b : a >= b)) out.wrong.push(`${c.sides[i].latex} (${a}) ${sign} ${c.sides[i + 1].latex} (${b})`);
      });
    }
  }
  return out;
}

describe("where a formula comes from", () => {
  it("is written for formulas that exist, and the light list has the same ones", () => {
    const formulas = new Set(BUILTIN.filter((i) => i.kind === "formula").map((i) => i.id));
    for (const id of Object.keys(ORIGINS)) expect(formulas.has(id), id).toBe(true);
    expect([...ORIGIN_IDS].sort()).toEqual(Object.keys(ORIGINS).sort());
  });

  it("every line has a reason and a formula that renders, with no Hebrew inside LaTeX", () => {
    for (const [id, steps] of Object.entries(ORIGINS)) {
      expect(steps.length, id).toBeGreaterThan(1);
      for (const s of steps) {
        expect(s.why, id).toBeTruthy();
        for (const part of [s.latex!, ...[...s.why!.matchAll(/\$([^$]*)\$/g)].map((m) => m[1])]) expect(part, id).not.toMatch(/[֐-׿]/);
        expect(s.why!.split("$").length % 2, `${id}: ${s.why}`).toBe(1);
      }
      expect(broken({ steps: [...steps] }), id).toEqual([]);
    }
  });

  it("every equality that can be calculated holds", () => {
    const all = Object.keys(AT).map((id) => ({ id, ...checked(id) }));
    expect(all.filter((x) => x.wrong.length || !x.count)).toEqual([]);
  });
});
