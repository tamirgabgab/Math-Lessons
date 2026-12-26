import { constant, hasVariable, scaled, total } from "../analysis/poly";
import type { GraphSeed } from "../graph/seed";
import { readFunction } from "../investigate/investigate";
import { bin, neg, num, variable, type Expr } from "../investigate/expr";
import type { Skeleton } from "../probability/shapes";
import { at, isSum, NoWay, tex, type Solved } from "../steps/common";
import { tidyDerivative, derivativeOf } from "../steps/derivative";
import { conditions, satisfied } from "../steps/equation";
import { eq, plugged, valueAt, type Fun } from "../study/base";
import { seedOf } from "../study/study";
import type { Root } from "../steps/sets";
import { drawSketch, windowOf, type Sketch } from "../study/sketch";

export interface Drawn extends Solved {
  question: string;
  sketch: Skeleton[];
  seed: GraphSeed;
}
export { eq };

/** A function without letters. A trigonometric one is good here too: a point is enough, a range isn't needed. */
export function readPlain(latex: string, what = "הפונקציה"): Fun {
  const { expr: f, v, name, parameters, trig } = readFunction(latex);
  if (parameters.length) throw new NoWay(`ב${what} יש אות נוספת (${parameters.join(", ")}). כדי למצוא אותה צריך לבחור "מציאת פרמטר"`);
  return { f, v, name, head: name === "y" ? "y" : `${name}(${v})`, trig, range: null, cuts: [], value: (x) => at(f, v, x), defined: (x) => Number.isFinite(at(f, v, x)) && conditions(f).every((c) => satisfied(c, at(c.e, v, x))) };
}
export const prime = (g: Fun) => (g.name === "y" ? "y'" : `${g.name}'(${g.v})`);
export const slopeOf = (g: Fun): Expr => tidyDerivative(derivativeOf(g.f, g.v), g.v);

/** y = mx + b */
export interface Line { m: Root; b: Root; expr: Expr; at: (x: number) => number }
export function lineOf(m: Root, b: Root, v: string): Line {
  const x = variable(v);
  const zero = (r: Root) => Math.abs(r.value) < 1e-10;
  const first = m.expr.t === "num" ? scaled(m.value, x) : m.expr.t === "neg" ? neg(bin("*", m.expr.a, x)) : bin("*", m.expr, x);
  // a sum such as 1 − ln 2 keeps its brackets away: x + 1 − ln 2
  const expr = zero(m) ? b.expr : zero(b) ? first : isSum(b.expr) ? bin("+", first, b.expr) : total([first, b.expr]);
  return { m, b, expr, at: (t) => m.value * t + b.value };
}
/** The tangent of f at x0, exact when it can be. */
export function tangentAt(g: Fun, d: Expr, x0: Root): { y0: Root; line: Line } {
  if (!g.defined(x0.value)) throw new NoWay(`הפונקציה לא מוגדרת ב-${g.v} = ${Number(x0.value.toFixed(3))}`);
  const m = valueAt(d, g.v, x0);
  if (!Number.isFinite(m.value)) throw new NoWay(`אין נגזרת ב-${g.v} = ${Number(x0.value.toFixed(3))}`);
  return { y0: valueAt(g.f, g.v, x0), line: lineOf(m, valueAt(bin("-", g.f, bin("*", d, variable(g.v))), g.v, x0), g.v) };
}
/** The slope and the value of f there, by difference quotients. */
export function touches(g: Fun, x0: number, line: Line): boolean {
  const h = 1e-5 * (1 + Math.abs(x0));
  const quotient = [(g.value(x0 + h) - g.value(x0 - h)) / (2 * h), (g.value(x0 + h) - g.value(x0)) / h, (g.value(x0) - g.value(x0 - h)) / h].find(Number.isFinite);
  return Math.abs(line.at(x0) - g.value(x0)) < 2e-3 * (1 + Math.abs(g.value(x0))) && quotient !== undefined && Math.abs(quotient - line.m.value) < 2e-3 * (1 + Math.abs(line.m.value));
}
export const bracket = (r: Root) => { const s = tex(r.expr); return /^-|[+-]/.test(s.replace(/\{[^{}]*\}/g, "")) ? `\\left(${s}\\right)` : s; };
/** f(2) = 2² − 1 = 3 */
export const working = (e: Expr, v: string, x: Root, y: Root) => {
  if (!hasVariable(e)) return tex(e);
  const way = plugged(e, v, x).trim();
  return way.replace(/\s/g, "") === tex(y.expr).replace(/\s/g, "") ? way : `${way}${eq(y)}`;
};
/** y − y₀ = m(x − x₀) */
export const pointSlope = (v: string, x0: Root, y0: Root, m: Root) => {
  const minus = (r: Root) => (Math.abs(r.value) < 1e-12 ? "" : r.value < 0 && !isSum(r.expr) ? `+${tex(r.expr).replace(/^-/, "")}` : `-${bracket(r)}`);
  const s = tex(m.expr);
  const k = Math.abs(m.value) < 1e-12 ? "0\\cdot " : s === "1" ? "" : s === "-1" ? "-" : isSum(m.expr) ? bracket(m) : s;
  return `y${minus(y0)}=${k}\\left(${v}${minus(x0)}\\right)`;
};

/** A picture and a graph of the same things. */
export function picture(g: Fun, shape: Sketch, extra: GraphSeed["expressions"], ends: readonly number[] = []): Pick<Drawn, "sketch" | "seed"> {
  const s = { ...shape, box: shape.box ?? windowOf(shape, ends) };
  return { sketch: drawSketch(s), seed: seedOf(g, { ...s, verticals: [], levels: [] }, extra) };
}
export const plainNumber = (r: Root) => String(Number(r.value.toFixed(2))).replace("-", "−");
export const label = (x: Root, y: Root) => `(${plainNumber(x)}, ${plainNumber(y)})`;
export const rootOf = (value: number): Root => ({ expr: constant(value), value });
export const ZERO: Root = { expr: num(0), value: 0 };
