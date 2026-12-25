import { evaluate } from "../investigate/expr";
import { SITUATIONS, situation } from "../optimum/situations";
import { axes, clipped, curve, plane, throughPoint, type Box } from "./plane";
import { formula, INK, line, text } from "./svg";
import type { Sim } from "./types";

type State = {
  kind: string; p1: number; p2: number; x: number;
  /** The part of the graph that was already drawn. */
  from: number; to: number;
  all: boolean; tangent: boolean;
};
const GRAPH: Box = { x: 340, y: 40, w: 284, h: 316 };
const value = (v: number) => {
  const r = Number(v.toFixed(3));
  return `${Math.abs(r - v) < 1e-9 ? "" : "≈ "}${Object.is(r, -0) ? 0 : r}`;
};
/** What is on the picture now. Values out of range (from an old file) are brought back into it. */
function read(s: State) {
  const own = situation(s.kind);
  const params = own.params.map((p, i) => Math.min(p.max, Math.max(p.min, i ? s.p2 : s.p1)));
  const wrong = own.wrong?.(params) ?? null;
  if (wrong) return { own, params, wrong };
  const b = own.build(params);
  const f = (x: number) => evaluate(b.f, { x });
  const [lo, hi] = b.view;
  const edge = (hi - lo) * 0.015;
  const keep = (x: number) => Math.min(hi - edge, Math.max(lo + edge, x));
  return { own, params, wrong: null, b, f, lo, hi, keep, x: keep(s.x) };
}
/** Another situation, or other numbers: the graph starts again. */
const fresh = (kind: string, params: readonly number[]): State => {
  const own = situation(kind);
  const [p1, p2] = [params[0] ?? 0, params[1] ?? 0];
  const s: State = { kind: own.id, p1, p2, x: 0, from: 0, to: 0, all: false, tangent: false };
  const now = read(s);
  if (now.wrong !== null) return s;
  const x = Number((now.lo + (now.hi - now.lo) * 0.2).toPrecision(3));
  return { ...s, x, from: x, to: x };
};
const move = (s: State, to: number): State => {
  const now = read(s);
  if (now.wrong !== null) return s;
  // stops at round values
  const step = 10 ** Math.floor(Math.log10((now.hi - now.lo) / 40));
  const x = now.keep(Number((Math.round(to / step) * step).toPrecision(8)));
  return { ...s, x, from: Math.min(s.from, x), to: Math.max(s.to, x) };
};

