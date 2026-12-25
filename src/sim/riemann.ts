import { heights, SUM_NAMES, unbounded, type SumKind } from "../analysis/riemann";
import { quad } from "../analysis/quadrature";
import { nice } from "../draw/nice";
import { axes, clipped, compile, curve, plane, rounded, snap, type Fn, type Plane } from "./plane";
import { formula, INK, line, poly, rect, text } from "./svg";
import type { Sim } from "./types";

/** `n` may be a fraction while playing; the picture uses the whole part. */
type State = { latex: string; a: number; b: number; n: number; kind: string; left: number; right: number };

export const MAX_PARTS = 100;
const kindOf = (s: State): SumKind => (s.kind in SUM_NAMES ? (s.kind as SumKind) : "left");
const parts = (s: State) => Math.min(MAX_PARTS, Math.max(1, Math.floor(s.n + 1e-9)));

/** A single missing point, such as sin(x)/x at 0, doesn't change the integral. */
const filled = (f: Fn, end: number): Fn => (x) => {
  const y = f(x);
  return Number.isFinite(y) ? y : f(x + 1e-7 * (x < end ? 1 : -1));
};
const integrals = new Map<string, number | null>();
/** null: the function has no integral on [a, b]. Kept, because only the rectangles change while playing. */
function integral(s: State, f: Fn): number | null {
  const key = `${s.latex}|${s.a}|${s.b}`;
  let v = integrals.get(key);
  if (v === undefined) {
    if (integrals.size > 500) integrals.clear();
    const { expr, v: name } = compile(s.latex);
    const defined = Array.from({ length: 101 }, (_, i) => f(s.a + ((s.b - s.a) * i) / 100)).every(Number.isFinite);
    integrals.set(key, (v = defined && !unbounded(expr, name, s.a, s.b) ? quad(f, s.a, s.b) : null));
  }
  return v;
}

export function sums(s: State): { sum: number; integral: number; heights: number[]; ok: boolean } {
  const f = filled(compile(s.latex).f, s.b);
  const n = parts(s);
  const hs = heights(f, s.a, s.b, n, kindOf(s));
  const area = integral(s, f);
  return { sum: hs.reduce((t, h) => t + h, 0) * ((s.b - s.a) / n), integral: area ?? NaN, heights: hs, ok: area !== null && hs.every(Number.isFinite) };
}

const view = (s: State): Plane => plane(compile(s.latex).f, s.left, s.right);
const exactly = (v: number) => {
  const r = nice(v);
  return r.exact ? r.text : rounded(v);
};

export const riemannSim: Sim<State> = {
  id: "riemann",
  title: "סכומי רימן והאינטגרל",
  about: "המלבנים נעשים צרים, והסכום שלהם מתקרב לשטח",
  play: "מגדיל את מספר המלבנים",
  initial: { latex: "f(x)=x^2", a: 0, b: 2, n: 4, kind: "left", left: -0.5, right: 2.5 },
  draw(s, shown) {
    const c = compile(s.latex);
    const p = view(s);
    const n = parts(s);
    const w = (s.b - s.a) / n;
    const r = sums(s);
    const ends = ([["a", s.a], ["b", s.b]] as const).map(([name, x]) => text(p.X(x), p.Y(0) + (p.Y(0) > 330 ? -22 : 24), name, { size: 19, bold: true, color: INK.orange }));
    const area = r.ok && shown("integral") ? [poly([[p.X(s.a), p.Y(0)], ...Array.from({ length: 121 }, (_, i) => { const x = s.a + ((s.b - s.a) * i) / 120; return [p.X(x), p.Y(filled(c.f, s.b)(x))] as const; }), [p.X(s.b), p.Y(0)]], { color: "none", fill: INK.green, opacity: 0.28 }, true)] : [];
    return {
      svg: [
        axes(p),
        clipped([
          ...area,
          ...(r.ok ? r.heights.map((h, i) => rect(p.X(s.a + i * w), Math.min(p.Y(0), p.Y(h)), p.X(s.a + w) - p.X(s.a), Math.abs(p.Y(h) - p.Y(0)), { color: h >= 0 ? INK.blue : INK.red, fill: h >= 0 ? INK.blue : INK.red, opacity: 0.22, width: n > 50 ? 0.7 : 1.4 })) : []),
          curve(c.f, p, INK.line),
          ...[s.a, s.b].map((x) => line([p.X(x), p.Y(0)], [p.X(x), p.Y(filled(c.f, s.b)(x)) || p.Y(0)], { color: INK.orange, dashed: true, width: 1.5 })),
        ].join("")),
        ...ends,
        formula(34, 20, c.latex, INK.line, 19),
      ].join(""),
      handles: [
        { id: "a", label: "הקצה a", x: p.X(s.a), y: p.Y(0), color: INK.orange },
        { id: "b", label: "הקצה b", x: p.X(s.b), y: p.Y(0), color: INK.orange },
      ],
      facts: r.ok
        ? [
            { id: "sum", label: "סכום המלבנים", value: rounded(r.sum, 4) },
            { id: "integral", label: "האינטגרל", value: Number.isFinite(r.integral) ? exactly(r.integral) : "לא חושב" },
            { id: "gap", label: "ההפרש", value: rounded(Math.abs(r.sum - r.integral), 4) },
          ]
        : [],
      ...(r.ok ? {} : { note: "אין לפונקציה אינטגרל רגיל בקטע הזה. אפשר לגרור את a ו-b לקטע אחר." }),
    };
  },
  controls: (s) => [
    { kind: "slider", label: "מספר המלבנים n", value: parts(s), text: String(parts(s)), min: 1, max: MAX_PARTS, step: 1, set: (n) => ({ ...s, n }) },
    { kind: "choice", label: "גובה המלבן", value: kindOf(s), options: Object.entries(SUM_NAMES), set: (kind) => ({ ...s, kind }) },
  ],
  drag(s, handle, px) {
    const p = view(s);
    const x = Math.min(s.right, Math.max(s.left, snap(p.toX(px), p)));
    const least = p.step / 5;
    if (handle === "a") return { ...s, a: Math.min(x, s.b - least) };
    return handle === "b" ? { ...s, b: Math.max(x, s.a + least) } : s;
  },
  start: (s) => (parts(s) >= MAX_PARTS ? { ...s, n: 2 } : s),
  step(s, dt) {
    const n = s.n + s.n * 0.55 * dt;
    return n >= MAX_PARTS ? { state: { ...s, n: MAX_PARTS }, done: true } : { state: { ...s, n }, done: false };
  },
};
