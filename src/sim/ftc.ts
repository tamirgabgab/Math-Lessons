import { unbounded } from "../analysis/riemann";
import { suspects } from "../analysis/points";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, exactly, plane, planeOf, rounded, snap, type Box, type Fn, type Plane } from "./plane";
import { dot, formula, INK, line, path, poly, rect, text, type P } from "./svg";
import type { Sim } from "./types";

type State = { latex: string; a: number; x: number; mean: boolean; left: number; right: number };

const EXAMPLES: Example<State>[] = [
  { title: "cos x", state: { latex: "f(x)=\\cos x", a: 0, x: 1, left: -1, right: 7 } },
  { title: "x²", state: { latex: "f(x)=x^2", a: 0, x: 1, left: -1.5, right: 2.5 } },
  { title: "x/2 − 1, גם שטח שלילי", state: { latex: "f(x)=\\frac{x}{2}-1", a: 0, x: 1, left: -1, right: 6 } },
  { title: "קפיצה ב-0, אין ל-F נגזרת שם", against: true, state: { latex: "f(x)=\\frac{\\left|x\\right|}{x}+1", a: -2, x: 0, left: -2.5, right: 2.5 } },
  { title: "קפיצה ב-1", against: true, state: { latex: "f(x)=2+\\frac{\\left|x-1\\right|}{x-1}", a: 0, x: 1, left: -0.5, right: 3 } },
];

const TOP: Box = { x: 24, y: 10, w: 592, h: 168 };
const LOW: Box = { x: 24, y: 200, w: 592, h: 168 };
const CELLS = 300;

export interface Area {
  F: Fn;
  /** Where F exists. */
  from: number;
  to: number;
}
let kept: { key: string; area: Area | null } | null = null;
/** F(x) = ∫ₐˣ f, as far to each side as f stays bounded. null when it can't start at a. */
export function areaFrom(s: Pick<State, "latex" | "a" | "left" | "right">): Area | null {
  const key = `${s.latex}|${s.a}|${s.left}|${s.right}`;
  if (kept?.key === key) return kept.area;
  const { f, expr, v } = compile(s.latex);
  // a single missing point doesn't change the integral
  const at = (x: number) => { const y = f(x); return Number.isFinite(y) ? y : (f(x - 1e-7) + f(x + 1e-7)) / 2; };
  const special = suspects(expr, v, s.left, s.right);
  const stops = special.filter((x) => unbounded(expr, v, x - 1e-3, x + 1e-3));
  const cell = (p: number, q: number) => {
    const m = (p + q) / 2, h = (q - p) / 2, g = h * Math.sqrt(0.6);
    return (h * (5 * at(m - g) + 8 * at(m) + 5 * at(m + g))) / 9;
  };
  // a jump or a corner always falls between two cells, so that every cell is smooth
  const side = (end: number) => {
    const dir = Math.sign(end - s.a);
    const all = [...Array.from({ length: CELLS + 1 }, (_, i) => s.a + ((end - s.a) * i) / CELLS), ...special.filter((x) => (x - s.a) * dir > 0 && (end - x) * dir > 0)].sort((p, q) => (p - q) * dir);
    const nodes = [s.a];
    const total = [0];
    if (dir !== 0) for (let i = 1; i < all.length; i++) {
      const [p, q] = [all[i - 1], all[i]];
      if (p === q) continue;
      // the end is allowed to stop on the edge of the domain
      if (stops.some((x) => (x - p) * (x - q) <= 0) || !Number.isFinite(at(p + (q - p) / 1000)) || !Number.isFinite(at(q - (q - p) / 1000))) break;
      const part = cell(p, q);
      if (!Number.isFinite(part)) break;
      nodes.push(q);
      total.push(total[total.length - 1] + part);
    }
    return { nodes, total, dir, end: nodes[nodes.length - 1] };
  };
  const [back, ahead] = [side(s.left), side(s.right)];
  const F = (x: number) => {
    if (x < back.end - 1e-9 || x > ahead.end + 1e-9) return NaN;
    const { nodes, total, dir } = x < s.a ? back : ahead;
    // the last node on the way to x
    let [lo, hi] = [0, nodes.length - 1];
    while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if ((x - nodes[m]) * dir >= 0) lo = m; else hi = m - 1; }
    return total[lo] + (Math.abs(x - nodes[lo]) < 1e-12 ? 0 : cell(nodes[lo], x));
  };
  const area = ahead.end > back.end ? { F, from: back.end, to: ahead.end } : null;
  kept = { key, area };
  return area;
}

/** The slopes of F just left and just right of x. */
export function slopes(F: Fn, x: number): [number, number] {
  const e = 1e-5;
  return [(F(x) - F(x - e)) / e, (F(x + e) - F(x)) / e];
}

const upper = (s: State): Plane => plane(compile(s.latex).f, s.left, s.right, TOP);
const inside = (s: State, area: Area) => Math.min(area.to, Math.max(area.from, s.x));

