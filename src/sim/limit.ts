import { limitOf } from "../analysis/asymptotic";
import { nice } from "../draw/nice";
import { axes, clipped, compile, curve, plane, rounded, snap, type Compiled, type Plane } from "./plane";
import { circle, dot, formula, INK, line, rect, text } from "./svg";
import type { Sim } from "./types";

type State = { latex: string; a: number; eps: number; delta: number; auto: boolean; left: number; right: number };

const SMALLEST = 0.02;
const view = (s: State): Plane => plane(compile(s.latex).f, s.left, s.right);

/** The limit at a, or null when it doesn't exist, is infinite or couldn't be decided. */
export function limitAt(c: Compiled, a: number): number | null {
  const sides = ([1, -1] as const).map((side) => limitOf(c.expr, c.v, { at: a, side }));
  const [r, l] = sides;
  return typeof r === "number" && typeof l === "number" && Number.isFinite(r) && Number.isFinite(l) && Math.abs(r - l) < 1e-9 * (1 + Math.abs(r)) ? r : null;
}

/** The largest δ that works for this ε, up to `most`. Checked at close points, then narrowed down. */
export function largestDelta(f: (x: number) => number, a: number, L: number, eps: number, most: number): number {
  const fails = (d: number) => [a + d, a - d].some((x) => !(Math.abs(f(x) - L) < eps));
  const N = 4000;
  for (let i = 1; i <= N; i++) {
    if (!fails((most * i) / N)) continue;
    let [lo, hi] = [(most * (i - 1)) / N, (most * i) / N];
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (fails(m)) hi = m; else lo = m; }
    return lo;
  }
  return most;
}

const exact = (v: number) => { const n = nice(v); return n.exact ? n.text : rounded(v); };

export const limitSim: Sim<State> = {
  id: "limit",
  title: "גבול: אפסילון ודלתא",
  about: "בוחרים רצועה של ε סביב הגבול, ומוצאים δ שמשאיר את הגרף בתוכה",
  play: "מקטין את ε, ו-δ מתאים את עצמו",
  initial: { latex: "f(x)=x^2", a: 1, eps: 0.8, delta: 0.5, auto: true, left: -1, right: 2.5 },
  draw(s) {
    const c = compile(s.latex);
    const p = view(s);
    const L = limitAt(c, s.a);
    const name = formula(34, 20, c.latex, INK.line, 19);
    const point = { id: "a", label: "הנקודה a", x: p.X(s.a), y: p.Y(0), color: INK.orange };
    if (L === null) return {
      svg: [axes(p), clipped(curve(c.f, p, INK.line)), text(p.X(s.a), p.Y(0) + 22, "a", { size: 19, bold: true, color: INK.orange }), name].join(""),
      handles: [point], facts: [],
      note: "אין לפונקציה גבול סופי בנקודה הזאת, או שהוא לא הוכרע. לכן אין δ שמתאים לכל ε.",
    };
    const most = Math.max(s.a - s.left, s.right - s.a);
    const best = largestDelta(c.f, s.a, L, s.eps, most);
    const d = s.auto ? best : s.delta;
    const works = d <= best + 1e-9;
    const [x1, x2, y1, y2] = [p.X(s.a - d), p.X(s.a + d), p.Y(L + s.eps), p.Y(L - s.eps)];
    const good = works ? INK.green : INK.red;
    const hole = !(Math.abs(c.f(s.a) - L) < 1e-9);
    return {
      svg: [
        axes(p),
        clipped([
          rect(p.X(p.left), y1, p.X(p.right) - p.X(p.left), y2 - y1, { color: "none", fill: INK.blue, opacity: 0.12 }),
          rect(x1, p.Y(p.top), x2 - x1, p.Y(p.bottom) - p.Y(p.top), { color: "none", fill: good, opacity: 0.14 }),
          line([p.X(p.left), y1], [p.X(p.right), y1], { color: INK.blue, dashed: true }), line([p.X(p.left), y2], [p.X(p.right), y2], { color: INK.blue, dashed: true }),
          line([x1, p.Y(p.top)], [x1, p.Y(p.bottom)], { color: good, dashed: true }), line([x2, p.Y(p.top)], [x2, p.Y(p.bottom)], { color: good, dashed: true }),
          line([p.X(s.a), p.Y(0)], [p.X(s.a), p.Y(L)], { color: INK.orange, dashed: true, width: 1.5 }),
          curve(c.f, p, INK.line),
          curve(c.f, p, good, s.a - d, s.a + d),
        ].join("")),
        hole ? circle([p.X(s.a), p.Y(L)], 5, { color: INK.line, fill: "#ffffff", width: 2.5 }) : dot([p.X(s.a), p.Y(L)], INK.line),
        text(p.X(s.a), p.Y(0) + (p.Y(0) > 330 ? -22 : 22), "a", { size: 19, bold: true, color: INK.orange }),
        text(600, y1 - 11, "L+ε", { size: 16, color: INK.blue, anchor: "end" }), text(600, y2 + 11, "L−ε", { size: 16, color: INK.blue, anchor: "end" }),
        name,
      ].join(""),
      handles: [
        point,
        { id: "eps", label: "גבול הרצועה ε", x: p.X(p.left) + 26, y: y1, color: INK.blue },
        { id: "delta", label: "המרחק δ", x: x2, y: Math.min(350, Math.max(24, p.Y(L))), color: good },
      ],
      facts: [
        { id: "L", label: "הגבול L", value: exact(L) },
        { id: "eps", label: "ε", value: rounded(s.eps) },
        { id: "delta", label: s.auto ? "ה-δ הגדול ביותר" : "δ", value: rounded(d) },
        ...(s.auto ? [] : [{ id: "works", label: "האם δ מתאים?", value: works ? "כן, הגרף נשאר ברצועה" : "לא, הגרף יוצא מהרצועה" }]),
      ],
    };
  },
  controls: (s) => [
    { kind: "check", label: "התאם את δ לבד", value: s.auto, set: (auto) => ({ ...s, auto, delta: Math.min(s.delta, (s.right - s.left) / 4) }) },
    { kind: "button", label: "ε חצי", apply: () => ({ ...s, eps: Math.max(SMALLEST, Number((s.eps / 2).toPrecision(4))) }) },
  ],
  drag(s, handle, px, py) {
    const p = view(s);
    if (handle === "a") { const a = Math.min(s.right, Math.max(s.left, snap(p.toX(px), p))); return { ...s, a }; }
    const L = limitAt(compile(s.latex), s.a);
    if (L === null) return s;
    if (handle === "eps") {
      const y = p.top - ((py - p.Y(p.top)) / (p.Y(p.bottom) - p.Y(p.top))) * (p.top - p.bottom);
      return { ...s, eps: Math.max(SMALLEST, Number((y - L).toFixed(2))) };
    }
    return { ...s, auto: false, delta: Math.max(0.01, Number((p.toX(px) - s.a).toFixed(2))) };
  },
  start: (s) => ({ ...s, auto: true, eps: s.eps <= SMALLEST * 1.5 ? 0.8 : s.eps }),
  step(s, dt) {
    const eps = s.eps * Math.exp(-0.5 * dt);
    return eps <= SMALLEST ? { state: { ...s, eps: SMALLEST }, done: true } : { state: { ...s, eps }, done: false };
  },
};
