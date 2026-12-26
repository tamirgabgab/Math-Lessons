import { derive, evaluate, type Expr } from "../investigate/expr";
import type { Fn2, P } from "../ode/field";
import { numericPairs } from "../multi/pair";
import { eigenOf, kindOf, type Eigen, type Kind, type Matrix2 } from "./classify";

/** The numbers behind the phase plane: solutions followed step by step, and the equilibria on the picture. */
export interface Window { left: number; right: number; bottom: number; top: number }
export interface Moment { t: number; x: number; y: number }

/** The solution from a point until time T (T < 0: backwards). It stops far outside the window. */
export function follow(P: Fn2, Q: Fn2, [x0, y0]: P, T: number, w: Window, step = 0.02): Moment[] {
  const n = Math.ceil(Math.abs(T) / step);
  const h = T / n;
  const [wide, high] = [w.right - w.left, w.top - w.bottom];
  const out: Moment[] = [{ t: 0, x: x0, y: y0 }];
  let [x, y] = [x0, y0];
  for (let i = 1; i <= n; i++) {
    // a fast place gets smaller steps
    const speed = Math.hypot(P(x, y) / wide, Q(x, y) / high);
    const m = Math.min(40, Math.max(1, Math.ceil(speed * Math.abs(h) * 30)));
    for (let j = 0; j < m; j++) {
      const k = h / m;
      const [a1, b1] = [P(x, y), Q(x, y)];
      const [a2, b2] = [P(x + (k * a1) / 2, y + (k * b1) / 2), Q(x + (k * a1) / 2, y + (k * b1) / 2)];
      const [a3, b3] = [P(x + (k * a2) / 2, y + (k * b2) / 2), Q(x + (k * a2) / 2, y + (k * b2) / 2)];
      const [a4, b4] = [P(x + k * a3, y + k * b3), Q(x + k * a3, y + k * b3)];
      x += (k * (a1 + 2 * a2 + 2 * a3 + a4)) / 6;
      y += (k * (b1 + 2 * b2 + 2 * b3 + b4)) / 6;
    }
    if (!Number.isFinite(x + y)) break;
    out.push({ t: i * h, x, y });
    if (x < w.left - wide || x > w.right + wide || y < w.bottom - high || y > w.top + high) break;
  }
  return out;
}

export interface Rest { x: number; y: number; A: Matrix2; eigen: Eigen; kind: Kind }
/** The isolated equilibria near the origin, each with its linear part. */
export function restsOf(f: Expr, g: Expr): Rest[] {
  const J = [f, g].map((e) => [derive(e, "x"), derive(e, "y")]);
  const tidy = (v: number) => Number(v.toFixed(9)) || 0;
  return numericPairs(f, g).map(([x, y]) => {
    const at = { x: tidy(x), y: tidy(y) };
    const A = J.map((r) => r.map((e) => tidy(evaluate(e, at)))) as unknown as Matrix2;
    return { ...at, A, eigen: eigenOf(A), kind: kindOf(A) };
  }).filter((r) => r.A.flat().every(Number.isFinite));
}
