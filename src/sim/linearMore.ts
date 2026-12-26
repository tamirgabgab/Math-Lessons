import { arrow, at, component, direction, eigen, exact, grid, matrix, O, read, span, tag, times, UNIT, type M } from "./linear";
import { axes, clipped, rounded } from "./plane";
import { circle, dot, formula, INK, poly, type P } from "./svg";
import type { Control, Sim } from "./types";

/** Two more simulations of matrices: the circle that becomes an ellipse (SVD), and a vector that turns to the dominant eigenvector. */

type Ready = Record<string, { title: string; m: M }>;
const KEYS = ["a", "b", "c", "d"] as const;
const same = (x: M, y: M) => KEYS.every((k) => Math.abs(x[k] - y[k]) < 1e-9);
const ready = <S extends M>(s: S, list: Ready, start: (m: M) => S): Control<S> => {
  const now = Object.entries(list).find(([, p]) => same(p.m, s))?.[0] ?? "";
  return { kind: "choice", label: "מטריצה מוכנה", value: now, options: [...(now ? [] : [["", "אחרת"] as const]), ...Object.entries(list).map(([id, p]) => [id, p.title] as const)], set: (id) => (id in list ? start(list[id].m) : s) };
};
const entries = <S extends M>(s: S): Control<S>[] => KEYS.map((k, i) => ({ kind: "slider", label: ["שורה 1, עמודה 1", "שורה 1, עמודה 2", "שורה 2, עמודה 1", "שורה 2, עמודה 2"][i], value: s[k], text: String(Number(s[k].toFixed(2))), min: -3, max: 3, step: 0.5, set: (v) => ({ ...s, [k]: v }) }));

// ---------- the circle and the ellipse ----------

