import { evaluate, type Expr } from "../investigate/expr";
import { readSurface, tex } from "../multi/common";
import { along, branches, euler, flow, type Fn2, type P } from "../ode/field";
import { field, level } from "./contour";
import { pickExample, type Example } from "./examples";
import { axes, clipped, planeOf, rounded, snap, toY, type Plane } from "./plane";
import { dot, formula, INK, line, poly } from "./svg";
import type { Sim } from "./types";

/** The direction field of y' = f(x, y), the solution through a point, and Euler's method. */
type State = { f: string; x: number; y: number; left: number; right: number; low: number; high: number; show: string; h: number; t: number };

const view = { left: -4, right: 4, low: -2.5, high: 2.5 };
const EXAMPLES: Example<State>[] = [
  { title: "y′ = x − y", state: { f: "x-y", ...view, x: -2, y: 1 } },
  { title: "y′ = y", state: { f: "y", ...view, x: 0, y: 0.5 } },
  { title: "y′ = y(1 − y), לוגיסטית", state: { f: "y(1-y)", left: -4, right: 4, low: -1, high: 2, x: -2, y: 0.2 } },
  { title: "y′ = −x/y, מעגלים", state: { f: "-\\frac{x}{y}", ...view, x: 0, y: 2 } },
  { title: "y′ = y², יוצא לאינסוף", state: { f: "y^2", left: -3, right: 3, low: -4, high: 4, x: 0, y: 1 } },
  { title: "y′ = x² + y², בלי נוסחה", state: { f: "x^2+y^2", left: -2, right: 2, low: -2, high: 2, x: 0, y: 0 } },
  { title: "כמה פתרונות דרך הראשית", against: true, state: { f: "3\\sqrt[3]{y^2}", left: -2, right: 2, low: -2, high: 2, x: 0, y: 0 } },
];

interface Right { expr: Expr; f: Fn2; latex: string }
const known = new Map<string, Right>();
function right(latex: string): Right {
  let r = known.get(latex);
  if (!r) {
    const expr = readSurface(latex);
    if (known.size > 40) known.clear();
    known.set(latex, (r = { expr, f: (x, y) => evaluate(expr, { x, y }), latex: tex(expr) }));
  }
  return r;
}
const planeFor = (s: State): Plane => planeOf(s.left, s.right, s.low, s.high);
const pictures = new Map<string, string>();
/** A short line with the slope f(x, y) at every point of a grid. */
function segments(s: State, p: Plane): string {
  const key = [s.f, s.left, s.right, s.low, s.high].join("|");
  let svg = pictures.get(key);
  if (svg === undefined) {
    const { f } = right(s.f);
    const out: string[] = [];
    const step = 26;
    for (let px = p.box.x + step / 2; px < p.box.x + p.box.w; px += step) for (let py = p.box.y + step / 2; py < p.box.y + p.box.h; py += step) {
      const m = f(p.toX(px), toY(p, py));
      if (Number.isNaN(m)) continue;
      const slope = ((m * p.box.h) / (p.top - p.bottom)) * ((p.right - p.left) / p.box.w);
      const a = Math.atan(slope);
      const [dx, dy] = [9 * Math.cos(a), 9 * Math.sin(a)];
      out.push(line([px - dx, py + dy], [px + dx, py - dy], { color: "#74c0fc", width: 1.8 }));
    }
    if (pictures.size > 40) pictures.clear();
    pictures.set(key, (svg = out.join("")));
  }
  return svg;
}
/** Everything that is calculated from the point. */
function curves(s: State) {
  const { f } = right(s.f);
  const frame = { left: s.left, right: s.right, bottom: s.low, top: s.high };
  const from: P = [s.x, s.y];
  return { f, back: flow(f, from, -1, frame), on: flow(f, from, 1, frame), more: branches(f, from, frame), steps: s.show === "euler" ? euler(f, from, s.h, frame) : [] };
}

