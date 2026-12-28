import { nice } from "../draw/nice";
import { axes, clipped, rounded, type Plane } from "./plane";
import { circle, dot, formula, INK, line, poly, text, type P } from "./svg";
import type { Control, Sim } from "./types";

/** Four simulations about the plane as a vector space. They share one grid: 40 units of the picture are 1. */
export const UNIT = 40;
const EDGE = { x: 7.4, y: 4.325 };
export const O: P = [320, 187];
export const grid: Plane = { box: { x: O[0] - UNIT * EDGE.x, y: O[1] - UNIT * EDGE.y, w: 2 * UNIT * EDGE.x, h: 2 * UNIT * EDGE.y }, left: -EDGE.x, right: EDGE.x, bottom: -EDGE.y, top: EDGE.y, X: (x) => O[0] + UNIT * x, Y: (y) => O[1] - UNIT * y, toX: (px) => (px - O[0]) / UNIT, step: 1 };
export const at = (v: P): P => [grid.X(v[0]), grid.Y(v[1])];
const held = (v: number, most: number) => Math.min(most, Math.max(-most, Math.round(v * 4) / 4));
/** Dragging stops at quarters, and stays inside the picture. */
export const read = (x: number, y: number): P => [held(grid.toX(x), 7), held((O[1] - y) / UNIT, 4)];
export const exact = (v: number) => { const n = nice(v); return n.exact ? n.text : rounded(v); };
export const tex = (v: number) => { const n = nice(v); return n.exact ? n.latex : String(Number(v.toFixed(2))); };

export function arrow(from: P, to: P, color: string, width = 3): string {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const size = Math.hypot(dx, dy);
  if (size < 4) return dot(to, color, 4);
  const [u, v] = [dx / size, dy / size];
  const head = Math.min(13, size * 0.6);
  const base: P = [to[0] - u * head, to[1] - v * head];
  return line(from, base, { color, width }) + poly([to, [base[0] - v * head * 0.42, base[1] + u * head * 0.42], [base[0] + v * head * 0.42, base[1] - u * head * 0.42]], { color, fill: color, width: 1 }, true);
}
export const tag = (v: P, name: string, color: string) => {
  const away = name.length > 2 ? 0.75 : 0.5;
  const size = Math.hypot(...v) || 1;
  const q = at([v[0] + (v[0] / size) * away, v[1] + (v[1] / size) * away]);
  return text(Math.min(622, Math.max(18, q[0])), Math.min(364, Math.max(14, q[1])), name, { size: 19, bold: true, color });
};
export const span = (v: P, color: string, dashed = false) => { const k = 20 / (Math.hypot(...v) || 1); return line(at([-k * v[0], -k * v[1]]), at([k * v[0], k * v[1]]), { color, width: 1.8, dashed }); };

/** The matrix (a b; c d). Its columns are the images of (1,0) and (0,1). */
export type M = { a: number; b: number; c: number; d: number };
export const times = (m: M, [x, y]: P): P => [m.a * x + m.b * y, m.c * x + m.d * y];
const det = (m: M) => m.a * m.d - m.b * m.c;
export const matrix = (m: M) => `A=\\begin{pmatrix}${tex(m.a)} & ${tex(m.b)}\\\\ ${tex(m.c)} & ${tex(m.d)}\\end{pmatrix}`;

const h = Math.SQRT1_2;
const PRESETS: Record<string, { title: string; m: M }> = {
  rotate: { title: "סיבוב ב-45°", m: { a: h, b: -h, c: h, d: h } },
  quarter: { title: "סיבוב ב-90°", m: { a: 0, b: -1, c: 1, d: 0 } },
  reflect: { title: "שיקוף ב-y=x", m: { a: 0, b: 1, c: 1, d: 0 } },
  stretch: { title: "מתיחה", m: { a: 2, b: 0, c: 0, d: 0.5 } },
  shear: { title: "גזירה", m: { a: 1, b: 1, c: 0, d: 1 } },
  project: { title: "הטלה על ציר x", m: { a: 1, b: 0, c: 0, d: 0 } },
  symmetric: { title: "סימטרית", m: { a: 2, b: 1, c: 1, d: 2 } },
};
const same = (x: M, y: M) => (["a", "b", "c", "d"] as const).every((k) => Math.abs(x[k] - y[k]) < 1e-9);
function presets<S extends M>(s: S): Control<S> {
  const now = Object.entries(PRESETS).find(([, p]) => same(p.m, s))?.[0] ?? "";
  return { kind: "choice", label: "העתקה מוכנה", value: now, options: [...(now ? [] : [["", "אחרת"] as const]), ...Object.entries(PRESETS).map(([id, p]) => [id, p.title] as const)], set: (id) => (id in PRESETS ? { ...s, ...PRESETS[id].m } : s) };
}