/** σ₁ ≥ σ₂ ≥ 0 with v₁, v₂ and u₁, u₂. V is always a rotation; when det A < 0, U has a reflection. */
export function singular(m: M): { s: [number, number]; v: [P, P]; u: [P, P]; flip: boolean } {
  const [p, q, r] = [m.a ** 2 + m.c ** 2, m.a * m.b + m.c * m.d, m.b ** 2 + m.d ** 2];
  let angle = Math.abs(q) < 1e-12 ? (p >= r ? 0 : Math.PI / 2) : Math.atan2(2 * q, p - r) / 2;
  if (angle <= -Math.PI / 2 + 1e-12) angle += Math.PI;
  const v1: P = [Math.cos(angle), Math.sin(angle)];
  const v2: P = [-v1[1], v1[0]];
  const [w1, w2] = [times(m, v1), times(m, v2)];
  const s1 = Math.hypot(...w1);
  const det = m.a * m.d - m.b * m.c;
  const s2 = s1 > 1e-12 ? Math.abs(det) / s1 : 0;
  const u1: P = s1 > 1e-12 ? [w1[0] / s1, w1[1] / s1] : [1, 0];
  const u2: P = s2 > 1e-9 ? [w2[0] / s2, w2[1] / s2] : [-u1[1], u1[0]];
  return { s: [s1, s2 > 1e-9 ? s2 : 0], v: [v1, v2], u: [u1, u2], flip: s2 > 1e-9 && det < 0 };
}
/** Where a point of the plane is after t of the three stages. */
export function stage(m: M, t: number): (x: P) => P {
  const { s, v, u, flip } = singular(m);
  const part = (k: number) => Math.min(1, Math.max(0, t - k));
  const turn = (angle: number) => ([x, y]: P): P => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
  const back = turn(-Math.atan2(v[0][1], v[0][0]) * part(0));
  const [k1, k2] = [1 + (s[0] - 1) * part(1), 1 + (s[1] - 1) * part(1)];
  const last = turn(Math.atan2(u[0][1], u[0][0]) * part(2));
  const mirror = flip ? 1 - 2 * part(2) : 1;
  return (x) => { const [a, b] = back(x); return last([k1 * a, k2 * mirror * b]); };
}
const SVD: Ready = {
  shear: { title: "גזירה", m: { a: 1, b: 1, c: 0, d: 1 } },
  roots: { title: "σ₁ גדול פי 3 מ-σ₂", m: { a: 1.5, b: 0, c: 2, d: 2.5 } },
  symmetric: { title: "סימטרית", m: { a: 2, b: 1, c: 1, d: 2 } },
  minus: { title: "דטרמיננטה שלילית", m: { a: 1, b: 2, c: 2, d: 1 } },
  singular: { title: "לא הפיכה: העיגול נמעך לקטע", m: { a: 1, b: 2, c: 0.5, d: 1 } },
  rotate: { title: "סיבוב: העיגול נשאר עיגול", m: { a: 0, b: -1, c: 1, d: 0 } },
  stretch: { title: "מתיחה בצירים", m: { a: 3, b: 0, c: 0, d: 0.5 } },
};
const STAGES = ["לפני הכול: עיגול היחידה", "Vᵀ: סיבוב שמביא את v₁ ו-v₂ אל הצירים", "Σ: מתיחה פי σ₁ ו-σ₂ לאורך הצירים", "U: סיבוב אל הכיוונים u₁ ו-u₂"];
type EllipseState = M & { t: number; deg: number };
export const ellipseSim: Sim<EllipseState> = {
  id: "ellipse",
  title: "מעיגול לאליפסה (SVD)",
  about: "כל מטריצה היא סיבוב, מתיחה לאורך הצירים ועוד סיבוב, ולכן עיגול היחידה הופך לאליפסה",
  play: "מראה את שלושת השלבים",
  initial: { ...SVD.shear.m, t: 3, deg: 80 },
  draw(m, shown) {
    const { s, v, u, flip } = singular(m);
    const f = stage(m, m.t);
    const round = (g: (x: P) => P) => Array.from({ length: 121 }, (_, i) => at(g([Math.cos((i * Math.PI) / 60), Math.sin((i * Math.PI) / 60)])));
    const rad = (m.deg * Math.PI) / 180;
    const x: P = [Math.cos(rad), Math.sin(rad)];
    const [p, a, b] = [f(x), f(v[0]), f(v[1])];
    const k = Math.min(3, Math.ceil(m.t - 1e-9));
    const [names, seconds] = m.t < 1e-9 ? ["v₁", "v₂"] : m.t < 3 - 1e-9 ? ["", ""] : ["σ₁u₁", "σ₂u₂"];
    return {
      svg: [
        axes(grid),
        clipped([
          m.t > 1e-9 ? circle(O, UNIT, { color: INK.soft, dashed: true, width: 1.4 }) : "",
          m.t < 3 - 1e-9 && shown("sigma") ? poly(round((y) => times(m, y)), { color: INK.green, dashed: true, width: 1.2 }) : "",
          poly(round(f), { color: INK.blue, fill: INK.blue, opacity: 0.12, width: 0 }, true),
          poly(round(f), { color: INK.blue, width: 2.6 }),
          // points that show how the circle turns
          ...Array.from({ length: 12 }, (_, i) => dot(at(f([Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)])), INK.blue, 2.6)),
        ].join("")),
        arrow(O, at(a), INK.red, 4), arrow(O, at(b), INK.orange, 4),
        dot(at(p), INK.purple, 6), names ? tag(a, names, INK.red) : "", seconds && s[1] > 1e-9 ? tag(b, seconds, INK.orange) : "",
        formula(30, 16, matrix(m), INK.line, 17),
      ].join(""),
      handles: [{ id: "x", label: "הנקודה x על עיגול היחידה", x: at(x)[0], y: at(x)[1], color: INK.purple }],
      facts: [
        { id: "stage", label: "השלב", value: STAGES[k] + (k === 3 && flip ? ", עם שיקוף" : "") },
        { id: "sigma", label: "הערכים הסינגולריים (חצאי הצירים של האליפסה)", value: `σ₁ = ${exact(s[0])} , σ₂ = ${exact(s[1])}` },
        { id: "v", label: "הכיוונים v₁ , v₂", value: `${direction(v[0])} , ${direction(v[1])}` },
        { id: "u", label: "הכיוונים u₁ , u₂", value: `${direction(u[0])} , ${direction(u[1])}` },
        { id: "length", label: "|Ax| כאשר |x| = 1", value: exact(Math.hypot(...times(m, x))) },
        { id: "area", label: "פי כמה גדל השטח", value: `σ₁σ₂ = |det A| = ${exact(s[0] * s[1])}` },
      ],
    };
  },
  controls: (s) => [
    ready(s, SVD, (m) => ({ ...s, ...m })),
    { kind: "slider", label: "השלב", value: s.t, text: s.t === 0 ? "עיגול" : ["Vᵀ", "Σ", "U"][Math.min(2, Math.ceil(s.t) - 1)], min: 0, max: 3, step: 0.05, set: (t) => ({ ...s, t }) },
    ...entries(s),
  ],
  drag: (s, _, x, y) => ({ ...s, deg: Math.round((Math.atan2(O[1] - y, x - O[0]) * 180) / Math.PI) }),
  start: (s) => (s.t >= 3 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = Math.min(3, s.t + dt * 0.55);
    return { state: { ...s, t }, done: t >= 3 };
  },
};

