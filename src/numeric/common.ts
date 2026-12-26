import { nice } from "../draw/nice";
import { evaluate, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { Notes, NoWay, tex } from "../steps/common";
import { neat } from "../ode/forms";
import { derivativeOf } from "../steps/derivative";

export type Fn = (x: number) => number;
/** A function of one variable with its derivatives, written by hand. */
export interface Given { e: Expr; v: string; f: Fn; tex: string }
export function given(e: Expr, v: string): Given {
  return { e, v, f: (x) => evaluate(e, { [v]: x }), tex: tex(e) };
}
export function readGiven(latex: string): Given {
  // an equation f(x) = 0 may be typed as it is, also with something on its right side
  const m = /^(.*)=(.*)$/.exec(latex);
  const source = m && !/^\s*(y|[a-z]\s*(\\left)?\(\s*[a-z]\s*(\\right)?\))\s*$/.test(m[1]) ? (m[2].trim() === "0" ? m[1] : `${m[1]}-\\left(${m[2]}\\right)`) : latex;
  const { expr, v, parameters } = readFunction(source);
  if (parameters.length) throw new NoWay(`יש בפונקציה אות ${parameters[0]}. צריך להציב בה מספר`);
  return given(expr, v);
}
export const derived = (g: Given, times = 1): Given => { let e = g.e; for (let i = 0; i < times; i++) e = shorter(derivativeOf(e, g.v)); return given(e, g.v); };
function shorter(e: Expr): Expr {
  let n = e;
  try { n = neat(e); } catch { /* it stays as it is */ }
  return tex(n).length < tex(e).length ? n : e;
}

/** The least and the greatest |f| on [a, b], by a fine table that is refined around the best points. */
export function range(f: Fn, a: number, b: number): { min: number; max: number } {
  const h = (x: number) => Math.abs(f(x));
  const N = 800;
  const xs = Array.from({ length: N + 1 }, (_, i) => a + ((b - a) * i) / N);
  const ys = xs.map(h);
  if (ys.some((y) => !Number.isFinite(y))) return { min: 0, max: Infinity };
  const best = (sign: 1 | -1) => {
    let i = 0;
    ys.forEach((y, k) => { if (sign * y > sign * ys[i]) i = k; });
    let [lo, hi] = [xs[Math.max(0, i - 1)], xs[Math.min(N, i + 1)]];
    for (let k = 0; k < 60; k++) { const [p, q] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3]; if (sign * h(p) > sign * h(q)) hi = q; else lo = p; }
    return sign * Math.max(sign * ys[i], sign * h((lo + hi) / 2));
  };
  const low = ys.some((_, i) => i && f(xs[i]) * f(xs[i - 1]) <= 0) ? 0 : best(-1);
  return { min: low, max: best(1) };
}
export const plain = (v: number, digits: number) => { const t = v.toFixed(digits).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, ""); return t === "-0" ? "0" : t; };
/** Digits that are worth writing for this accuracy. */
export const digitsFor = (eps: number) => Math.min(10, Math.max(4, Math.ceil(-Math.log10(eps)) + 2));
/** A small number: 0.0004, 10⁻⁴ or 3.2·10⁻⁷. */
export function small(v: number): string {
  if (v === 0) return "0";
  if (Math.abs(v) >= 1e-3) return plain(v, 5);
  if (Math.abs(v) >= 1e-6 && Math.abs(v - Number(v.toPrecision(1))) < 1e-15) return plain(v, 7);
  const [m, e] = v.toExponential(2).split("e");
  return Number(m) === 1 ? `10^{${Number(e)}}` : `${Number(m)}\\cdot 10^{${Number(e)}}`;
}
/** A value in a table: small ones aren't written as 0. */
export const cell = (v: number, digits: number) => (v !== 0 && Math.abs(v) < 5 * 10 ** -digits ? (Math.abs(v) < 1e-14 ? "0" : small(v)) : plain(v, digits));
/** "= 2" or "≈ 1.3333", after a name. */
export const equal = (v: number, digits: number) => `${Math.abs(v - Number(v.toFixed(digits))) < 1e-12 * (1 + Math.abs(v)) ? "=" : "\\approx "}${plain(v, digits)}`;
/** The lines keep all their digits: in this tool they are the point. */
export class Lines extends Notes {
  override say(why: string, latex: string) { this.steps.push({ why, latex }); }
  override aside(why: string, latex: string) { this.steps.push({ why, latex }); }
}
/** A bound is rounded in the safe direction: a greatest value up, a least value down. */
export function bounded(v: number, up: boolean): { tex: string; value: number; exact: boolean } {
  const n = nice(v);
  if (n.exact && !/π/.test(n.text) && n.latex.length < 14) return { tex: n.latex, value: v, exact: true };
  const p = 10 ** (3 - Math.floor(Math.log10(Math.abs(v) || 1)) - 1);
  const value = (up ? Math.ceil(v * p - 1e-9) : Math.floor(v * p + 1e-9)) / p;
  return { tex: plain(value, 8), value, exact: false };
}
export const paren = (t: string) => (t.startsWith("-") ? `\\left(${t}\\right)` : t);
/** A table with its first rows, and the last one when it's long. */
export function table(head: readonly string[], rows: readonly (readonly string[])[], most = 9): string {
  const shown = rows.length <= most ? rows : [...rows.slice(0, most - 2), head.map(() => "\\vdots"), rows[rows.length - 1]];
  return `\\begin{array}{${"c|".repeat(head.length - 1)}c} ${head.join(" & ")} \\\\ \\hline ${shown.map((r) => r.join(" & ")).join(" \\\\ ")} \\end{array}`;
}