/** Real eigenvalues, each with a direction. An empty list means there are none; "all": every vector is one. */
export function eigen(m: M): { values: number[]; vectors: (P | "all")[] } {
  const half = (m.a + m.d) / 2;
  const rest = ((m.a - m.d) / 2) ** 2 + m.b * m.c;
  if (rest < -1e-12) return { values: [], vectors: [] };
  const root = Math.sqrt(Math.max(0, rest));
  const values = root < 1e-7 ? [half] : [half + root, half - root];
  return {
    values,
    vectors: values.map((k) => {
      const rows: P[] = [[m.b, k - m.a], [k - m.d, m.c]];
      const v = rows.sort((x, y) => Math.hypot(...y) - Math.hypot(...x))[0];
      return Math.hypot(...v) < 1e-7 ? "all" : v;
    }),
  };
}
/** (2, −1) rather than (0.89, −0.45), when the direction has small whole numbers. */
export function direction(v: P): string {
  const big = Math.max(Math.abs(v[0]), Math.abs(v[1]));
  const sign = v[0] < -1e-9 || (Math.abs(v[0]) < 1e-9 && v[1] < 0) ? -1 : 1;
  for (let k = 1; k <= 12; k++) {
    const w = v.map((x) => (sign * x * k) / big);
    if (w.every((x) => Math.abs(x - Math.round(x)) < 1e-7)) return `(${w.map((x) => Math.round(x) || 0).join(", ")})`;
  }
  const small = Math.abs(v[0]) > 1e-9 ? v[0] : v[1];
  return `(${v.map((x) => exact(x / small)).join(", ")})`;
}

type MapState = M & { t: number };
export const linearMap: Sim<MapState> = {
  id: "linear-map",
  title: "העתקה לינארית של המישור",
  about: "העמודות של המטריצה הן התמונות של e₁ ו-e₂, וכל הרשת זזה איתן",
  play: "מראה את המעבר מהמישור המקורי לתמונה",
  initial: { a: 2, b: 1, c: 0.5, d: 1.5, t: 1 },
  draw(s) {
    // on the way: a straight path from the identity to the matrix
    const part: M = { a: 1 + (s.a - 1) * s.t, b: s.b * s.t, c: s.c * s.t, d: 1 + (s.d - 1) * s.t };
    const f = (v: P) => at(times(part, v));
    const [e1, e2] = [times(part, [1, 0]), times(part, [0, 1])];
    const D = det(s);
    const lines = Array.from({ length: 41 }, (_, i) => i - 20).flatMap((k) => [line(f([k, -20]), f([k, 20]), { color: INK.blue, width: k ? 0.7 : 1.6 }), line(f([-20, k]), f([20, k]), { color: INK.blue, width: k ? 0.7 : 1.6 })]);
    const end = s.t >= 1;
    return {
      svg: [
        axes(grid),
        clipped(lines.join("") + poly([f([0, 0]), f([1, 0]), f([1, 1]), f([0, 1])], { color: "none", fill: det(part) >= 0 ? INK.green : INK.orange, opacity: 0.35 }, true)),
        arrow(O, at(e1), INK.red, 4), arrow(O, at(e2), INK.purple, 4),
        tag(e1, end ? "Ae₁" : "e₁", INK.red), tag(e2, end ? "Ae₂" : "e₂", INK.purple),
        formula(30, 16, matrix(s), INK.line, 17),
      ].join(""),
      handles: end ? [
        { id: "e1", label: "התמונה של e₁", x: at(e1)[0], y: at(e1)[1], color: INK.red },
        { id: "e2", label: "התמונה של e₂", x: at(e2)[0], y: at(e2)[1], color: INK.purple },
      ] : [],
      facts: [
        { id: "det", label: "הדטרמיננטה", value: exact(D) },
        { id: "area", label: "שטח התמונה של ריבוע היחידה", value: exact(Math.abs(D)) },
        { id: "kind", label: "מה קורה למישור", value: Math.abs(D) < 1e-9 ? (Math.max(...[s.a, s.b, s.c, s.d].map(Math.abs)) < 1e-9 ? "הכול עובר לראשית" : "נמעך לישר, ולכן A לא הפיכה") : D > 0 ? "הפיכה, והכיוון נשמר" : "הפיכה, והכיוון מתהפך" },
      ],
    };
  },
  controls: (s) => [presets({ ...s, t: 1 }), { kind: "slider", label: "המעבר", value: s.t, text: "", min: 0, max: 1, step: 0.01, set: (t) => ({ ...s, t }) }],
  drag(s, handle, x, y) {
    const [p, q] = read(x, y);
    return handle === "e1" ? { ...s, a: p, c: q } : { ...s, b: p, d: q };
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step: (s, dt) => (s.t + dt / 2.5 >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t: s.t + dt / 2.5 }, done: false }),
};