export const optimumSim: Sim<State> = {
  id: "optimum",
  title: "בעיות קיצון",
  about: "גוררים נקודה בציור, ולידו נבנה הגרף של השטח, הנפח או המרחק",
  play: "מעביר את הנקודה על כל התחום ובונה את הגרף",
  initial: fresh("parabola", [12]),
  draw(s) {
    const now = read(s);
    if (now.wrong !== null) return { svg: "", handles: [], facts: [], note: now.wrong };
    const { own, b, f, lo, hi, x } = now;
    const { svg, handle } = b.picture(x);
    const pad = (hi - lo) * 0.06;
    const flat = plane(f, lo, hi, GRAPH);
    const p = { ...flat, left: lo - pad, right: hi + pad, X: (t: number) => GRAPH.x + ((t - lo + pad) / (hi - lo + 2 * pad)) * GRAPH.w };
    const y = f(x);
    const [from, to] = s.all ? [lo, hi] : [Math.max(lo, s.from), Math.min(hi, s.to)];
    const spot = { x: p.X(x), y: Math.min(GRAPH.y + GRAPH.h, Math.max(GRAPH.y, p.Y(y))) };
    const e = 1e-5 * (hi - lo);
    const slope = (f(x + e) - f(x - e)) / (2 * e);
    const best = extremum(f, lo, hi, own.goal);
    return {
      svg: [
        svg,
        line([316, 24], [316, 366], { color: INK.grid, width: 1.5 }),
        clipped(axes(p) + line([spot.x, p.Y(0)], [spot.x, spot.y], { color: INK.soft, dashed: true, width: 1.5 }) + (to > from ? curve(f, p, INK.green, from, to) : "") + (s.tangent && Number.isFinite(slope) ? throughPoint([x, y], slope, p, INK.orange) : ""), { x: GRAPH.x - 30, y: GRAPH.y - 4, w: GRAPH.w + 34, h: GRAPH.h + 24 }),
        text(18 + 150, 18, own.title, { size: 17, bold: true }),
        formula(GRAPH.x, 18, `${b.name}(x)`, INK.green, 18),
        text(GRAPH.x + GRAPH.w - 4, p.Y(0) - 11, "x", { size: 15, color: INK.soft }),
      ].join(""),
      handles: [
        { id: "x", label: "הנקודה בציור", x: Math.min(640, Math.max(0, handle[0])), y: Math.min(380, Math.max(0, handle[1])), color: INK.red },
        { id: "graph", label: "הנקודה על הגרף", x: spot.x, y: spot.y, color: INK.green },
      ],
      facts: [
        { id: "size", label: b.x, value: value(x) },
        ...b.sizes(x).map((d, i) => ({ id: `size${i}`, label: d.label, value: value(d.value) })),
        { id: "value", label: own.what, value: value(y) },
        ...(s.tangent ? [{ id: "slope", label: "שיפוע המשיק", value: value(Math.abs(slope) < 1e-6 ? 0 : slope) }] : []),
        ...(best === null ? [] : [{ id: "best", label: `${own.what} ${own.goal === "max" ? "הגדול" : "הקטן"} ביותר`, value: `${value(f(best))}, כאשר x ${value(best).startsWith("≈") ? "" : "= "}${value(best)}` }]),
      ],
    };
  },
  controls(s) {
    const own = situation(s.kind);
    return [
      { kind: "choice", label: "דוגמה", value: own.id, options: SITUATIONS.map((o) => [o.id, o.title] as const), set: (id) => fresh(id, situation(id).params.map((p) => p.initial)) },
      ...own.params.map((p, i) => ({
        kind: "slider" as const, label: p.label, value: i ? s.p2 : s.p1, text: String(i ? s.p2 : s.p1), min: p.min, max: p.max, step: p.step,
        set: (v: number) => ({ ...fresh(own.id, i ? [s.p1, v] : [v, s.p2]), tangent: s.tangent, all: s.all }),
      })),
      { kind: "check", label: "הצג את כל הגרף", value: s.all, set: (all) => ({ ...s, all }) },
      { kind: "check", label: "הצג משיק", value: s.tangent, set: (tangent) => ({ ...s, tangent }) },
    ];
  },
  drag(s, id, px, py) {
    const now = read(s);
    if (now.wrong !== null) return s;
    const pad = (now.hi - now.lo) * 0.06;
    return move(s, id === "graph" ? now.lo - pad + ((px - GRAPH.x) / GRAPH.w) * (now.hi - now.lo + 2 * pad) : now.b.read(px, py));
  },
  start(s) {
    const now = read(s);
    return now.wrong !== null ? s : { ...s, x: now.keep(now.lo), from: now.keep(now.lo), to: now.keep(now.lo), all: false };
  },
  step(s, dt) {
    const now = read(s);
    if (now.wrong !== null) return { state: s, done: true };
    const x = now.keep(s.x + ((now.hi - now.lo) / 7) * dt);
    const done = x >= now.keep(now.hi) - 1e-12;
    return { state: { ...s, x, from: Math.min(s.from, x), to: Math.max(s.to, x) }, done };
  },
};

/** Where f is largest or smallest inside the interval. */
export function extremum(f: (x: number) => number, lo: number, hi: number, goal: "max" | "min"): number | null {
  const sign = goal === "max" ? 1 : -1;
  const N = 400;
  let best = -1;
  for (let i = 1; i < N; i++) {
    const y = sign * f(lo + ((hi - lo) * i) / N);
    if (Number.isFinite(y) && (best < 0 || y > sign * f(lo + ((hi - lo) * best) / N))) best = i;
  }
  if (best <= 1 || best >= N - 1) return null;
  let [a, b] = [lo + ((hi - lo) * (best - 1)) / N, lo + ((hi - lo) * (best + 1)) / N];
  for (let i = 0; i < 200; i++) {
    const [m1, m2] = [a + (b - a) * 0.382, a + (b - a) * 0.618];
    if (sign * f(m1) < sign * f(m2)) a = m1; else b = m2;
  }
  // a flat top stops the search about 1e-8 away
  const x = (a + b) / 2;
  const round = Number(x.toFixed(6));
  return Math.abs(round - x) < 2e-7 * (1 + Math.abs(x)) ? round : x;
}
