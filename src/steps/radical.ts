import { constant } from "../analysis/poly";
import { num, type Expr } from "../investigate/expr";
import { isLong, splitSquare, surd, tex } from "./common";

/** (p + k√m)/d, when v is the root of a quadratic with small whole coefficients. */
export function radical(v: number): Expr | null {
  if (!Number.isFinite(v) || Math.abs(v) > 1e4) return null;
  for (let a = 1; a <= 24; a++) {
    for (let j = 0; j <= 160; j++) {
      const b = j % 2 ? (j + 1) / 2 : -j / 2;
      const c = -(a * v * v + b * v);
      if (Math.abs(c - Math.round(c)) > 2e-11 * (1 + a * v * v + Math.abs(b * v))) continue;
      const d = b * b - 4 * a * Math.round(c);
      if (d <= 0) continue;
      const [k, m] = splitSquare(d);
      const sign = v > -b / (2 * a) ? 1 : -1;
      if (Math.abs((-b + sign * Math.sqrt(d)) / (2 * a) - v) < 1e-10 * (1 + Math.abs(v))) return surd(-b, sign * k, m, 2 * a);
    }
  }
  return null;
}

/** A number as it's written by hand. `exact` is false when only a rounded value is known. */
export function written(v: number): { expr: Expr; exact: boolean } {
  const e = constant(v);
  if (!isLong(tex(e))) return { expr: e, exact: true };
  const s = radical(v);
  return s ? { expr: s, exact: true } : { expr: num(Number(v.toFixed(4))), exact: false };
}
/** "=5/2" or "≈1.618" */
export const equalsWritten = (v: number) => { const w = written(v); return `${w.exact ? "=" : "\\approx "}${tex(w.expr)}`; };
