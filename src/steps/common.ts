import { constant, degree, fromPoly, hasVariable, polyAdd, polyDivide, polyMul, scaled, termsOf, trim, type Poly } from "../analysis/poly";
import { build, factorsOf } from "../analysis/factors";
import { bin, call, evaluate, num, toNotebook, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";

/** Shared by the solvers of this folder. Every solver writes `Step`s, and checks its result with numbers. */

/** As it's written on a board: a − x and not a + (−x), x√x and not x to the power of 3/2. */
export const tex = (e: Expr) =>
  toNotebook(e)
    .replace(/\+\\left\(-([^+\-()]*)\\right\)(?!\^)/g, "-$1")
    .replace(/(?<![\w}])([a-z])\^\{\\frac\{3\}\{2\}\}/g, "$1 \\sqrt{$1}");
export const at = (e: Expr, v: string, x: number) => evaluate(e, { [v]: x });
export const close = (a: number, b: number) => a === b || Math.abs(a - b) < 1e-7 * (1 + Math.abs(a) + Math.abs(b));
export const isSum = (e: Expr) => e.t === "bin" && (e.op === "+" || e.op === "-");
export const isZero = (e: Expr) => !hasVariable(e) && Math.abs(evaluate(e, {})) < 1e-12;

/** Something this tool doesn't solve. The message is shown to the teacher. */
export class NoWay extends Error {}

export interface Solved {
  steps: Step[];
  /** LaTeX of the answer, or Hebrew text when there is nothing to write as a formula. */
  answer: string;
  /** false when the check with numbers didn't agree, or found something else. */
  verified: boolean;
  /** Said under the solution, for example that the values are approximate. */
  note?: string;
  /** The value of every unknown in each solution, when there are only a few. */
  solutions?: Record<string, { expr: Expr; value: number }>[];
}

const LONG = /\d+\.\d{5,}/g;
/** A number that isn't exact is shown with four digits. */
export const rounded = (latex: string) => latex.replace(LONG, (d) => String(Number(Number(d).toFixed(4))));
export const isLong = (latex: string) => latex.search(LONG) >= 0;

/** Collects the lines of a solution. A line that repeats the last equation is dropped. */
export class Notes {
  steps: Step[] = [];
  private last = "";
  say(why: string, latex: string) {
    const plain = latex.replace(/\\cdot|\s/g, "");
    if (this.last === plain) return;
    this.last = plain;
    this.steps.push({ why, latex: rounded(latex) });
  }
  /** A remark beside the equations: the domain, a check. */
  aside(why: string, latex: string) {
    this.steps.push({ why, latex: rounded(latex) });
  }
  tell(text: string) {
    this.steps.push({ text });
  }
  /** Tries a way. When it gives up, what it wrote is taken back. */
  attempt<T>(way: () => T | null): T | null {
    const [n, last] = [this.steps.length, this.last];
    const out = way();
    if (out === null) {
      this.steps.length = n;
      this.last = last;
    }
    return out;
  }
}

export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

/** c as a fraction in lowest terms, when it is one. */
export function fraction(c: number, limit = 1000): [number, number] | null {
  for (let q = 1; q <= limit; q++) {
    const p = Math.round(c * q);
    if (Math.abs(c * q - p) < 1e-9 * Math.max(1, Math.abs(p))) return Math.abs(p) < 1e9 ? [p, q] : null;
  }
  return null;
}

/** The same equation p = 0 with whole coefficients without a common factor, and a positive leading one. */
export function whole(p: Poly): Poly {
  const parts = p.map((c) => fraction(c));
  const sign = p[p.length - 1] < 0 ? -1 : 1;
  if (parts.some((x) => !x)) return sign < 0 ? p.map((c) => -c) : p;
  const q = (parts as [number, number][]).reduce((m, [, d]) => (m * d) / gcd(m, d), 1);
  const all = (parts as [number, number][]).map(([n, d]) => (n * q) / d);
  const g = all.reduce(gcd, 0) || 1;
  return all.map((c) => (sign * c) / g + 0);
}
export const isWhole = (p: Poly) => p.every((c) => Number.isInteger(c));

