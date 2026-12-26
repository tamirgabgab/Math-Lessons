import { build, expOf, type Item } from "../analysis/factors";
import { constant, degree, fromPoly, polyAdd, polyMul, scaled, termsOf, total, trim, type Poly } from "../analysis/poly";
import { bin, call, evaluate, factorial, num, substitute, variable, type Expr } from "../investigate/expr";
import { tex } from "../multi/common";
import { groupsOf, singleWaves } from "../ode/second";
import { NoWay, whole } from "../steps/common";
import { assemble } from "../steps/derivative";

/** The functions that have a transform in the table: sums of c·tᵏ·e^{at}·cos bt and c·tᵏ·e^{at}·sin bt. */
export interface Term { c: number; k: number; a: number; b: number; w: "" | "cos" | "sin" }
export const T = variable("t");
export const S = variable("s");
const near = (p: number, q: number) => Math.abs(p - q) < 1e-9 * (1 + Math.abs(p));

/** The function as such terms. `rewritten`: the same function without products of waves, when that was needed. */
export function readTerms(f: Expr): { terms: Term[]; rewritten: Expr | null } {
  const g = substitute(f, "t", variable("x"));
  const direct = groupsOf(g);
  const single = direct ? g : singleWaves(g);
  const groups = direct ?? groupsOf(single);
  if (!groups) throw new NoWay("הכלי מתמיר סכומים ומכפלות של חזקות של t, של e^{at} ושל sin, cos, sinh ו-cosh. הפונקציה הזאת לא מהצורה הזאת");
  const terms = groups.flatMap(({ alpha: a, beta: b, P, Q }): Term[] => [
    ...P.map((c, k): Term => ({ c, k, a, b, w: b ? "cos" : "" })),
    ...(b ? Q.map((c, k): Term => ({ c, k, a, b, w: "sin" })) : []),
  ]);
  return { terms: joined(terms), rewritten: direct ? null : substitute(single, "x", T) };
}
/** Equal terms are added, and zeros are dropped. */
export function joined(terms: readonly Term[]): Term[] {
  const out: Term[] = [];
  for (const t of terms) {
    const old = out.find((o) => o.k === t.k && o.w === t.w && near(o.a, t.a) && near(o.b, t.b));
    if (old) old.c += t.c;
    else out.push({ ...t });
  }
  const size = Math.max(...out.map((t) => Math.abs(t.c)), 0);
  return out.filter((t) => Math.abs(t.c) > 1e-11 * (1 + size));
}

const front = (a: number): Expr | null => (Math.abs(a) < 1e-12 ? null : expOf(near(a, 1) ? T : scaled(a, T)));
const wave = (t: Term): Expr | null => (t.w ? call(t.w, near(t.b, 1) ? T : scaled(t.b, T)) : null);
/** One term as an expression in t. */
export const termExpr = ({ c, ...t }: Term): Expr => {
  const items = [t.k ? { base: T, power: t.k } : null, ...[front(t.a), wave({ c, ...t })].map((b) => b && { base: b, power: 1 })].filter((i) => i !== null);
  return items.length ? build(c, items) : constant(c);
};
/** The sum, with what is common to the terms of one exponential in front of them. */
export function timeExpr(terms: readonly Term[]): Expr {
  if (!terms.length) return num(0);
  const groups: Term[][] = [];
  for (const t of terms) {
    const g = groups.find(([o]) => near(o.a, t.a) && near(o.b, t.b));
    if (g) g.push(t);
    else groups.push([t]);
  }
  return total(groups.map((g) => {
    if (g.length === 1) return termExpr(g[0]);
    const e = front(g[0].a);
    const poly = (w: Term["w"]): Expr | null => {
      const own = g.filter((t) => t.w === w);
      if (!own.length) return null;
      const p: Poly = Array<number>(Math.max(...own.map((t) => t.k)) + 1).fill(0);
      for (const t of own) p[t.k] += t.c;
      const wv = wave(own[0]);
      return own.length === 1 ? termExpr({ ...own[0], a: 0 }) : wv ? bin("*", fromPoly(p, "t"), wv) : fromPoly(p, "t");
    };
    const inside = total([poly(""), poly("cos"), poly("sin")].filter((p) => p !== null));
    const sorted = e ? positiveStart(inside) : inside;
    return e ? bin("*", e, sorted) : inside;
  }));
}
/** 2 − 3t and not −3t + 2 */
function positiveStart(e: Expr): Expr {
  const ts = termsOf(e);
  const i = ts.findIndex((t) => t.t !== "neg" && !(t.t === "num" && t.v < 0));
  return i > 0 ? total([...ts.slice(i), ...ts.slice(0, i)]) : e;
}

