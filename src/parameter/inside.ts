import { bin, call, evaluate, neg, num, type Expr } from "../investigate/expr";
import { tex } from "../steps/common";
import { written } from "../steps/radical";
import type { Inside } from "./read";

/** From a condition on t to a condition on x, when t is x², 2^x, √x, |x| or ln x. The ends may have the parameter in them. */

/** A part of the line. null: there is no end on this side. */
export interface Span { lo: Expr | null; hi: Expr | null; loIn: boolean; hiIn: boolean }

const isZero = (e: Expr | null) => e?.t === "num" && e.v === 0;
const flat = (e: Expr): Expr => { const v = evaluate(e, {}); if (!Number.isFinite(v)) return e; const w = written(v); return w.exact ? w.expr : e; };

/** The parts of t where the condition holds. `ends`: the roots inside the domain, from the smallest. `at`: does it hold at this t. */
export function spansOf(ends: readonly { expr: Expr; value: number }[], from: "none" | "open" | "closed", at: (t: number) => boolean, onRoot: boolean): Span[] {
  const values = ends.map((e) => e.value);
  const start = from === "none" ? (values[0] ?? 0) - 2 : 0;
  const middle = [...values, NaN].map((v, i) => { const lo = i ? values[i - 1] : start; return Number.isNaN(v) ? lo + 1 : (lo + v) / 2; });
  // the domain begins with the first root
  const holds = middle.map((t, i) => (i === 0 && from !== "none" && values[0] === 0 ? false : at(t)));
  const out: Span[] = [];
  for (let i = 0; i <= values.length; i++) {
    if (holds[i]) {
      const last = out[out.length - 1];
      const hi = ends[i]?.expr ?? null;
      if (last && i && onRoot && last.hi === ends[i - 1].expr) { last.hi = hi; last.hiIn = onRoot && !!hi; } else out.push({ lo: i ? ends[i - 1].expr : null, hi, loIn: i > 0 && onRoot, hiIn: onRoot && !!hi });
    } else if (onRoot && i < values.length && !holds[i + 1]) out.push({ lo: ends[i].expr, hi: ends[i].expr, loIn: true, hiIn: true });
  }
  return out;
}

/** The same parts in x, from left to right. */
export function toX(spans: readonly Span[], inside: Inside): Span[] {
  const back = (e: Expr | null) => e && flat(inside.back(e));
  if (inside.both) {
    // |x| < 3 is one part, and |x| > 3 is two
    const right = spans.map((s): Span => ({ ...s, lo: back(s.lo), hi: back(s.hi) }));
    const left = [...right].reverse().map((s): Span => ({ lo: s.hi && flat(neg(s.hi)), hi: s.lo && flat(neg(s.lo)), loIn: s.hiIn, hiIn: s.loIn }));
    const [a, b] = [left[left.length - 1], right[0]];
    const whole = b && (!b.lo || (isZero(b.lo) && b.loIn));
    return whole ? [...left.slice(0, -1), { ...a, hi: b.hi, hiIn: b.hiIn }, ...right.slice(1)] : [...left, ...right];
  }
  if (inside.falls) return [...spans].reverse().map((s) => ({ lo: back(s.hi), hi: back(s.lo), loIn: s.hiIn, hiIn: s.loIn }));
  return spans.map((s) => ({ ...s, hi: back(s.hi), ...(s.lo ? { lo: back(s.lo) } : inside.start ? { lo: num(0), loIn: inside.start === "closed" } : {}) }));
}

export function writeSpans(spans: readonly Span[], x: string): string {
  if (!spans.length) return "\\varnothing";
  // everywhere but at one point
  if (spans.length === 2 && !spans[0].lo && !spans[1].hi && !spans[0].hiIn && !spans[1].loIn && tex(spans[0].hi!) === tex(spans[1].lo!)) return `${x}\\ne ${tex(spans[1].lo!)}`;
  return spans.map(({ lo, hi, loIn, hiIn }) => {
    if (!lo && !hi) return `${x}\\in\\mathbb{R}`;
    if (lo && hi && tex(lo) === tex(hi)) return `${x}=${tex(lo)}`;
    if (!lo) return `${x}${hiIn ? "\\le " : "<"}${tex(hi!)}`;
    if (!hi) return `${x}${loIn ? "\\ge " : ">"}${tex(lo)}`;
    return `${tex(lo)}${loIn ? "\\le " : "<"}${x}${hiIn ? "\\le " : "<"}${tex(hi)}`;
  }).join("\\ \\lor\\ ");
}

/** The ends as numbers, for one value of the parameter. */
export const numbersIn = (spans: readonly Span[], env: Record<string, number>) => spans.map((s) => ({ ...s, lo: s.lo ? evaluate(s.lo, env) : -Infinity, hi: s.hi ? evaluate(s.hi, env) : Infinity }));
export const isIn = (spans: ReturnType<typeof numbersIn>, x: number) => spans.some((s) => (s.loIn ? x >= s.lo - 1e-9 : x > s.lo) && (s.hiIn ? x <= s.hi + 1e-9 : x < s.hi));
export const sameSpans = (a: ReturnType<typeof numbersIn>, b: ReturnType<typeof numbersIn>) => a.length === b.length && a.every((s, i) => s.loIn === b[i].loIn && s.hiIn === b[i].hiIn && [[s.lo, b[i].lo], [s.hi, b[i].hi]].every(([p, q]) => p === q || Math.abs(p - q) < 1e-7 * (1 + Math.abs(p))));

/** x from t = base^{unit·x}. */
export const logOf = (base: Expr, unit: number) => (t: Expr): Expr => { const l = base.t === "const" ? call("ln", t) : call("log", base, t); return unit === 1 ? l : bin("/", l, num(unit)); };
