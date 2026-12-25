import { analyseRecursion } from "../analysis/series";
import { substitute, toNotebook, variable } from "../investigate/expr";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, exactly, planeOf, rounded, snap, type Fn, type Plane } from "./plane";
import { dot, formula, INK, line, poly, text, type P } from "./svg";
import type { Sim } from "./types";

/** `n` counts the steps that are drawn; it may be a fraction while playing. Both axes show the same range. */
type State = { latex: string; first: number; n: number; left: number; right: number };

export const MOST_STEPS = 40;
const EXAMPLES: Example<State>[] = [
  { title: "√(2 + x), עולה וחסומה", state: { latex: "f(x)=\\sqrt{2+x}", first: 0, left: -0.5, right: 3, n: 0 } },
  { title: "cos x, מתקרבת משני הצדדים", state: { latex: "f(x)=\\cos x", first: 0.1, left: -0.2, right: 1.3, n: 0 } },
  { title: "חישוב √2 בשיטת הבבלים", state: { latex: "f(x)=\\frac{1}{2}\\left(x+\\frac{2}{x}\\right)", first: 0.4, left: 0, right: 3.2, n: 0 } },
  { title: "x² מ-1.1: יש פתרון ל-L = L², ואין גבול", against: true, state: { latex: "f(x)=x^2", first: 1.1, left: -0.2, right: 4, n: 0 } },
  { title: "קופצת בין שני ערכים", against: true, state: { latex: "f(x)=3.2x\\left(1-x\\right)", first: 0.15, left: 0, right: 1, n: 0 } },
];

const view = (s: State): Plane => planeOf(s.left, s.right, s.left, s.right);
const steps = (s: State) => Math.min(MOST_STEPS, Math.max(0, Math.floor(s.n + 1e-9)));

/** x₀, x₁, …, xₙ, as long as f is defined. */
export function orbit(f: Fn, first: number, n: number): number[] {
  const xs = [first];
  while (xs.length <= n && Number.isFinite(xs[xs.length - 1]) && Math.abs(xs[xs.length - 1]) < 1e9) xs.push(f(xs[xs.length - 1]));
  return Number.isFinite(xs[xs.length - 1]) ? xs : xs.slice(0, -1);
}

/** Every L in [a, b] with f(L) = L. */
export function fixedPoints(f: Fn, a: number, b: number): number[] {
  const g = (x: number) => f(x) - x;
  const N = 1000;
  const out: number[] = [];
  const add = (x: number) => { if (Math.abs(g(x)) < 1e-7 * (1 + Math.abs(x)) && !out.some((y) => Math.abs(x - y) < (b - a) * 1e-5)) out.push(Math.abs(x) < 1e-12 ? 0 : x); };
  for (let i = 0; i <= N; i++) {
    const x = Number((a + ((b - a) * i) / N).toPrecision(12));
    if (g(x) === 0) add(x);
    if (i === 0) continue;
    let [lo, hi] = [a + ((b - a) * (i - 1)) / N, x];
    if (!(g(lo) * g(hi) < 0)) continue;
    for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (g(lo) * g(m) <= 0) hi = m; else lo = m; }
    add((lo + hi) / 2);
  }
  return out;
}

const limits = new Map<string, number | null>();
/** Where the numbers go. It suggests a limit and doesn't prove one. */
export function goesTo(s: Pick<State, "latex" | "first">): number | null {
  const key = `${s.latex}|${s.first}`;
  let v = limits.get(key);
  if (v === undefined) {
    if (limits.size > 500) limits.clear();
    const c = compile(s.latex);
    try { v = analyseRecursion(substitute(c.expr, c.v, variable("a")), s.first).limit; } catch { v = null; }
    limits.set(key, v);
  }
  return v;
}

const sub = (n: number) => String(n).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]);

