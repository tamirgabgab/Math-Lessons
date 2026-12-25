import { limitOf } from "../analysis/asymptotic";
import { suspects } from "../analysis/points";
import { continuous } from "./ivt";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, plane, rounded, snap, toY, type Fn, type Plane } from "./plane";
import { dot, formula, INK, rect, text } from "./svg";
import type { Sim } from "./types";

/** `ray`: the domain goes on to infinity instead of ending with the picture. */
type State = { latex: string; eps: number; delta: number; x: number; ray: boolean; left: number; right: number };

const EXAMPLES: Example<State>[] = [
  { title: "√x בקטע [0, 4]", state: { latex: "f(x)=\\sqrt{x}", left: 0, right: 4, ray: false, eps: 0.5, delta: 0.25, x: 3 } },
  { title: "x² בקטע [0, 3]", state: { latex: "f(x)=x^2", left: 0, right: 3, ray: false, eps: 1, delta: 0.16, x: 1 } },
  { title: "1/x בקטע (0, 3]", against: true, state: { latex: "f(x)=\\frac{1}{x}", left: 0, right: 3, ray: false, eps: 0.5, delta: 0.4, x: 2.4 } },
  { title: "x² בקרן [0, ∞)", against: true, state: { latex: "f(x)=x^2", left: 0, right: 5, ray: true, eps: 2, delta: 0.6, x: 0.8 } },
  { title: "sin(1/x) בקטע (0, 1]", against: true, state: { latex: "f(x)=\\sin\\left(\\frac{1}{x}\\right)", left: 0, right: 1, ray: false, eps: 0.5, delta: 0.1, x: 0.8 } },
];

const view = (s: State): Plane => plane(compile(s.latex).f, s.left, s.right);

/** The largest δ that works at x: |f(u) − f(x)| < ε for every u of the domain with |u − x| < δ. Checked at close points, then narrowed down. */
export function deltaAt(f: Fn, x: number, eps: number, from: number, to: number): number {
  const most = Math.max(x - from, (Number.isFinite(to) ? to : x + 50) - x);
  const inside = (u: number) => u > from && u < to;
  const fails = (d: number) => [x - d, x + d].some((u) => inside(u) && !(Math.abs(f(u) - f(x)) < eps));
  // small distances are checked closely too: near 0, 1/x needs a tiny δ
  let before = 0;
  for (let i = 1; i <= 900; i++) {
    const d = i <= 300 ? most * 10 ** (-6 + (i / 300) * 4) : (most * (0.01 + ((i - 300) / 600) * 0.99));
    if (!fails(d)) { before = d; continue; }
    let [lo, hi] = [before, d];
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (fails(m)) hi = m; else lo = m; }
    return lo;
  }
  return most;
}

const known = new Map<string, boolean | null>();
/**
 * On an interval: exactly when f is continuous inside it and has finite limits at its ends (Cantor).
 * On a ray also a bounded derivative far away is enough, and one that goes to infinity rules it out. null: not decided.
 */
export function isUniform(s: Pick<State, "latex" | "left" | "right" | "ray">): boolean | null {
  const key = `${s.latex}|${s.left}|${s.right}|${s.ray}`;
  let out = known.get(key);
  if (out === undefined) {
    if (known.size > 200) known.clear();
    known.set(key, (out = decide(s)));
  }
  return out;
}
function decide({ latex, left, right, ray }: Pick<State, "latex" | "left" | "right" | "ray">): boolean | null {
  const c = compile(latex);
  const end = (at: number, side: 1 | -1) => { const L = limitOf(c.expr, c.v, { at, side }); return L === null ? null : L !== "none" && Number.isFinite(L); };
  const ends = [end(left, 1), ray ? true : end(right, -1)];
  if (ends.includes(false)) return false;
  // the ends themselves are covered by the limits; next to them f may be steep but not jump
  const w = (right - left) * 1e-6;
  if (!continuous(latex, c.f, left + w, right - w)) return null;
  if (ends.includes(null)) return null;
  if (!ray) return true;
  // a jump further along the ray, outside the picture
  if (suspects(c.expr, c.v, right, 1000).length) return null;
  const L = limitOf(c.expr, c.v, { at: Infinity });
  if (typeof L === "number" && Number.isFinite(L)) return true;
  const slope = limitOf(c.dexpr, c.v, { at: Infinity });
  return typeof slope === "number" ? Number.isFinite(slope) : null;
}

const own = (s: State) => {
  const { f } = compile(s.latex);
  const gap = (s.right - s.left) / 60;
  const lo = Number.isFinite(f(s.left)) ? s.left : s.left + gap;
  const hi = Number.isFinite(f(s.right)) ? s.right : s.right - gap;
  return Math.min(hi, Math.max(lo, s.x));
};