/** (p + k√m)/d in lowest terms. */
export function surd(p: number, k: number, m: number, d: number): Expr {
  if (d < 0) return surd(-p, -k, m, -d);
  if (m === 1) return ratio(p + k, d);
  const g = gcd(gcd(p, k), d) || 1;
  const root = scaled(k / g, call("sqrt", num(m)));
  const top = p === 0 ? root : root.t === "neg" ? bin("-", num(p / g), root.a) : bin("+", num(p / g), root);
  if (d / g === 1) return top;
  // −√3/2 and not (−√3)/2
  return top.t === "neg" ? { t: "neg", a: bin("/", top.a, num(d / g)) } : bin("/", top, num(d / g));
}
export function ratio(p: number, q: number): Expr {
  const c = fraction(p / q);
  if (!c) return constant(p / q);
  return c[1] === 1 ? num(c[0]) : c[0] < 0 ? { t: "neg", a: bin("/", num(-c[0]), num(c[1])) } : bin("/", num(c[0]), num(c[1]));
}
/** n = k²·m with the largest k. */
export function splitSquare(n: number): [number, number] {
  let k = 1;
  for (let i = 2; i * i <= n; i++) while (n % (i * i) === 0) [n, k] = [n / (i * i), k * i];
  return [k, n];
}

export function polyGcd(p: Poly, q: Poly): Poly {
  let [a, b] = [p, q];
  while (degree(b) >= 1) {
    const { rest } = polyDivide(a, b);
    [a, b] = [b, Math.max(...rest.map(Math.abs)) < 1e-9 ? [0] : rest];
  }
  if (degree(b) === 0) return [1];
  const lead = a[a.length - 1];
  return trim(a.map((c) => c / lead));
}
export const polyLcm = (p: Poly, q: Poly): Poly => {
  const all = polyDivide(polyMul(p, q), polyGcd(p, q)).quotient;
  return whole(all);
};
export const polySum = (list: readonly Poly[]): Poly => list.reduce((s, p) => polyAdd(s, p), [0]);
export const degreeOf = degree;
export const samePoly = (p: Poly, q: Poly) => p.length === q.length && p.every((c, i) => Math.abs(c - q[i]) < 1e-9);
export const writePoly = (p: Poly, v: string) => tex(fromPoly(p, v));

/** Is there a + or − in this LaTeX that isn't inside braces or parentheses, after the first letter? */
export function isSumTex(t: string): boolean {
  let deep = 0;
  for (let i = 0; i < t.length; i++) { if (/[{([]/.test(t[i])) deep++; else if (/[})\]]/.test(t[i])) deep--; else if (deep === 0 && i > 0 && /[+-]/.test(t[i])) return true; }
  return false;
}
/** A sum in parentheses, as a factor. */
export const wrapped = (e: Expr) => (isSum(e) || e.t === "neg" ? `\\left(${tex(e)}\\right)` : tex(e));

/** e split into the terms that hold `node` and the rest, when e = c·node + rest with a constant c. */
export function isolate(e: Expr, node: Expr): { c: number; rest: Expr[] } | null {
  const id = JSON.stringify(node);
  let c = 0;
  const rest: Expr[] = [];
  for (const t of termsOf(e)) {
    if (!JSON.stringify(t).includes(id)) {
      rest.push(t);
      continue;
    }
    const f = factorsOf(t);
    const other = build(1, f.items.filter((i) => JSON.stringify(i.base) !== id && !(i.power === 0.5 && node.t === "call" && node.fn === "sqrt" && JSON.stringify(i.base) === JSON.stringify(node.args[0]))));
    if (hasVariable(other) || f.items.length !== 1) return null;
    if (f.items[0].power !== (node.t === "call" && node.fn === "sqrt" ? 0.5 : 1)) return null;
    c += f.c;
  }
  return c ? { c, rest } : null;
}

/** Every part of e that passes the test, once each, the outer ones first. */
export function parts(e: Expr, test: (x: Expr) => boolean): Expr[] {
  const out = new Map<string, Expr>();
  const go = (x: Expr) => {
    if (test(x)) out.set(JSON.stringify(x), x);
    if (x.t === "neg") go(x.a);
    else if (x.t === "bin") {
      go(x.a);
      go(x.b);
    } else if (x.t === "call") x.args.forEach(go);
  };
  go(e);
  return [...out.values()];
}

/** Replaces every copy of a part. */
export function replacePart(e: Expr, part: Expr, by: Expr): Expr {
  const id = JSON.stringify(part);
  const go = (x: Expr): Expr => {
    if (JSON.stringify(x) === id) return by;
    if (x.t === "neg") return { t: "neg", a: go(x.a) };
    if (x.t === "bin") return { ...x, a: go(x.a), b: go(x.b) };
    if (x.t === "call") return { ...x, args: x.args.map(go) };
    return x;
  };
  return go(e);
}

export const list = (items: readonly string[], or = "\\ \\lor\\ ") => items.join(or);
