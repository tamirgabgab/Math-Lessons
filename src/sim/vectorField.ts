import { evaluate, type Expr } from "../investigate/expr";
import { partial, readSurface, tex } from "../multi/common";
import { rule } from "../fields/common";
import { type Fn2, type P } from "../ode/field";
import { pickExample, type Example } from "./examples";
import { axes, clipped, planeOf, rounded, snap, toY, type Plane } from "./plane";
import { circle, dot, formula, INK, line, poly, text } from "./svg";
import type { Sim } from "./types";

/** Two simulations of a plane field F = (P, Q): the work along a path, and what the divergence and the rotor mean. */

interface Known { P: Fn2; Q: Fn2; div: Fn2; rot: Fn2; latex: string; conservative: boolean }
const known = new Map<string, Known>();
const fn = (e: Expr): Fn2 => (x, y) => evaluate(e, { x, y });
export function fieldOf(p: string, q: string): Known {
  const key = `${p}|${q}`;
  let f = known.get(key);
  if (!f) {
    const [a, b] = [readSurface(p), readSurface(q)];
    const [px, py, qx, qy] = [partial(a, "x"), partial(a, "y"), partial(b, "x"), partial(b, "y")].map(fn);
    const rot: Fn2 = (x, y) => qx(x, y) - py(x, y);
    f = { P: fn(a), Q: fn(b), div: (x, y) => px(x, y) + qy(x, y), rot, latex: `\\underline{F}=\\left(${tex(a)},\\ ${tex(b)}\\right)`, conservative: [[0.7, 1.3], [-1.1, 0.4], [1.9, -0.8], [-0.6, -1.7]].every(([x, y]) => Math.abs(rot(x, y)) < 1e-7) };
    if (known.size > 40) known.clear();
    known.set(key, f);
  }
  return f;
}
const REACH = 4;
const PLANE = planeOf(-REACH, REACH, -REACH * (346 / 592), REACH * (346 / 592));

/** An arrow in the picture, with a head that fits its length. */
export function pointer(from: P, to: P, color: string, width: number): string {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const l = Math.hypot(dx, dy);
  if (!(l > 1)) return "";
  const h = Math.min(10, 3 + width * 2, l * 0.6);
  const [u, v] = [dx / l, dy / l];
  const wing = (k: number): P => [to[0] - h * u + k * h * 0.5 * v, to[1] - h * v - k * h * 0.5 * u];
  return line(from, to, { color, width }) + poly([wing(1), to, wing(-1)], { color, width });
}
const pictures = new Map<string, string>();
/** The field as arrows on a grid. A long vector is drawn shorter, so that the arrows don't cover each other. */
export function arrows(key: string, P: Fn2, Q: Fn2, p: Plane, step = 37): string {
  let svg = pictures.get(key);
  if (svg === undefined) {
    const spots: [number, number, number, number][] = [];
    for (let px = p.box.x + step / 2; px < p.box.x + p.box.w; px += step) for (let py = p.box.y + step / 2; py < p.box.y + p.box.h; py += step) {
      const [x, y] = [p.toX(px), toY(p, py)];
      const [a, b] = [P(x, y), Q(x, y)];
      if (Number.isFinite(a) && Number.isFinite(b)) spots.push([px, py, a, b]);
    }
    const sizes = spots.map((s) => Math.hypot(s[2], s[3])).sort((a, b) => a - b);
    const middle = sizes[Math.floor(sizes.length / 2)] || 1;
    svg = spots.map(([px, py, a, b]) => {
      const m = Math.hypot(a, b);
      if (m < 1e-9) return dot([px, py], "#74c0fc", 1.5);
      const l = (step * 0.9 * m) / (m + middle * 0.6);
      const [dx, dy] = [(a / m) * (l / 2), (b / m) * (l / 2)];
      return pointer([px - dx, py + dy], [px + dx, py - dy], "#74c0fc", 1.5);
    }).join("");
    if (pictures.size > 40) pictures.clear();
    pictures.set(key, svg);
  }
  return svg;
}
const inside = (p: Plane, x: number, y: number): P => [Math.min(p.right, Math.max(p.left, x)), Math.min(p.top, Math.max(p.bottom, y))];
const at = (p: Plane, [x, y]: P): P => [p.X(x), p.Y(y)];