export const uniform: Sim<State> = {
  id: "uniform",
  title: "רציפות במידה שווה",
  about: "חלון ברוחב 2δ ובגובה 2ε נוסע על הגרף. אם אותו δ מתאים בכל נקודה, הרציפות היא במידה שווה",
  play: "מסיע את החלון לאורך הגרף",
  initial: { latex: "f(x)=\\sqrt{x}", eps: 0.5, delta: 0.25, x: 3, ray: false, left: 0, right: 4 },
  draw(s) {
    const c = compile(s.latex);
    const p = view(s);
    const x = own(s);
    const y = c.f(x);
    const name = formula(p.X(0) > 60 && p.X(0) < 300 ? 34 : 330, 20, c.latex, INK.line, 19);
    if (!Number.isFinite(y)) return { svg: [axes(p), clipped(curve(c.f, p, INK.line)), name].join(""), handles: [], facts: [], note: "הפונקציה לא מוגדרת בנקודה הזאת." };
    const to = s.ray ? Infinity : s.right;
    const best = deltaAt(c.f, x, s.eps, s.left, to);
    const works = s.delta <= best + 1e-9;
    const good = works ? INK.green : INK.red;
    const [x1, x2] = [Math.max(s.left, x - s.delta), x + s.delta];
    const [X1, X2, Y1, Y2] = [p.X(x1), p.X(x2), p.Y(y + s.eps), p.Y(y - s.eps)];
    const all = isUniform(s);
    const out = (from: number, till: number) => {
      // the part of the graph above or below the window
      const g: Fn = (u) => (Math.abs(c.f(u) - y) >= s.eps ? c.f(u) : NaN);
      return curve(g, p, INK.red, from, till);
    };
    return {
      svg: [
        axes(p),
        clipped([
          rect(X1, p.box.y, X2 - X1, p.box.h, { color: "none", fill: good, opacity: 0.1 }),
          rect(X1, Y1, X2 - X1, Y2 - Y1, { color: good, fill: good, opacity: 0.2, width: 2.5 }),
          curve(c.f, p, INK.line),
          curve(c.f, p, INK.green, x1, Math.min(x2, s.right)),
          out(x1, Math.min(x2, s.right)),
        ].join("")),
        dot([p.X(x), Math.min(360, Math.max(14, p.Y(y)))], INK.line),
        text(Math.min(600, (Math.max(p.X(x), X1) + Math.min(X2, 616)) / 2), Math.min(352, Y2 + 14), "δ", { size: 17, bold: true, color: good }),
        text(Math.max(34, X1 - 12), Math.max(24, (Y1 + p.Y(y)) / 2), "ε", { size: 17, bold: true, color: INK.blue }),
        name,
      ].join(""),
      handles: [
        { id: "eps", label: "חצי הגובה ε", x: p.X(x), y: Math.max(12, Math.min(360, Y1)), color: INK.blue },
        { id: "delta", label: "חצי הרוחב δ", x: Math.min(624, X2), y: Math.min(360, Math.max(14, p.Y(y))), color: good },
        { id: "x", label: "מרכז החלון", x: p.X(x), y: p.Y(0), color: INK.orange },
      ],
      facts: [
        { id: "works", label: "האם δ מתאים כאן?", value: works ? "כן" : "לא, הגרף יוצא מהחלון" },
        { id: "best", label: "ה-δ הגדול ביותר כאן", value: rounded(best) },
        { id: "uniform", label: "רציפה במ״ש?", value: all === null ? "לא הוכרע" : all ? "כן, לכל ε יש δ אחד לכל הנקודות" : s.ray ? "לא, רחוק מספיק כל δ נכשל" : "לא, קרוב לקצה כל δ נכשל" },
      ],
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex", "ray"]),
    { kind: "choice", label: "התחום", value: s.ray ? "ray" : "shown", options: [["shown", "הקטע שבציור"], ["ray", "ימינה עד אינסוף"]], set: (v) => ({ ...s, ray: v === "ray" }) },
    { kind: "button", label: "δ שמתאים כאן", apply: () => {
      const x = own(s);
      const best = deltaAt(compile(s.latex).f, x, s.eps, s.left, s.ray ? Infinity : s.right);
      return best > 0 ? { ...s, delta: Math.min(s.right - s.left, best) } : s;
    } },
  ],
  drag(s, handle, px, py) {
    const p = view(s);
    if (handle === "x") return { ...s, x: Math.min(s.right, Math.max(s.left, snap(p.toX(px), p))) };
    const x = own(s);
    if (handle === "delta") return { ...s, delta: Math.min(s.right - s.left, Math.max((s.right - s.left) / 200, Number((p.toX(px) - x).toFixed(2)))) };
    return { ...s, eps: Math.max((p.top - p.bottom) / 200, Number((toY(p, py) - compile(s.latex).f(x)).toFixed(2))) };
  },
  // towards the place where it gets hard: the left end, or infinity
  start: (s) => { const gone = s.ray ? own(s) >= s.right - 1e-6 : own({ ...s, x: s.left }) >= own(s) - 1e-6; return gone ? { ...s, x: s.ray ? s.left : s.right } : s; },
  step(s, dt) {
    const x = own(s) + ((s.ray ? 1 : -1) * (s.right - s.left) * dt) / 8;
    const next = own({ ...s, x });
    return { state: { ...s, x: next }, done: Math.abs(next - x) > 1e-12 };
  },
};