type Pair = { ux: number; uy: number; vx: number; vy: number };
const vectors = (s: Pair): [P, P] => [[s.ux, s.uy], [s.vx, s.vy]];
const pairHandles = (s: Pair) => vectors(s).map((v, i) => ({ id: "uv"[i], label: `קצה הווקטור ${"uv"[i]}`, x: at(v)[0], y: at(v)[1], color: [INK.red, INK.blue][i] }));
const dragPair = <S extends Pair>(s: S, handle: string, x: number, y: number): S => {
  const [p, q] = read(x, y);
  // the zero vector has no direction
  if (p === 0 && q === 0) return s;
  return handle === "u" ? { ...s, ux: p, uy: q } : { ...s, vx: p, vy: q };
};
export const component = (v: P) => `(${exact(v[0])}, ${exact(v[1])})`;

export const detSim: Sim<Pair & { dir: number }> = {
  id: "det",
  title: "דטרמיננטה כשטח",
  about: "הדטרמיננטה היא שטח המקבילית, והסימן שלה הוא הכיוון מ-u אל v",
  play: "מחליק את v במקביל ל-u. השטח לא משתנה",
  initial: { ux: 3, uy: 0.5, vx: 1, vy: 2.5, dir: 1 },
  draw(s, shown) {
    const [u, v] = vectors(s);
    const D = s.ux * s.vy - s.uy * s.vx;
    const sum: P = [u[0] + v[0], u[1] + v[1]];
    const color = D >= 0 ? INK.green : INK.orange;
    return {
      svg: [
        axes(grid),
        clipped([poly([O, at(u), at(sum), at(v)], { color, fill: color, opacity: 0.25, width: 2 }, true), line(at([v[0] - 9 * u[0], v[1] - 9 * u[1]]), at([v[0] + 9 * u[0], v[1] + 9 * u[1]]), { color: INK.soft, dashed: true, width: 1.4 })].join("")),
        arrow(O, at(u), INK.red, 4), arrow(O, at(v), INK.blue, 4), tag(u, "u", INK.red), tag(v, "v", INK.blue),
        shown("area") && Math.abs(D) > 1 ? text(...at([sum[0] / 2, sum[1] / 2]), exact(Math.abs(D)), { size: 20, bold: true, color }) : "",
        formula(30, 16, `\\begin{vmatrix}${tex(s.ux)} & ${tex(s.vx)}\\\\ ${tex(s.uy)} & ${tex(s.vy)}\\end{vmatrix}`, INK.line, 17),
      ].join(""),
      handles: pairHandles(s),
      facts: [
        { id: "det", label: "הדטרמיננטה", value: exact(D) },
        { id: "area", label: "שטח המקבילית", value: exact(Math.abs(D)) },
        { id: "sign", label: "הכיוון מ-u אל v", value: Math.abs(D) < 1e-9 ? "u ו-v תלויים" : D > 0 ? "נגד כיוון השעון, חיובי" : "עם כיוון השעון, שלילי" },
      ],
    };
  },
  controls: (s) => [
    { kind: "button", label: "החלף בין u ל-v", apply: () => ({ ...s, ux: s.vx, uy: s.vy, vx: s.ux, vy: s.uy }) },
    { kind: "button", label: "הכפל את v ב-1−", apply: () => ({ ...s, vx: -s.vx || 0, vy: -s.vy || 0 }) },
  ],
  drag: dragPair,
  step(s, dt) {
    const k = (s.dir * 1.6 * dt) / Math.hypot(s.ux, s.uy);
    const [vx, vy] = [s.vx + k * s.ux, s.vy + k * s.uy];
    const out = (Math.abs(vx) > 6.5 && Math.abs(vx) > Math.abs(s.vx)) || (Math.abs(vy) > 4 && Math.abs(vy) > Math.abs(s.vy));
    return { state: out ? { ...s, dir: -s.dir } : { ...s, vx, vy }, done: false };
  },
};