// ---------- the work along a path ----------

type Work = { p: string; q: string; ax: number; ay: number; bx: number; by: number; mx: number; my: number; nx: number; ny: number; two: boolean; t: number };
const PATHS = { ax: -2.4, ay: -1, bx: 2.4, by: 1, mx: -0.6, my: 1.4, nx: 0.8, ny: -1.4 };
const WORK: Example<Work>[] = [
  { title: "שדה משמר: \u2066(y, x)\u2069", state: { p: "y", q: "x", ...PATHS } },
  { title: "סיבוב: \u2066(−y, x)\u2069", against: true, state: { p: "-y", q: "x", ...PATHS } },
  { title: "כוח קבוע: \u2066(0, −1)\u2069", state: { p: "0", q: "-1", ...PATHS } },
  { title: "קפיץ: \u2066(−x, −y)\u2069", state: { p: "-x", q: "-y", ...PATHS } },
  { title: "גזירה: \u2066(y, 0)\u2069", against: true, state: { p: "y", q: "0", ...PATHS } },
  { title: "מערבולת סביב חור", against: true, state: { p: "\\frac{-y}{x^2+y^2}", q: "\\frac{x}{x^2+y^2}", ax: 2, ay: 0, bx: -2, by: 0, mx: 0, my: 1.6, nx: 0, ny: -1.6 } },
];
/** A parabola from A to B that goes through M in the middle: the place and the velocity at u. */
export function bow(A: P, M: P, B: P): { at: (u: number) => P; to: (u: number) => P } {
  const K = [0, 1].map((i) => 2 * M[i] - (A[i] + B[i]) / 2);
  const both = (f: (i: 0 | 1) => number): P => [f(0), f(1)];
  return {
    at: (u) => both((i) => (1 - u) ** 2 * A[i] + 2 * u * (1 - u) * K[i] + u * u * B[i]),
    to: (u) => both((i) => 2 * (1 - u) * (K[i] - A[i]) + 2 * u * (B[i] - K[i])),
  };
}
export function workAlong(F: Known, way: ReturnType<typeof bow>, until = 1): number {
  return rule((u) => {
    const [x, y] = way.at(u);
    const [dx, dy] = way.to(u);
    return F.P(x, y) * dx + F.Q(x, y) * dy;
  }, 0, until, 8);
}
const clean = (v: number) => rounded(Math.abs(v) < 5e-7 ? 0 : v, 3);

