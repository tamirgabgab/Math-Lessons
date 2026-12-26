import { evaluate, parseExpr } from "../../investigate/expr";
import { latexToGgb } from "../../solve/latexToGgb";

/**
 * How an exercise is checked: pieces of its solution, each with what it should be worth, calculated here from the data of the question.
 * A number is compared with what is written after the last = or ≈, and a function with the expression there, at a few points.
 */
export type Check = () => Record<string, number | boolean | ((x: number) => number)>;
export type Checks = Record<string, Check>;

/** What is written at the end of a piece: \frac{3}{4}, 2\sqrt{5}, 53.13^\circ, 12-4x. */
export function valueOf(latex: string, x?: number): number {
  const tail = latex.split(/=|\\approx/).pop()!.replace(/\^\{?\\circ\}?|\\%|\\,|\\;|\\text\{[^}]*\}|\\mathrm\{[^}]*\}|\\ /g, "").replace(/\\([td])frac/g, "\\frac");
  const v = "xtnmak".split("").find((c) => new RegExp(`(?<![\\\\a-z])${c}(?![a-z])`).test(tail)) ?? "x";
  return evaluate(parseExpr(latexToGgb(tail).ggb), x === undefined ? {} : { [v]: x });
}

export const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps * (1 + Math.abs(a) + Math.abs(b));
/** The derivative by numbers. */
export const d = (f: (x: number) => number, x: number, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h);
export const d2 = (f: (x: number) => number, x: number, h = 1e-3) => (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
/** The integral by Simpson's rule. */
export function integral(f: (x: number) => number, a: number, b: number, n = 2000): number {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i <= n; i++) s += f(a + i * h) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
  return (s * h) / 3;
}
/** The only root in an interval. */
export function root(f: (x: number) => number, a: number, b: number): number {
  if (f(a) * f(b) > 0) throw new Error(`no change of sign in [${a}, ${b}]`);
  for (let i = 0; i < 200; i++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m; }
  return (a + b) / 2;
}
/** Every root in an interval where the sign changes. */
export function roots(f: (x: number) => number, a = -20.0123, b = 20.0157, n = 40000): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) { const [p, q] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]; const [u, v] = [f(p), f(q)]; if (Number.isFinite(u + v) && u * v < 0 && Math.abs(u) + Math.abs(v) < 1e3) out.push(root(f, p, q)); }
  return out;
}
/** Two conditions hold at the same numbers: on a fine grid, and at the whole numbers and their halves. */
export const same = (f: (x: number) => boolean, g: (x: number) => boolean, a = -20, b = 20) => {
  for (let i = 0; i <= 4000; i++) { const x = a + ((b - a) * (i + 0.37)) / 4001; if (f(x) !== g(x)) return false; }
  for (let x = a; x <= b; x += 0.5) if (f(x) !== g(x)) return false;
  return true;
};
export const sum = (n: number, f: (k: number) => number, from = 1) => { let s = 0; for (let k = from; k <= n; k++) s += f(k); return s; };
export const choose = (n: number, k: number): number => (k ? (choose(n - 1, k - 1) * n) / k : 1);
export const all = (from: number, to: number, f: (n: number) => boolean) => { for (let n = from; n <= to; n++) if (!f(n)) return false; return true; };
export const sin = (a: number) => Math.sin((a * Math.PI) / 180);
export const cos = (a: number) => Math.cos((a * Math.PI) / 180);
export const tan = (a: number) => Math.tan((a * Math.PI) / 180);
export const asin = (v: number) => (Math.asin(v) * 180) / Math.PI;
export const acos = (v: number) => (Math.acos(v) * 180) / Math.PI;
export const atan = (v: number) => (Math.atan(v) * 180) / Math.PI;
/** A function with a maximum (1), a minimum (-1) or neither at a point. */
export const extreme = (f: (x: number) => number, x: number, h = 1e-3) => (f(x) > f(x - h) && f(x) > f(x + h) ? 1 : f(x) < f(x - h) && f(x) < f(x + h) ? -1 : 0);
/** The area on the left of z under the normal curve. */
export const phi = (z: number) => 0.5 + integral((t) => Math.exp((-t * t) / 2) / Math.sqrt(2 * Math.PI), 0, z);