type EigenState = M & { deg: number };
export const eigenSim: Sim<EigenState> = {
  id: "eigen",
  title: "וקטורים עצמיים",
  about: "מסובבים את x ומחפשים מתי Ax נמצא על אותו ישר",
  play: "מסובב את x",
  initial: { a: 2, b: 1, c: 1, d: 2, deg: 15 },
  draw(s, shown) {
    const t = (s.deg * Math.PI) / 180;
    const x: P = [Math.cos(t), Math.sin(t)];
    const y = times(s, x);
    const size = Math.hypot(...y);
    const off = Math.abs(x[0] * y[1] - x[1] * y[0]);
    const lined = off < 0.02 * Math.max(1, size);
    const e = eigen(s);
    const ink = lined ? INK.green : INK.blue;
    return {
      svg: [
        axes(grid),
        clipped([
          circle(O, UNIT, { color: INK.soft, dashed: true, width: 1.5 }),
          // the images of all the unit vectors
          poly(Array.from({ length: 121 }, (_, i) => at(times(s, [Math.cos((i * Math.PI) / 60), Math.sin((i * Math.PI) / 60)]))), { color: INK.blue, dashed: true, width: 1.2 }),
          ...(shown("vectors") ? e.vectors.flatMap((v) => (v === "all" ? [] : [span(v, INK.green, true)])) : []),
          lined ? span(x, INK.green) : "",
          arrow(O, at(y), ink, 4),
        ].join("")),
        arrow(O, at(x), INK.red, 4), tag(x, "x", INK.red), size > 0.2 ? tag(y, "Ax", ink) : "",
        formula(30, 16, matrix(s), INK.line, 17),
      ].join(""),
      handles: [{ id: "x", label: "הווקטור x", x: at(x)[0], y: at(x)[1], color: INK.red }],
      facts: [
        { id: "here", label: "האם x עצמי?", value: lined ? `כן, λ ${rounded(x[0] * y[0] + x[1] * y[1], 2).replace(/^(?!≈)/, "= ")}` : "לא, Ax יצא מהישר" },
        { id: "values", label: "הערכים העצמיים", value: e.values.length ? e.values.map(exact).join(" , ") : "אין ערכים ממשיים" },
        { id: "vectors", label: "הווקטורים העצמיים", value: e.vectors.length ? e.vectors.map((v) => (v === "all" ? "כל וקטור" : direction(v))).join(" , ") : "אין במישור הממשי" },
      ],
    };
  },
  controls: (s) => [
    presets(s),
    ...(["a", "b", "c", "d"] as const).map((k, i): Control<EigenState> => ({ kind: "slider", label: ["שורה 1, עמודה 1", "שורה 1, עמודה 2", "שורה 2, עמודה 1", "שורה 2, עמודה 2"][i], value: s[k], text: String(Number(s[k].toFixed(2))), min: -3, max: 3, step: 0.5, set: (v) => ({ ...s, [k]: v }) })),
  ],
  drag(s, _, x, y) {
    const deg = (Math.atan2(O[1] - y, x - O[0]) * 180) / Math.PI;
    // stops exactly on an eigenvector that is close
    for (const v of eigen(s).vectors) {
      if (v === "all") continue;
      const own = (Math.atan2(v[1], v[0]) * 180) / Math.PI;
      for (const k of [own, own + 180]) if (Math.abs(((deg - k + 540) % 360) - 180) < 3) return { ...s, deg: k };
    }
    return { ...s, deg: Math.round(deg) };
  },
  step: (s, dt) => ({ state: { ...s, deg: (s.deg + 28 * dt) % 360 }, done: false }),
};