export const workSim: Sim<Work> = {
  id: "work",
  title: "עבודה לאורך מסלול",
  about: "האינטגרל הקווי של שדה לאורך שני מסלולים בין אותן נקודות. גוררים את הקצוות ואת אמצע המסלול",
  play: "מתקדם לאורך המסלול",
  initial: { p: "y", q: "x", ...PATHS, two: true, t: 1 },
  draw(s) {
    const F = fieldOf(s.p, s.q);
    const p = PLANE;
    const [A, B, M, N]: P[] = [[s.ax, s.ay], [s.bx, s.by], [s.mx, s.my], [s.nx, s.ny]];
    const ways = [{ way: bow(A, M, B), color: INK.blue, m: M, name: "C_1" }, ...(s.two ? [{ way: bow(A, N, B), color: INK.purple, m: N, name: "C_2" }] : [])];
    const works = ways.map(({ way }) => workAlong(F, way, s.t));
    const real = works.every(Number.isFinite);
    const show = (v: number) => (Number.isFinite(v) ? clean(v) : "לא מוגדר");
    return {
      svg: [
        axes(p),
        clipped([
          arrows(`${s.p}|${s.q}`, F.P, F.Q, p),
          ...ways.map(({ way, color }) => {
            const chain = (to: number) => Array.from({ length: 61 }, (_, i) => at(p, way.at((to * i) / 60)));
            return poly(chain(1), { color, width: 1.5, dashed: true }) + (s.t > 0 ? poly(chain(s.t), { color, width: 3.5 }) : "");
          }),
          ...(s.t > 0 && s.t < 1 ? ways : []).map(({ way, color }) => {
            const here = way.at(s.t);
            const [a, b] = [F.P(...here), F.Q(...here)];
            const k = Math.min(1, 1.3 / Math.hypot(a, b));
            return `${Number.isFinite(k) ? pointer(at(p, here), at(p, [here[0] + a * k, here[1] + b * k]), INK.orange, 3) : ""}${dot(at(p, here), color, 6)}`;
          }),
        ].join("")),
        formula(34, 20, F.latex, INK.line, 18),
        ...ways.map(({ way, color, name }) => { const [x, y] = at(p, way.at(0.72)); return formula(x + 8, y - 26, name, color, 17); }),
        text(...(([x, y]: P): P => [x, y + 20])(at(p, A)), "A", { bold: true }),
        text(...(([x, y]: P): P => [x, y + 20])(at(p, B)), "B", { bold: true }),
        dot(at(p, A), INK.line, 6),
        dot(at(p, B), INK.line, 6),
      ].join(""),
      handles: [
        { id: "a", label: "נקודת ההתחלה A", x: p.X(s.ax), y: p.Y(s.ay), color: INK.line },
        { id: "b", label: "נקודת הסיום B", x: p.X(s.bx), y: p.Y(s.by), color: INK.line },
        { id: "m", label: "אמצע המסלול הראשון", x: p.X(s.mx), y: p.Y(s.my), color: INK.blue },
        ...(s.two ? [{ id: "n", label: "אמצע המסלול השני", x: p.X(s.nx), y: p.Y(s.ny), color: INK.purple }] : []),
      ],
      facts: [
        { id: "w1", label: s.two ? "העבודה לאורך C₁" : "העבודה", value: show(works[0]) },
        ...(s.two ? [{ id: "w2", label: "העבודה לאורך C₂", value: show(works[1]) }, { id: "diff", label: "ההפרש, המסלול הסגור", value: show(works[0] - works[1]) }] : []),
        { id: "rot", label: "Qx = Py בכל מקום?", value: F.conservative ? "כן" : "לא" },
      ],
      ...(!real ? { hint: "המסלול עובר דרך נקודה שבה השדה לא מוגדר. אפשר לגרור אותו משם." } : s.t > 0 && s.t < 1 ? { hint: "החץ הכתום הוא השדה בנקודה. כשהוא בכיוון ההתקדמות העבודה גדלה, וכשהוא נגדה היא קטנה." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, WORK, ["p", "q"], "שדה שלי"),
    { kind: "check", label: "שני מסלולים", value: s.two, set: (two) => ({ ...s, two }) },
  ],
  drag(s, handle, px, py) {
    const p = PLANE;
    const [x, y] = inside(p, snap(p.toX(px), p), snap(toY(p, py), p));
    const names: Record<string, Partial<Work>> = { a: { ax: x, ay: y }, b: { bx: x, by: y }, m: { mx: x, my: y }, n: { nx: x, ny: y } };
    const next = { ...s, ...names[handle], t: 1 };
    // the two ends stay apart
    return next.ax === next.bx && next.ay === next.by ? s : next;
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = s.t + dt / 6;
    return t >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t }, done: false };
  },
};

// ---------- divergence and rotor ----------

