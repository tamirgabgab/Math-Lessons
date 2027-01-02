import { constant } from "../analysis/poly";
import { num, parseExpr, type Expr } from "../investigate/expr";
import { fraction, isLong, isSum, splitSquare, surd, tex } from "./common";

/** (p + k√m)/d, when v is the root of a quadratic with small whole coefficients. */
export function radical(v: number): Expr | null {
  if (!Number.isFinite(v) || Math.abs(v) > 1e4) return null;
  for (let a = 1; a <= 24; a++) {
    for (let j = 0; j <= 160; j++) {
      const b = j % 2 ? (j + 1) / 2 : -j / 2;
      const c = -(a * v * v + b * v);
      if (Math.abs(c - Math.round(c)) > 2e-11 * (1 + a * v * v + Math.abs(b * v))) continue;
      const d = b * b - 4 * a * Math.round(c);
      // a large number is near the root of some quadratic only by chance
      if (d <= 0 || d > 1e7) continue;
      const [k, m] = splitSquare(d);
      const sign = v > -b / (2 * a) ? 1 : -1;
      if (Math.abs((-b + sign * Math.sqrt(d)) / (2 * a) - v) < 1e-10 * (1 + Math.abs(v))) return surd(-b, sign * k, m, 2 * a);
    }
  }
  return null;
}

/** k√m/d, when the square of v is a fraction: 2√21/35, and not 1/√(175/12). */
function root(v: number): Expr | null {
  const square = fraction(v * v, 20000);
  if (!square || !square[0]) return null;
  const [k, m] = splitSquare(square[0] * square[1]);
  return m <= 999 && square[1] / k <= 999 ? surd(0, v < 0 ? -k : k, m, square[1]) : null;
}

/** A number as it's written by hand. `exact` is false when only a rounded value is known. */
export function written(v: number): { expr: Expr; exact: boolean } {
  const e = constant(v);
  const long = isLong(tex(e));
  // (1 + √17)/4 is one fraction, and not 1/4 + √17/4
  const s = (long || isSum(e) || (e.t === "neg" && isSum(e.a)) ? radical(v) : null) ?? (long || /\\sqrt\{\\frac/.test(tex(e)) ? root(v) : null);
  // 1/e, and not e to a negative power
  const power = /^e\^\{-(\d+)\}$/.exec(tex(e));
  if (power) return { expr: parseExpr(power[1] === "1" ? "1/ℯ" : `1/ℯ^${power[1]}`), exact: true };
  if (!s && !long) return { expr: e, exact: true };
  return s ? { expr: s, exact: true } : { expr: num(Number(v.toFixed(4))), exact: false };
}
/** "=5/2" or "≈1.618" */
export const equalsWritten = (v: number) => { const w = written(v); return `${w.exact ? "=" : "\\approx "}${tex(w.expr)}`; };
