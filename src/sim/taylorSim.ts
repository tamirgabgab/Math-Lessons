import { taylor } from "../analysis/jet";
import { polynomial } from "../analysis/taylor";
import { axes, clipped, compile, curve, plane, rounded, snap, type Plane } from "./plane";
import { dot, formula, INK, line, text } from "./svg";
import type { Sim } from "./types";

type State = { latex: string; at: number; n: number; x: number; left: number; right: number };

export const MOST_TERMS = 15;
const order = (s: State) => Math.min(MOST_TERMS, Math.max(0, Math.floor(s.n + 1e-9)));
const view = (s: State): Plane => plane(compile(s.latex).f, s.left, s.right);

let kept: { key: string; coefs: number[] } | null = null;
/** Coefficients around the centre; they are the same for every order, so they are found once. */
function coefficients(s: State): number[] {
  const key = `${s.latex}|${s.at}`;
  if (kept?.key !== key) {
    const c = compile(s.latex);
    kept = { key, coefs: taylor(c.expr, c.v, s.at, MOST_TERMS) };
  }
  return kept.coefs;
}
export function approximation(s: State): (x: number) => number {
  const coefs = coefficients(s).slice(0, order(s) + 1);
  return (x) => coefs.reduceRight((sum, c) => sum * (x - s.at) + c, 0);
}

export const taylorSim: Sim<State> = {
  id: "taylor",
  title: "פולינום טיילור",
  about: "כל איבר נוסף מצמיד את הפולינום לפונקציה בקטע רחב יותר",
  play: "מעלה את הסדר n",
  initial: { latex: "f(x)=\\sin x", at: 0, n: 1, x: 2, left: -7, right: 7 },
  draw(s, shown) {
    const c = compile(s.latex);
    const p = view(s);
    const n = order(s);
    const coefs = coefficients(s).slice(0, n + 1);
    const ok = coefs.every(Number.isFinite);
    const base = [axes(p), clipped(curve(c.f, p, INK.line)), formula(34, 20, c.latex, INK.line, 19)];
    const centre = { id: "at", label: "המרכז a", x: p.X(s.at), y: p.Y(0), color: INK.orange };
    if (!ok) return { svg: base.join(""), handles: [centre], facts: [], note: "אין לפונקציה פיתוח טיילור סביב הנקודה הזאת. אפשר לגרור את המרכז למקום אחר." };
    const P = approximation(s);
    const [fx, px] = [c.f(s.x), P(s.x)];
    const X = p.X(s.x);
    const safe = (y: number) => Math.min(372, Math.max(8, p.Y(y)));
    return {
      svg: [
        base[0], clipped([curve(c.f, p, INK.line), curve(P, p, INK.red), Number.isFinite(fx) ? line([X, p.Y(fx)], [X, safe(px)], { color: INK.purple, width: 3 }) : ""].join("")),
        dot([p.X(s.at), p.Y(c.f(s.at))], INK.orange),
        text(p.X(s.at), p.Y(0) + (p.Y(0) > 330 ? -22 : 22), "a", { size: 19, bold: true, color: INK.orange }),
        text(606, 24, `n = ${n}`, { size: 20, bold: true, color: INK.red, anchor: "end" }),
        base[2],
        shown("P") && n <= 7 ? formula(34, 52, `P_{${n}}(${c.v})=${polynomial(coefs, c.v, s.at)}`, INK.red, 16) : "",
      ].join(""),
      handles: [centre, { id: "x", label: "הנקודה x", x: X, y: p.Y(0), color: INK.purple }],
      facts: [
        { id: "P", label: "הפולינום", value: n > 7 ? `${coefs.filter((k) => Math.abs(k) > 1e-14).length} איברים שונים מאפס` : "כתוב על הציור" },
        { id: "fx", label: `f(${s.x})`, value: Number.isFinite(fx) ? rounded(fx, 5) : "לא מוגדר" },
        { id: "px", label: `P(${s.x})`, value: rounded(px, 5) },
        { id: "error", label: "השגיאה", value: Number.isFinite(fx) ? (Math.abs(fx - px) < 5e-7 ? "פחות מ-0.000001" : rounded(Math.abs(fx - px), 6)) : "לא מוגדר" },
      ],
    };
  },
  controls: (s) => [{ kind: "slider", label: "הסדר n", value: order(s), text: String(order(s)), min: 0, max: MOST_TERMS, step: 1, set: (n) => ({ ...s, n }) }],
  drag(s, handle, px) {
    const p = view(s);
    const x = Math.min(s.right, Math.max(s.left, snap(p.toX(px), p)));
    return handle === "at" ? { ...s, at: x } : { ...s, x };
  },
  start: (s) => (s.n >= MOST_TERMS ? { ...s, n: 0 } : s),
  step(s, dt) {
    const n = s.n + 1.1 * dt;
    return n >= MOST_TERMS ? { state: { ...s, n: MOST_TERMS }, done: true } : { state: { ...s, n }, done: false };
  },
};