type Flow = { p: string; q: string; x: number; y: number; r: number; show: string; t: number };
const FLOW: Example<Flow>[] = [
  { title: "מקור: \u2066(x, y)\u2069", state: { p: "x", q: "y", x: 1.2, y: 0.6 } },
  { title: "סיבוב: \u2066(−y, x)\u2069", state: { p: "-y", q: "x", x: 1.2, y: 0.6 } },
  { title: "בור: \u2066(−x, −y)\u2069", state: { p: "-x", q: "-y", x: 1.6, y: 0.8 } },
  { title: "אוכף: \u2066(x, −y)\u2069", state: { p: "x", q: "-y", x: 0.6, y: 0.8 } },
  { title: "גזירה: \u2066(y, 0)\u2069", state: { p: "y", q: "0", x: 0, y: 1 } },
  { title: "תלוי במקום: \u2066(x², 0)\u2069", state: { p: "x^2", q: "0", x: 0.8, y: 0.4 } },
  { title: "מערבולת בלי רוטור", state: { p: "\\frac{-y}{x^2+y^2}", q: "\\frac{x}{x^2+y^2}", x: 1.6, y: 0 } },
];
/** Where the flow takes a point in time T. */
export function carried({ P, Q }: Pick<Known, "P" | "Q">, [x0, y0]: P, T: number): P {
  let [x, y] = [x0, y0];
  const n = Math.max(1, Math.ceil(T * 40));
  const h = T / n;
  for (let i = 0; i < n; i++) {
    const [a1, b1] = [P(x, y), Q(x, y)];
    const [a2, b2] = [P(x + (h * a1) / 2, y + (h * b1) / 2), Q(x + (h * a1) / 2, y + (h * b1) / 2)];
    const [a3, b3] = [P(x + (h * a2) / 2, y + (h * b2) / 2), Q(x + (h * a2) / 2, y + (h * b2) / 2)];
    const [a4, b4] = [P(x + h * a3, y + h * b3), Q(x + h * a3, y + h * b3)];
    x += (h * (a1 + 2 * a2 + 2 * a3 + a4)) / 6;
    y += (h * (b1 + 2 * b2 + 2 * b3 + b4)) / 6;
    if (!(Math.abs(x) < 50 && Math.abs(y) < 50)) return [NaN, NaN];
  }
  return [x, y];
}
const TAU = 2 * Math.PI;
const ring = (c: P, r: number, n = 72): P[] => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos((TAU * i) / n), c[1] + r * Math.sin((TAU * i) / n)]);
const areaOf = (ps: readonly P[]) => Math.abs(ps.reduce((s, [x, y], i) => { const [u, v] = ps[(i + 1) % ps.length]; return s + x * v - u * y; }, 0)) / 2;

