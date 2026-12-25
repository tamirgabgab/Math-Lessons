import { axes, clipped, compile, curve, plane, rounded, slopeAt, snap, throughPoint, type Compiled, type Plane } from "./plane";
import { dot, formula, INK, line, text } from "./svg";
import type { Sim } from "./types";

type State = { latex: string; a: number; b: number; t: number; left: number; right: number };

const view = (s: State): Plane => plane(compile(s.latex).f, s.left, s.right);

/** Does g jump between two of the points? Follows the biggest step down: it disappears when g is continuous there. */
export function breaks(g: (x: number) => number, xs: readonly number[]): boolean {
  let [at, most] = [0, -1];
  for (let i = 1; i < xs.length; i++) { const d = Math.abs(g(xs[i]) - g(xs[i - 1])); if (!(d <= most)) [at, most] = [i, d]; }
  let [lo, hi] = [xs[at - 1], xs[at]];
  for (let k = 0; k < 45; k++) {
    const m = (lo + hi) / 2;
    if (!Number.isFinite(g(m))) return true;
    if (Math.abs(g(m) - g(lo)) > Math.abs(g(hi) - g(m))) hi = m; else lo = m;
  }
  return !(Math.abs(g(hi) - g(lo)) < 1e-4 * (1 + Math.abs(g(lo))));
}

/** Every c in (a, b) where the tangent is parallel to the chord. null when f isn't fit for the theorem. */
export function meanPoints(c: Compiled, a: number, b: number): { slope: number; points: number[]; everywhere: boolean } | null {
  const slope = (c.f(b) - c.f(a)) / (b - a);
  if (!Number.isFinite(slope)) return null;
  const N = 400;
  const xs = Array.from({ length: N - 1 }, (_, i) => a + ((b - a) * (i + 1)) / N);
  if (breaks(c.f, xs) || breaks(c.df, xs)) return null;
  // a jump, a hole or a corner inside the interval
  const gap = (x: number) => { const e = (b - a) * 1e-7; return Math.abs(c.f(x + e) - c.f(x - e)); };
  if (xs.some((x) => !Number.isFinite(c.f(x)) || slopeAt(c, x) === null || gap(x) > 1e-3 * (1 + Math.abs(c.f(x))))) return null;
  // the ends only have to be continuous
  for (const [end, side] of [[a, 1], [b, -1]] as const) if (Math.abs(c.f(end + side * (b - a) * 1e-9) - c.f(end)) > 1e-3 * (1 + Math.abs(c.f(end)))) return null;
  const g = (x: number) => c.df(x) - slope;
  const points: number[] = [];
  const small = 1e-9 * (1 + Math.abs(slope));
  if (xs.every((x) => Math.abs(g(x)) < small * 10)) return { slope, points: [], everywhere: true };
  for (let i = 0; i < xs.length; i++) {
    if (Math.abs(g(xs[i])) < small) { points.push(xs[i]); continue; }
    if (i === 0 || Math.abs(g(xs[i - 1])) < small || g(xs[i - 1]) * g(xs[i]) > 0) continue;
    let [lo, hi] = [xs[i - 1], xs[i]];
    for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (g(lo) * g(m) <= 0) hi = m; else lo = m; }
    // f' of a function that isn't differentiable there can change its sign without passing through 0
    if (Math.abs(g((lo + hi) / 2)) < 1e-6 * (1 + Math.abs(slope))) points.push((lo + hi) / 2);
  }
  return { slope, points, everywhere: false };
}