// ---------- the side of s ----------

/** s − a */
export const shift = (a: number): Expr => (Math.abs(a) < 1e-12 ? S : total([S, constant(-a)]));
/** s − a, or (s − a)² + b² */
export const base = (a: number, b: number): Expr => (b ? bin("+", bin("^", shift(a), num(2)), constant(b * b)) : shift(a));
/** The transform of tᵏe^{at}w(bt): the numerator as a polynomial in s − a, over the base to a power. */
export function transformParts({ k, b, w }: Term): { top: Poly; power: number } {
  if (!w) return { top: [factorial(k)], power: k + 1 };
  // the real and the imaginary part of (u + ib)^{k+1}
  let [re, im]: [Poly, Poly] = [[1], [0]];
  for (let i = 0; i <= k; i++) [re, im] = [polyAdd(polyMul(re, [0, 1]), im, -b), polyAdd(polyMul(im, [0, 1]), re, b)];
  return { top: trim((w === "cos" ? re : im).map((c) => c * factorial(k))), power: k + 1 };
}
export function transformOf(t: Term): Expr {
  const { top, power } = transformParts(t);
  return over(t.c, top, t.a, t.b, power);
}
/** c·top(s − a) / base^power, as one fraction with whole numbers. */
export function over(c: number, top: Poly, a: number, b: number, power: number): Expr {
  const w = whole(top);
  const k = (c * top[top.length - 1]) / w[w.length - 1];
  const u = degree(w) < 1 ? null : inShift(w, a);
  return quotient(degree(w) < 1 ? k * w[0] : k, [...(u ? [u] : []), { base: base(a, b), power: -power }]);
}
/** c times a product. √2/(4(s − 1)) and not (√2/4)/(s − 1). */
export function quotient(c: number, items: readonly Item[]): Expr {
  const k = constant(Math.abs(c));
  if (k.t !== "bin" || k.op !== "/" || k.a.t === "num") return assemble(c, items);
  const out = assemble(1, [{ base: k.a, power: 1 }, ...items, { base: k.b, power: -1 }]);
  return c < 0 ? { t: "neg", a: out } : out;
}
/** A polynomial in s − a. A plain power of it stays a power. */
function inShift(p: Poly, a: number): Item {
  const only = p.filter((c) => c).length === 1;
  return only ? { base: shift(a), power: degree(p) } : { base: substitute(fromPoly(p, "u"), "u", shift(a)), power: 1 };
}
export const transformAt = (terms: readonly Term[], s: number) => terms.reduce((sum, t) => {
  const { top, power } = transformParts(t);
  const u = s - t.a;
  return sum + (t.c * top.reduce((v, c, i) => v + c * u ** i, 0)) / (u * u + (t.b ? t.b * t.b : 0)) ** (t.b ? power : power / 2);
}, 0);
/** The function itself, by numbers. */
export const valueAt = (terms: readonly Term[], t: number) => terms.reduce((s, q) => s + q.c * t ** q.k * Math.exp(q.a * t) * (q.w === "cos" ? Math.cos(q.b * t) : q.w === "sin" ? Math.sin(q.b * t) : 1), 0);
export const lap = (inside: string) => `\\mathcal{L}\\left\\{${inside}\\right\\}`;
export const back = (inside: string) => `\\mathcal{L}^{-1}\\left\\{${inside}\\right\\}`;
export const plus = (parts: readonly string[]) => parts.reduce((s, p) => (p.startsWith("-") ? s + p : `${s}+${p}`));
export const at = (e: Expr, s: number) => evaluate(e, { s });
export { tex };