export const ftc: Sim<State> = {
  id: "ftc",
  title: "המשפט היסודי",
  about: "השטח שנצבר מתחת ל-f מצייר את F, והשיפוע של F הוא הגובה של f",
  play: "מזיז את x וצובר שטח",
  initial: { latex: "f(x)=\\cos x", a: 0, x: 1, mean: false, left: -1, right: 7 },
  draw(s) {
    const c = compile(s.latex);
    const p = upper(s);
    const area = areaFrom(s);
    const name = formula(34, 14, c.latex, INK.line, 18);
    const start = { id: "a", label: "נקודת ההתחלה a", x: p.X(s.a), y: p.Y(0), color: INK.orange };
    if (!area) return { svg: [axes(p), clipped(curve(c.f, p, INK.line), TOP), name].join(""), handles: [start], facts: [], note: "אי אפשר לצבור שטח מהנקודה הזאת, כי הפונקציה לא מוגדרת או לא חסומה לידה. אפשר לגרור את a." };
    const { F } = area;
    const x = inside(s, area);
    const reach = plane(F, s.left, s.right, LOW);
    const q = planeOf(s.left, s.right, reach.bottom, reach.top, LOW);
    const [l, r] = slopes(F, x);
    const [hasL, hasR] = [Number.isFinite(l), Number.isFinite(r)];
    const slope = hasL && hasR ? (Math.abs(l - r) < 1e-3 * (1 + Math.abs(l)) ? (l + r) / 2 : null) : hasL ? l : hasR ? r : null;
    const corner = hasL && hasR && slope === null;
    const height = c.f(x);
    const steps = 160;
    const shade = (sign: 1 | -1, color: string) => {
      const ps: P[] = Array.from({ length: steps + 1 }, (_, i) => { const t = s.a + ((x - s.a) * i) / steps; const y = c.f(t); return [p.X(t), p.Y(sign > 0 ? Math.max(0, y || 0) : Math.min(0, y || 0))]; });
      return poly([[p.X(s.a), p.Y(0)], ...ps, [p.X(x), p.Y(0)]], { color: "none", fill: color, opacity: 0.28 }, true);
    };
    const mean = Math.abs(x - s.a) > 1e-9 ? F(x) / (x - s.a) : null;
    const tangent = (m: number, from: number, to: number) => line([q.X(from), q.Y(F(x) + m * (from - x))], [q.X(to), q.Y(F(x) + m * (to - x))], { color: INK.red, width: 2.5 });
    const reachX = (s.right - s.left) * 0.13;
    let trace = "";
    for (let i = 0; i <= 320; i++) { const t = area.from + ((area.to - area.from) * i) / 320; trace += `${i ? "L" : "M"}${q.X(t).toFixed(1)} ${q.Y(F(t)).toFixed(1)}`; }
    let sofar = "";
    for (let i = 0; i <= 200; i++) { const t = s.a + ((x - s.a) * i) / 200; sofar += `${i ? "L" : "M"}${q.X(t).toFixed(1)} ${q.Y(F(t)).toFixed(1)}`; }
    return {
      svg: [
        axes(p), axes(q),
        clipped([
          // an area to the left of a counts with the opposite sign
          shade(1, x >= s.a ? INK.blue : INK.red), shade(-1, x >= s.a ? INK.red : INK.blue),
          s.mean && mean !== null ? rect(Math.min(p.X(s.a), p.X(x)), Math.min(p.Y(0), p.Y(mean)), Math.abs(p.X(x) - p.X(s.a)), Math.abs(p.Y(mean) - p.Y(0)), { color: INK.purple, dashed: true, width: 2 }) : "",
          curve(c.f, p, INK.line),
          Number.isFinite(height) ? line([p.X(x), p.Y(0)], [p.X(x), p.Y(height)], { color: INK.red, width: 3 }) : "",
        ].join(""), TOP),
        clipped([
          path(trace, { color: INK.soft, width: 2, dashed: true }),
          path(sofar, { color: INK.green, width: 3.5 }),
          slope !== null ? tangent(slope, x - reachX, x + reachX) : corner ? tangent(l, x - reachX, x) + tangent(r, x, x + reachX) : "",
        ].join(""), LOW),
        Number.isFinite(height) ? dot([p.X(x), p.Y(height)], INK.red, 4) : "",
        dot([q.X(x), q.Y(F(x))], INK.red),
        text(p.X(s.a), p.Y(0) + (p.Y(0) > 150 ? -17 : 17), "a", { size: 17, bold: true, color: INK.orange }),
        text(p.X(x) + 14, p.Y(0) + (p.Y(0) > 150 ? -17 : 17), "x", { size: 17, bold: true, color: INK.blue }),
        name,
        formula(34, 204, `F(x)=\\int_a^x f(t)\\,dt`, INK.green, 16),
      ].join(""),
      handles: [start, { id: "x", label: "הנקודה x", x: p.X(x), y: p.Y(0), color: INK.blue }],
      facts: [
        { id: "F", label: "השטח שנצבר F(x)", value: exactly(F(x)) },
        { id: "slope", label: "השיפוע של F", value: slope !== null ? rounded(slope) : corner ? "לא קיים" : "לא מוגדר" },
        { id: "f", label: "הגובה f(x)", value: Number.isFinite(height) ? rounded(height) : "לא מוגדר" },
        ...(s.mean && mean !== null ? [{ id: "mean", label: "הערך הממוצע בקטע", value: exactly(mean) }] : []),
      ],
      ...(corner ? { note: "f לא רציפה בנקודה הזאת. F עדיין רציפה, אבל יש לה פינה ואין לה שם נגזרת." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex"]),
    { kind: "check", label: "מלבן הערך הממוצע", value: s.mean, set: (mean) => ({ ...s, mean }) },
  ],
  drag(s, handle, px) {
    const p = upper(s);
    const x = Math.min(s.right, Math.max(s.left, snap(p.toX(px), p)));
    return handle === "a" ? { ...s, a: x } : { ...s, x };
  },
  start(s) {
    const area = areaFrom(s);
    return area && s.x >= area.to - (s.right - s.left) / 200 ? { ...s, x: s.a } : s;
  },
  step(s, dt) {
    const area = areaFrom(s);
    if (!area) return { state: s, done: true };
    const x = inside(s, area) + ((s.right - s.left) / 9) * dt;
    return x >= area.to ? { state: { ...s, x: area.to }, done: true } : { state: { ...s, x }, done: false };
  },
};