// ---------- again and again ----------

const POWER: Ready = {
  symmetric: { title: "סימטרית: λ = 3 , 1", m: { a: 2, b: 1, c: 1, d: 2 } },
  fibonacci: { title: "פיבונאצ'י", m: { a: 1, b: 1, c: 1, d: 0 } },
  markov: { title: "מטריצת מעבר: λ = 1 , 1/2", m: { a: 0.8, b: 0.3, c: 0.2, d: 0.7 } },
  slow: { title: "ערכים קרובים: התכנסות איטית", m: { a: 2, b: 0.5, c: 0, d: 1.5 } },
  minus: { title: "λ דומיננטי שלילי", m: { a: -2, b: -1, c: -1, d: -1 } },
  equal: { title: "דוגמה נגדית: λ = 2 , 2-", m: { a: 0, b: 2, c: 2, d: 0 } },
  rotate: { title: "דוגמה נגדית: אין λ ממשי", m: { a: 1, b: -1, c: 1, d: 1 } },
};
const MOST = 10;
/** v, Av, A²v… When `unit` is on, each one is written with the length of the first. */
export function walk(m: M, v: P, count: number, unit: boolean): P[] {
  const out: P[] = [v];
  const size = Math.hypot(...v);
  for (let i = 0; i < count; i++) {
    const w = times(m, out[i]);
    const k = Math.hypot(...w);
    out.push(unit && k > 1e-9 ? [(w[0] / k) * size, (w[1] / k) * size] : w);
  }
  return out;
}
type PowerState = M & { x: number; y: number; n: number; unit: boolean };
export const repeatSim: Sim<PowerState> = {
  id: "power-steps",
  title: "כפל חוזר במטריצה",
  about: "כופלים וקטור ב-A שוב ושוב, והוא מסתובב אל הווקטור העצמי של הערך העצמי הגדול בערכו המוחלט",
  play: "כופל ב-A עוד ועוד",
  initial: { ...POWER.symmetric.m, x: 3, y: -2, n: 4, unit: true },
  draw(s, shown) {
    const e = eigen(s);
    const n = Math.floor(s.n + 1e-9);
    const part = s.n - n;
    const all = walk(s, [s.x, s.y], n + 1, s.unit);
    const now: P = part < 1e-9 ? all[n] : [all[n][0] + (all[n + 1][0] - all[n][0]) * part, all[n][1] + (all[n + 1][1] - all[n][1]) * part];
    const [l1, l2] = e.values;
    const apart = e.values.length === 1 ? e.vectors[0] !== "all" : e.values.length === 2 && Math.abs(Math.abs(l1) - Math.abs(l2)) > 1e-9;
    const first = e.values.length === 2 && Math.abs(l2) > Math.abs(l1) ? 1 : 0;
    const main = apart ? (e.vectors[first] as P) : null;
    const here = all[n];
    const size = Math.hypot(...here);
    const image = times(s, here);
    const off = main && size > 1e-9 ? (Math.asin(Math.min(1, Math.abs(main[0] * here[1] - main[1] * here[0]) / (Math.hypot(...main) * size))) * 180) / Math.PI : NaN;
    const left = !s.unit && Math.abs(now[0]) + Math.abs(now[1]) > 9;
    return {
      svg: [
        axes(grid),
        clipped([
          ...(shown("vectors") ? e.vectors.flatMap((v, i) => (v === "all" ? [] : [span(v, i === first && main ? INK.green : INK.soft, !(i === first && main))])) : []),
          ...all.slice(0, n).map((v, i) => `<g opacity="${(0.25 + (0.5 * i) / Math.max(1, n)).toFixed(2)}">${arrow(O, at(v), INK.blue, 2)}</g>`),
          arrow(O, at(now), INK.red, 4),
        ].join("")),
        n ? tag([s.x, s.y], "v", INK.blue) : "", left || Math.hypot(...now) < 0.3 ? "" : tag(now, part < 1e-9 ? (n ? (n === 1 ? "Av" : `A${[...String(n)].map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]).join("")}v`) : "v") : "", INK.red),
        formula(30, 16, matrix(s), INK.line, 17),
      ].join(""),
      handles: [{ id: "v", label: "וקטור ההתחלה v", x: at([s.x, s.y])[0], y: at([s.x, s.y])[1], color: INK.blue }],
      facts: [
        { id: "n", label: "מספר הכפלים", value: String(n) },
        { id: "values", label: "הערכים העצמיים", value: e.values.length ? e.values.map(exact).join(" , ") : "אין ערכים ממשיים" },
        { id: "vectors", label: "הווקטורים העצמיים", value: e.vectors.length ? e.vectors.map((v) => (v === "all" ? "כל וקטור" : direction(v))).join(" , ") : "אין במישור הממשי" },
        ...(s.unit ? [] : [{ id: "vector", label: "הווקטור עכשיו", value: component(here) }]),
        { id: "off", label: "הזווית מהישר של הווקטור העצמי הדומיננטי", value: Number.isNaN(off) ? "אין כיוון דומיננטי" : `${rounded(off, 2)}°` },
        { id: "rayleigh", label: "הקירוב ל-λ (מנת ריילי)", value: size > 1e-9 ? rounded((here[0] * image[0] + here[1] * image[1]) / size ** 2, 4) : "הווקטור התאפס" },
      ],
      note: main ? (n >= 3 && off > 60 ? "הווקטור התחיל בדיוק על וקטור עצמי אחר, ולכן הוא נשאר עליו" : undefined) : e.values.length ? "אין ערך עצמי אחד שגדול מהאחרים בערכו המוחלט, ולכן הכיוון לא מתייצב" : "אין וקטורים עצמיים ממשיים, ולכן הכיוון ממשיך להסתובב",
    };
  },
  controls: (s) => [
    ready(s, POWER, (m) => ({ ...s, ...m })),
    { kind: "slider", label: "כמה פעמים כופלים", value: s.n, text: String(Math.floor(s.n + 1e-9)), min: 0, max: MOST, step: 1, set: (n) => ({ ...s, n }) },
    { kind: "check", label: "לשמור על אורך קבוע (רק הכיוון משתנה)", value: s.unit, set: (unit) => ({ ...s, unit }) },
    ...entries(s),
  ],
  drag(s, _, x, y) {
    const [a, b] = read(x, y);
    return Math.hypot(a, b) < 0.25 ? s : { ...s, x: a, y: b };
  },
  start: (s) => (s.n >= MOST ? { ...s, n: 0 } : s),
  step(s, dt) {
    const n = Math.min(MOST, s.n + dt * 0.9);
    return { state: { ...s, n }, done: n >= MOST };
  },
};