export const cobweb: Sim<State> = {
  id: "cobweb",
  title: "סדרת נסיגה",
  about: "עולים לגרף של f, הולכים לישר y = x וחוזרים. כל סיבוב הוא איבר נוסף בסדרה",
  play: "מוסיף איברים",
  initial: { latex: "f(x)=\\sqrt{2+x}", first: 0, n: 0, left: -0.5, right: 3 },
  draw(s, shown) {
    const c = compile(s.latex);
    const p = view(s);
    const n = steps(s);
    const xs = orbit(c.f, s.first, n);
    const now = xs.length - 1;
    const way: P[] = [[p.X(xs[0]), p.Y(0)]];
    for (let i = 1; i < xs.length; i++) way.push([p.X(xs[i - 1]), p.Y(xs[i])], [p.X(xs[i]), p.Y(xs[i])]);
    // a line that runs far outside is cut by the frame anyway
    const cut = way.map(([x, y]): P => [Math.min(4000, Math.max(-4000, x)), Math.min(4000, Math.max(-4000, y))]);
    const fixed = fixedPoints(c.f, s.left, s.right);
    const limit = goesTo(s);
    const out = xs[now] < s.left || xs[now] > s.right;
    const floor = p.Y(0) > 330 ? p.Y(0) - 16 : p.Y(0) + 30;
    // names that would sit on each other are left out
    const names: number[] = [];
    xs.forEach((x, i) => { if (x >= s.left && x <= s.right && names.every((j) => Math.abs(p.X(xs[j]) - p.X(x)) > 26)) names.push(i); });
    return {
      svg: [
        axes(p),
        clipped([
          line([p.X(s.left), p.Y(s.left)], [p.X(s.right), p.Y(s.right)], { color: INK.soft, width: 2 }),
          curve(c.f, p, INK.line),
          poly(cut, { color: INK.blue, width: 2 }),
          ...xs.map((x) => line([p.X(x), p.Y(0)], [p.X(x), p.Y(x)], { color: INK.blue, dashed: true, width: 1 })),
        ].join("")),
        ...(shown("fixed") ? fixed.map((x) => dot([p.X(x), p.Y(x)], INK.green, 6)) : []),
        ...xs.filter((x) => x >= s.left && x <= s.right).map((x) => dot([p.X(x), p.Y(0)], INK.blue, 3.5)),
        ...names.map((i) => text(p.X(xs[i]), floor, `x${sub(i)}`, { size: 16, bold: true, color: i ? INK.blue : INK.orange })),
        formula(34, 20, `x_{n+1}=${toNotebook(substitute(c.expr, c.v, variable("x_n")))}`, INK.line, 19),
        text(604, 352, "y = x", { size: 15, color: INK.soft, anchor: "end" }),
      ].join(""),
      handles: [{ id: "first", label: "האיבר הראשון", x: p.X(s.first), y: p.Y(0), color: INK.orange }],
      facts: [
        { id: "now", label: `x${sub(now)}`, value: Math.abs(xs[now]) > 1e6 ? "גדול ממיליון" : rounded(xs[now], 6) },
        { id: "fixed", label: "הפתרונות של f(L) = L", value: fixed.length ? fixed.map((x) => exactly(x)).join(" , ") : "אין בקטע שבציור" },
        ...(fixed.length ? [{ id: "slopes", label: "השיפוע של f שם", value: fixed.map((x) => rounded(c.df(x))).map((v) => (/\d/.test(v) ? v : "לא קיים")).join(" , ") }] : []),
        { id: "limit", label: "לפי המספרים", value: limit === null ? "אין גבול סופי" : `מתקרבת ל-\u2066${exactly(limit)}\u2069` },
      ],
      ...(now < n ? { note: "האיבר הבא לא מוגדר או גדול מדי, ולכן הסדרה נעצרת כאן." } : out ? { hint: "הסדרה יצאה מהציור. אפשר לגרור את האיבר הראשון או להתחיל מחדש." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex"], "כלל שלי"),
    { kind: "button", label: "עוד איבר", apply: () => ({ ...s, n: Math.min(MOST_STEPS, steps(s) + 1) }) },
    { kind: "button", label: "מהתחלה", apply: () => ({ ...s, n: 0 }) },
  ],
  drag(s, handle, px) {
    const p = view(s);
    return handle === "first" ? { ...s, first: Math.min(s.right, Math.max(s.left, snap(p.toX(px), p))) } : s;
  },
  start: (s) => (ended(s, steps(s)) ? { ...s, n: 0 } : s),
  step(s, dt) {
    // the first steps are the ones to follow by eye
    const n = s.n + (1.2 + s.n * 0.12) * dt;
    return ended(s, Math.floor(n)) ? { state: { ...s, n: Math.min(MOST_STEPS, Math.floor(n)) }, done: true } : { state: { ...s, n }, done: false };
  },
};
/** Nothing more to see: enough steps, or the sequence has left the picture. */
function ended(s: State, n: number): boolean {
  if (n >= MOST_STEPS) return true;
  const xs = orbit(compile(s.latex).f, s.first, n);
  const now = xs[xs.length - 1];
  return xs.length <= n || now < s.left - (s.right - s.left) || now > s.right + (s.right - s.left);
}