export const slope: Sim<State> = {
  id: "slope",
  title: "שדה כיוונים",
  about: "בכל נקודה המשוואה קובעת שיפוע. פתרון הוא עקומה שהולכת לפי הקווים. גוררים את נקודת ההתחלה",
  play: "מתקדם לאורך הפתרון",
  initial: { f: "x-y", x: -2, y: 1, left: -4, right: 4, low: -2.5, high: 2.5, show: "solution", h: 0.5, t: 1 },
  draw(s) {
    const { latex } = right(s.f);
    const p = planeFor(s);
    const { f, back, on, more, steps } = curves(s);
    const put = (list: readonly P[]) => list.map(([x, y]): P => [p.X(x), Math.min(3000, Math.max(-3000, p.Y(y)))]);
    const m = f(s.x, s.y);
    const until = s.x + (s.right - s.x) * s.t;
    const shownOn = on.filter((q) => q[0] <= until + 1e-9);
    const shownSteps = steps.filter((q) => q[0] <= until + 1e-9);
    const iso = s.show === "iso" && Number.isFinite(m) ? level(field(f, { left: s.left, right: s.right, bottom: s.low, top: s.high, nx: 120, ny: 72 }), m) : [];
    const last = shownSteps[shownSteps.length - 1];
    const there = last ? along(on, last[0]) : null;
    const end = on[on.length - 1];
    const facts = [
      { id: "slope", label: "השיפוע בנקודה", value: Number.isFinite(m) ? rounded(m) : "לא מוגדר" },
      ...(last
        ? [
            { id: "euler", label: `אוילר ב-x = ${Number(last[0].toFixed(3))}`, value: rounded(last[1]) },
            { id: "exact", label: "הפתרון שם", value: there === null ? "לא מגיע לשם" : rounded(there) },
            ...(there === null ? [] : [{ id: "error", label: "השגיאה", value: rounded(Math.abs(last[1] - there), 4) }]),
          ]
        : [{ id: "end", label: "הפתרון מימין לנקודה", value: !Number.isFinite(m) ? "אין" : end[0] >= s.right - 1e-6 ? `y(${s.right}) ${/^≈/.test(rounded(along(on, s.right) ?? end[1])) ? "" : "= "}${rounded(along(on, s.right) ?? end[1])}` : `יוצא מהציור ליד x = ${Number(end[0].toFixed(2))}` }]),
    ];
    return {
      svg: [
        axes(p),
        clipped([
          segments(s, p),
          ...iso.map((c) => poly(put(c), { color: INK.orange, width: 3, dashed: true })),
          poly(put(back), { color: INK.blue, width: 3 }),
          poly(put(shownOn), { color: INK.blue, width: 3 }),
          ...(s.t >= 1 ? more.map((c) => poly(put(c), { color: INK.purple, width: 3 })) : []),
          shownSteps.length ? poly(put(shownSteps), { color: INK.red, width: 2.5 }) : "",
          ...put(shownSteps).map((q) => dot(q, INK.red, 3.5)),
        ].join("")),
        formula(34, 20, `y'=${latex}`, INK.line, 19),
        dot([p.X(s.x), p.Y(s.y)], INK.line, 6),
      ].join(""),
      handles: [{ id: "p", label: "נקודת ההתחלה", x: p.X(s.x), y: p.Y(s.y), color: INK.orange }],
      facts,
      ...(!Number.isFinite(m)
        ? { hint: "המשוואה לא מוגדרת בנקודה הזאת. אפשר לגרור אותה למקום אחר." }
        : more.length
          ? { hint: "דרך הנקודה הזאת עובר יותר מפתרון אחד, כי הנגזרת של f לפי y לא רציפה כאן." }
          : iso.length
            ? { hint: "הקו המקווקו הוא איזוקלינה: בכל הנקודות שלו השיפוע הוא כמו בנקודה." }
            : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["f"], "משוואה שלי"),
    { kind: "choice", label: "מה מציגים", value: s.show, options: [["solution", "הפתרון"], ["euler", "שיטת אוילר"], ["iso", "איזוקלינה"]], set: (show) => ({ ...s, show, t: 1 }) },
    ...(s.show === "euler" ? [{ kind: "slider" as const, label: "גודל הצעד h", value: s.h, text: String(s.h), min: 0.05, max: 1, step: 0.05, set: (h: number) => ({ ...s, h: Number(h.toFixed(2)) }) }] : []),
  ],
  drag(s, handle, px, py) {
    if (handle !== "p") return s;
    const p = planeFor(s);
    const [x, y] = [snap(p.toX(px), p), snap(toY(p, py), p)];
    return { ...s, t: 1, x: Math.min(s.right, Math.max(s.left, x)), y: Math.min(s.high, Math.max(s.low, y)) };
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = s.t + dt / 6;
    return t >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t }, done: false };
  },
};