export const projection: Sim<Pair> = {
  id: "projection",
  title: "מכפלה סקלרית והטלה",
  about: "ההיטל של u על הישר של v, והמכפלה הסקלרית שמתאפסת כשהם מאונכים",
  play: "מסובב את u",
  initial: { ux: 2, uy: 3, vx: 5, vy: 1 },
  draw(s) {
    const [u, v] = vectors(s);
    const dotted = u[0] * v[0] + u[1] * v[1];
    const vv = v[0] ** 2 + v[1] ** 2;
    const p: P = [(dotted / vv) * v[0], (dotted / vv) * v[1]];
    const rest: P = [u[0] - p[0], u[1] - p[1]];
    const angle = (Math.acos(Math.min(1, Math.max(-1, dotted / Math.sqrt(vv * (u[0] ** 2 + u[1] ** 2))))) * 180) / Math.PI;
    const ink = Math.abs(dotted) < 1e-9 ? INK.orange : dotted > 0 ? INK.green : INK.purple;
    const n = Math.hypot(...rest);
    const k = Math.sqrt(vv);
    const [e, g]: P[] = [[(v[0] / k) * 0.28 * (dotted > 0 ? -1 : 1), (v[1] / k) * 0.28 * (dotted > 0 ? -1 : 1)], n > 0.4 ? [(rest[0] / n) * 0.28, (rest[1] / n) * 0.28] : [0, 0]];
    return {
      svg: [
        axes(grid),
        clipped(span(v, INK.soft, true)),
        line(at(u), at(p), { color: INK.soft, dashed: true, width: 2 }),
        n > 0.4 ? poly([at([p[0] + e[0], p[1] + e[1]]), at([p[0] + e[0] + g[0], p[1] + e[1] + g[1]]), at([p[0] + g[0], p[1] + g[1]])], { color: INK.soft, width: 1.6 }) : "",
        arrow(O, at(v), INK.blue, 3.5), arrow(O, at(u), INK.red, 3.5),
        Math.abs(dotted) > 1e-9 ? line(O, at(p), { color: ink, width: 7 }) : "",
        tag(u, "u", INK.red), tag(v, "v", INK.blue),
      ].join(""),
      handles: pairHandles(s),
      facts: [
        { id: "coordinates", label: "u , v", value: `${component(u)} , ${component(v)}` },
        { id: "dot", label: "u · v", value: exact(dotted) },
        { id: "angle", label: "הזווית ביניהם", value: `${rounded(angle, 1)}°` },
        { id: "projection", label: "ההיטל של u על v", value: component(p) },
        { id: "rest", label: "המרחק של u מהישר", value: exact(n) },
      ],
    };
  },
  controls: (s) => [
    { kind: "button", label: "הפוך את u למאונך", apply: () => { const k = Math.min(1, 4 / Math.hypot(s.vx, s.vy), 4 / (Math.abs(s.vx) || 1)); return { ...s, ux: -s.vy * k || 0, uy: s.vx * k || 0 }; } },
    { kind: "button", label: "החלף בין u ל-v", apply: () => ({ ux: s.vx, uy: s.vy, vx: s.ux, vy: s.uy }) },
  ],
  drag: dragPair,
  step(s, dt) {
    const t = 0.6 * dt;
    // a long vector is shortened, so that it stays in the picture while it turns
    const size = Math.hypot(s.ux, s.uy);
    const k = size > 4 ? 4 / size : 1;
    return { state: { ...s, ux: k * (s.ux * Math.cos(t) - s.uy * Math.sin(t)), uy: k * (s.ux * Math.sin(t) + s.uy * Math.cos(t)) }, done: false };
  },
};