export const flowSim: Sim<Flow> = {
  id: "flow",
  title: "דיברגנץ ורוטור",
  about: "השדה הוא זרימה של מים. דיברגנץ: כתם צבע שמתרחב או מתכווץ. רוטור: גלגל כפות שמסתובב. גוררים את הנקודה",
  play: "הזרימה מתחילה",
  initial: { p: "x", q: "y", x: 1.2, y: 0.6, r: 0.5, show: "div", t: 0 },
  draw(s) {
    const F = fieldOf(s.p, s.q);
    const p = PLANE;
    const c: P = [s.x, s.y];
    const [div, rot] = [F.div(...c), F.rot(...c)];
    const wheel = s.show === "rot";
    const area = Math.PI * s.r ** 2;
    const total = (g: (x: number, y: number, cos: number, sin: number) => number) => rule((t) => { const [a, b] = [Math.cos(t), Math.sin(t)]; return g(s.x + s.r * a, s.y + s.r * b, a, b) * s.r; }, 0, TAU, 3) / area;
    const out = total((x, y, a, b) => F.P(x, y) * a + F.Q(x, y) * b);
    const turn = total((x, y, a, b) => F.Q(x, y) * a - F.P(x, y) * b);
    const blob = ring(c, s.r).map((q) => carried(F, q, s.t));
    const ok = Number.isFinite(div + rot + out + turn);
    const whole = blob.every((q) => q.every(Number.isFinite));
    const now = whole ? areaOf(blob) / areaOf(ring(c, s.r)) : NaN;
    const R = s.r * (p.box.w / (p.right - p.left));
    const [cx, cy] = at(p, c);
    const angle = (rot / 2) * s.t;
    const show = (v: number) => (Number.isFinite(v) ? clean(v) : "לא מוגדר");
    return {
      svg: [
        axes(p),
        clipped([
          arrows(`${s.p}|${s.q}`, F.P, F.Q, p),
          circle([cx, cy], R, { color: INK.soft, width: 2, dashed: true }),
          ...(wheel
            ? [
                circle([cx, cy], R, { color: INK.purple, width: 2.5, fill: INK.purple, opacity: 0.12 }),
                ...(ok ? [0, 1, 2, 3].map((k) => {
                  const a = angle + (k * Math.PI) / 2;
                  const tip: P = [cx + R * Math.cos(a), cy - R * Math.sin(a)];
                  return line([cx, cy], tip, { color: k ? INK.purple : INK.red, width: 3.5 }) + dot(tip, k ? INK.purple : INK.red, 5);
                }) : []),
              ]
            : whole ? [poly(blob.map((q) => at(p, q)), { color: INK.green, width: 2.5, fill: INK.green, opacity: 0.25 }, true)] : []),
          // the field on the edge of the small circle
          ...(s.t === 0 && ok ? ring(c, s.r, 12).map((q) => {
            const [a, b] = [F.P(...q), F.Q(...q)];
            const k = Math.min(0.5, 0.9 / Math.hypot(a, b));
            return Number.isFinite(k) ? pointer(at(p, q), at(p, [q[0] + a * k, q[1] + b * k]), INK.orange, 2) : "";
          }) : []),
        ].join("")),
        formula(34, 20, F.latex, INK.line, 18),
        dot([cx, cy], INK.line, 5),
      ].join(""),
      handles: [{ id: "c", label: "מרכז העיגול", x: cx, y: cy, color: INK.orange }],
      facts: wheel
        ? [
            { id: "rot", label: "הרוטור בנקודה, Qx − Py", value: show(rot) },
            { id: "turn", label: "הסירקולציה על המעגל ÷ השטח", value: show(turn) },
            { id: "speed", label: "מהירות הסיבוב של הגלגל", value: show(rot / 2) },
          ]
        : [
            { id: "div", label: "הדיברגנץ בנקודה, Px + Qy", value: show(div) },
            { id: "out", label: "השטף החוצה מהמעגל ÷ השטח", value: show(out) },
            { id: "area", label: "שטח הכתם, ביחס להתחלה", value: show(now) },
          ],
      ...(!ok ? { hint: "השדה לא מוגדר כאן. אפשר לגרור את הנקודה למקום אחר." } : { hint: wheel ? "ככל שהמעגל קטן יותר, הסירקולציה חלקי השטח מתקרבת לרוטור." : "ככל שהמעגל קטן יותר, השטף חלקי השטח מתקרב לדיברגנץ." }),
    };
  },
  controls: (s) => [
    pickExample(s, FLOW, ["p", "q"], "שדה שלי"),
    { kind: "choice", label: "מה מציגים", value: s.show, options: [["div", "דיברגנץ"], ["rot", "רוטור"]], set: (show) => ({ ...s, show, t: 0 }) },
    { kind: "slider", label: "רדיוס המעגל", value: s.r, text: String(s.r), min: 0.1, max: 1.2, step: 0.05, set: (r) => ({ ...s, r: Number(r.toFixed(2)), t: 0 }) },
  ],
  drag(s, handle, px, py) {
    if (handle !== "c") return s;
    const [x, y] = inside(PLANE, snap(PLANE.toX(px), PLANE), snap(toY(PLANE, py), PLANE));
    return { ...s, x, y, t: 0 };
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = s.t + dt / 4;
    return t >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t }, done: false };
  },
};