export const meanValue: Sim<State> = {
  id: "mean-value",
  title: "משפט לגרנז'",
  about: "יש נקודה בקטע שבה המשיק מקביל למיתר",
  play: "מזיז את נקודת ההשקה מ-a אל b",
  initial: { latex: "f(x)=x^3-3x", a: -1.5, b: 2, t: -1, left: -2.5, right: 2.5 },
  draw(s, shown) {
    const c = compile(s.latex);
    const p = view(s);
    const m = meanPoints(c, s.a, s.b);
    const t = Math.min(s.b, Math.max(s.a, s.t));
    const slope = slopeAt(c, t);
    const under = p.Y(0) > 330 ? -22 : 24;
    const parallel = m && slope !== null && Math.abs(slope - m.slope) < 0.02 * (1 + Math.abs(m.slope));
    const ends = [[s.a, "a"], [s.b, "b"]] as const;
    return {
      svg: [
        axes(p),
        clipped([
          curve(c.f, p, INK.line),
          m ? line([p.X(s.a), p.Y(c.f(s.a))], [p.X(s.b), p.Y(c.f(s.b))], { color: INK.blue, width: 3 }) : "",
          slope !== null ? throughPoint([t, c.f(t)], slope, p, parallel ? INK.green : INK.red) : "",
          ...(m && shown("c") ? m.points.map((x) => line([p.X(x), p.Y(0)], [p.X(x), p.Y(c.f(x))], { color: INK.green, dashed: true })) : []),
        ].join("")),
        ...ends.flatMap(([x, name]) => [Number.isFinite(c.f(x)) ? dot([p.X(x), p.Y(c.f(x))], INK.blue) : "", text(p.X(x), p.Y(0) + under, name, { size: 19, bold: true, color: INK.blue })]),
        ...(m && shown("c") ? m.points.map((x, i) => text(p.X(x), p.Y(0) + under, m.points.length > 1 ? `c${"₁₂₃₄₅₆₇₈₉"[i] ?? ""}` : "c", { size: 19, bold: true, color: INK.green })) : []),
        formula(34, 20, c.latex, INK.line, 19),
      ].join(""),
      handles: [
        { id: "a", label: "הקצה a", x: p.X(s.a), y: p.Y(0), color: INK.blue },
        { id: "b", label: "הקצה b", x: p.X(s.b), y: p.Y(0), color: INK.blue },
        { id: "t", label: "נקודת ההשקה", x: p.X(t), y: Number.isFinite(c.f(t)) ? Math.min(370, Math.max(10, p.Y(c.f(t)))) : p.Y(0), color: parallel ? INK.green : INK.red },
      ],
      facts: m
        ? [
            { id: "chord", label: "שיפוע המיתר", value: rounded(m.slope) },
            { id: "slope", label: "שיפוע המשיק", value: slope === null ? "לא קיים" : rounded(slope) },
            { id: "c", label: "הנקודות c", value: m.everywhere ? "כל נקודה בקטע" : m.points.length ? m.points.map((x) => rounded(x)).join(" , ") : "לא נמצאו בחיפוש מספרי" },
          ]
        : [],
      ...(m ? {} : { note: "תנאי המשפט לא מתקיימים: הפונקציה לא רציפה בקטע [a, b] או לא גזירה בתוכו. כאן אין הבטחה שיש c." }),
    };
  },
  controls: (s) => [
    { kind: "button", label: "לנקודה c הבאה", apply: () => {
      const points = meanPoints(compile(s.latex), s.a, s.b)?.points ?? [];
      return points.length ? { ...s, t: points.find((x) => x > s.t + 1e-6) ?? points[0] } : s;
    } },
  ],
  drag(s, handle, px) {
    const p = view(s);
    const x = Math.min(s.right, Math.max(s.left, snap(p.toX(px), p)));
    const least = p.step / 5;
    if (handle === "a") return { ...s, a: Math.min(x, s.b - least), t: Math.max(s.t, Math.min(x, s.b - least)) };
    if (handle === "b") return { ...s, b: Math.max(x, s.a + least), t: Math.min(s.t, Math.max(x, s.a + least)) };
    return handle === "t" ? { ...s, t: Math.min(s.b, Math.max(s.a, x)) } : s;
  },
  start: (s) => (s.t >= s.b - (s.b - s.a) / 200 ? { ...s, t: s.a } : s),
  step(s, dt) {
    const t = s.t + ((s.b - s.a) / 7) * dt;
    return t >= s.b ? { state: { ...s, t: s.b }, done: true } : { state: { ...s, t }, done: false };
  },
};
