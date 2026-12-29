import { bin, call, derive, evaluate, isConstant, neg, num, parseExpr, variable, type Expr } from "../investigate/expr";
import { closedForm, findRoots, recognize, recognizeSquare } from "../investigate/numeric";

/** Polynomials as coefficient lists (index = power), and rational functions as pairs of them. */
export type Poly = number[];

const snap = (c: number) => {
  const r = recognize(c);
  return r && !r.includes("π") ? evaluate(parseExpr(r), {}) : c;
};
export const trim = (p: Poly): Poly => {
  const size = Math.max(1e-300, ...p.map(Math.abs));
  const out = p.map((c) => (Math.abs(c) < 1e-11 * size ? 0 : snap(c)));
  while (out.length > 1 && out[out.length - 1] === 0) out.pop();
  return out;
};
export const degree = (p: Poly) => (p.length === 1 && p[0] === 0 ? -1 : p.length - 1);
export const polyAdd = (p: Poly, q: Poly, k = 1): Poly => trim(Array.from({ length: Math.max(p.length, q.length) }, (_, i) => (p[i] ?? 0) + k * (q[i] ?? 0)));
export function polyMul(p: Poly, q: Poly): Poly {
  const out = new Array<number>(p.length + q.length - 1).fill(0);
  p.forEach((a, i) => q.forEach((b, j) => (out[i + j] += a * b)));
  return trim(out);
}
export const polyAt = (p: Poly, x: number) => p.reduceRight((s, c) => s * x + c, 0);

export function polyDivide(p: Poly, q: Poly): { quotient: Poly; rest: Poly } {
  let rest = trim(p);
  const quotient = new Array<number>(Math.max(1, p.length - q.length + 1)).fill(0);
  while (degree(rest) >= degree(q)) {
    const k = degree(rest) - degree(q);
    const c = rest[rest.length - 1] / q[q.length - 1];
    quotient[k] = c;
    const next = rest.map((x, i) => x - c * (q[i - k] ?? 0));
    next.pop();
    rest = trim(next.length ? next : [0]);
  }
  return { quotient: trim(quotient), rest };
}

/** [numerator, denominator], or null when the expression isn't rational in v. */
export function toRational(e: Expr, v: string): [Poly, Poly] | null {
  if (isConstant(e, v)) {
    const c = evaluate(e, {});
    return Number.isFinite(c) ? [[c], [1]] : null;
  }
  if (e.t === "var") return [[0, 1], [1]];
  if (e.t === "neg") {
    const a = toRational(e.a, v);
    return a && [a[0].map((c) => -c), a[1]];
  }
  if (e.t !== "bin") return null;
  const a = toRational(e.a, v);
  if (!a) return null;
  if (e.op === "^") {
    if (!isConstant(e.b, v)) return null;
    const k = evaluate(e.b, {});
    if (!Number.isInteger(k) || Math.abs(k) > 12) return null;
    const up = (p: Poly) => Array.from({ length: Math.abs(k) }).reduce<Poly>((s) => polyMul(s, p), [1]);
    return k >= 0 ? [up(a[0]), up(a[1])] : [up(a[1]), up(a[0])];
  }
  const b = toRational(e.b, v);
  if (!b) return null;
  if (e.op === "*") return [polyMul(a[0], b[0]), polyMul(a[1], b[1])];
  if (e.op === "/") return degree(b[0]) < 0 ? null : [polyMul(a[0], b[1]), polyMul(a[1], b[0])];
  return [polyAdd(polyMul(a[0], b[1]), polyMul(b[0], a[1]), e.op === "+" ? 1 : -1), polyMul(a[1], b[1])];
}

export function toPoly(e: Expr, v: string): Poly | null {
  const r = toRational(e, v);
  return r && degree(r[1]) === 0 ? trim(r[0].map((c) => c / r[1][0])) : null;
}

/** An exact constant when it has a simple form: 0.333… → 1/3. */
export function constant(c: number): Expr {
  if (Number.isInteger(c)) return num(c);
  if (c < 0) return neg(constant(-c));
  // 2/√3 is written 2√3/3
  const square = recognize(c) ? null : recognizeSquare(c);
  const m = square && /^(\d+)(?: \/ (\d+))?$/.exec(square);
  if (m) {
    const q = Number(m[2] ?? 1);
    let inner = Number(m[1]) * q;
    let out = 1;
    for (let k = 2; k * k <= inner; k++) while (inner % (k * k) === 0) [inner, out] = [inner / (k * k), out * k];
    const ratio = parseExpr(recognize(out / q)!);
    const [a, b] = ratio.t === "bin" ? [ratio.a, ratio.b] : [ratio, num(1)];
    return bin("/", bin("*", a, call("sqrt", num(inner))), b);
  }
  const form = closedForm(c);
  if (form) return parseExpr(form);
  // 3/200, and 1 + √2 from the roots of a quadratic
  for (let q = 1; q <= 1000; q++) if (Math.abs(c * q - Math.round(c * q)) < 1e-10 && Math.round(c * q) > 0) return bin("/", num(Math.round(c * q)), num(q));
  for (const n of [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 26, 29, 30, 31, 33, 34, 35, 37, 38, 39, 41]) {
    for (const k of [1, 0.5, 2, 1 / 3, 3, 0.25, 4]) {
      for (const s of [1, -1]) {
        const p = c - s * k * Math.sqrt(n);
        if (Math.abs(p) > 50 || Math.abs(p * 12 - Math.round(p * 12)) > 1e-9 || Math.round(p * 12) === 0) continue;
        const [root, whole] = [constant(k * Math.sqrt(n)), constant(Math.round(p * 12) / 12)];
        return p > 0 ? bin(s > 0 ? "+" : "-", whole, root) : bin("-", root, constant(-Math.round(p * 12) / 12));
      }
    }
  }
  // 0.0001 stays a decimal
  const inverse = c > 1.001e-4 ? closedForm(1 / c) : null;
  // 1/ln²3, from ∫ x·3^x
  const log = inverse ? null : closedForm(1 / Math.sqrt(c));
  if (log?.startsWith("ln(")) return bin("/", num(1), bin("^", parseExpr(log), num(2)));
  if (!inverse) return num(c);
  // 4/π, and not one over π/4
  const under = parseExpr(inverse);
  return under.t === "bin" && under.op === "/" ? bin("/", under.b, under.a) : bin("/", num(1), under);
}

export const hasVariable = (e: Expr): boolean => e.t === "var" || (e.t === "neg" ? hasVariable(e.a) : e.t === "bin" ? hasVariable(e.a) || hasVariable(e.b) : e.t === "call" && e.args.some(hasVariable));

/** The terms of a sum, each with its sign. */
export function termsOf(e: Expr, sign = 1): Expr[] {
  if (e.t === "bin" && (e.op === "+" || e.op === "-")) return [...termsOf(e.a, sign), ...termsOf(e.b, e.op === "-" ? -sign : sign)];
  if (e.t === "neg") return termsOf(e.a, -sign);
  return [sign < 0 ? neg(e) : e];
}

/** c · e with the sign in front, so that sums read well. */
export function scaled(c: number, e: Expr): Expr {
  if (c < 0) {
    const out = scaled(-c, e);
    return out.t === "neg" ? out.a : neg(out);
  }
  if (Math.abs(c - 1) < 1e-12) return e;
  if (e.t === "neg") return neg(scaled(c, e.a));
  if (e.t === "num") return constant(c * e.v);
  if (e.t === "bin" && e.op === "*" && !hasVariable(e.a)) return scaled(c * evaluate(e.a, {}), e.b);
  if (e.t === "bin" && e.op === "/" && e.a.t === "num" && e.b.t === "num") return constant((c * e.a.v) / e.b.v);
  // 3 · 1/x is written 3/x
  if (e.t === "bin" && e.op === "/" && Number.isInteger(c) && !(e.a.t === "bin" && (e.a.op === "+" || e.a.op === "-"))) return bin("/", scaled(c, e.a), e.b);
  return bin("*", constant(c), e);
}
export function total(parts: readonly Expr[]): Expr {
  const list = parts.flatMap((p) => termsOf(p)).filter((p) => !(p.t === "num" && p.v === 0));
  if (!list.length) return num(0);
  return list.slice(1).reduce((s, p) => (p.t === "neg" ? bin("-", s, p.a) : p.t === "num" && p.v < 0 ? bin("-", s, num(-p.v)) : bin("+", s, p)), list[0]);
}
export const powerOf = (x: Expr, k: number): Expr => (k === 0 ? num(1) : k === 1 ? x : bin("^", x, num(k)));
export const fromPoly = (p: Poly, v: string): Expr => total(p.map((c, k) => (k === 0 ? constant(c) : c === 0 ? num(0) : scaled(c, powerOf(variable(v), k)))).reverse());

export interface Factor {
  /** x − r, or a quadratic without real roots, with leading coefficient 1. */
  poly: Poly;
  power: number;
}

/** Real factorisation. null when it needs factors that aren't taught (like x⁴ + 1). */
export function factorise(p: Poly): { lead: number; factors: Factor[] } | null {
  const lead = p[p.length - 1];
  let rest = trim(p.map((c) => c / lead));
  const factors: Factor[] = [];
  const push = (poly: Poly) => {
    const same = factors.find((f) => f.poly.length === poly.length && f.poly.every((c, i) => Math.abs(c - poly[i]) < 1e-9));
    if (same) same.power++;
    else factors.push({ poly, power: 1 });
  };
  const root = (r: number) => {
    const s = snap(r);
    push(trim([-s, 1]));
    rest = polyDivide(rest, [-s, 1]).quotient;
  };
  while (degree(rest) > 2) {
    if (Math.abs(rest[0]) < 1e-12) {
      root(0);
      continue;
    }
    const f = (x: number) => polyAt(rest, x);
    const df = derive(fromPoly(rest, "x"), "x");
    const reach = 1 + Math.max(...rest.map(Math.abs));
    const xs = Array.from({ length: 8001 }, (_, i) => -reach + (2 * reach * i) / 8000 + 1e-7);
    const found = findRoots(f, (x) => evaluate(df, { x }), xs);
    if (found.length) {
      root(found[0]);
      continue;
    }
    // no real roots: only x⁴ + bx² + c is split, as a quadratic in x²
    if (degree(rest) !== 4 || rest[1] || rest[3]) return null;
    const d = rest[2] ** 2 - 4 * rest[0];
    if (d < -1e-9) return null;
    for (const s of [1, -1]) push(trim([(rest[2] + s * Math.sqrt(Math.max(0, d))) / 2, 0, 1]));
    rest = [1];
  }
  if (degree(rest) === 2) {
    const [c, b] = rest;
    const d = b * b - 4 * c;
    if (d < -1e-10) push(rest);
    else {
      const s = Math.sqrt(Math.max(0, d));
      const [r1, r2] = [(-b - s) / 2, (-b + s) / 2];
      root(r1);
      root(r2);
    }
  } else if (degree(rest) === 1) root(-rest[0]);
  factors.sort((x, y) => x.poly.length - y.poly.length || Math.abs(x.poly[0]) - Math.abs(y.poly[0]) || x.poly[0] - y.poly[0]);
  return { lead, factors };
}

/** Solves a square linear system. null when it is singular. */
export function solveLinear(m: number[][], b: number[]): number[] | null {
  const n = b.length;
  const a = m.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    const p = a.slice(i).reduce((best, row, k) => (Math.abs(row[i]) > Math.abs(a[best][i]) ? i + k : best), i);
    if (Math.abs(a[p][i]) < 1e-12) return null;
    [a[i], a[p]] = [a[p], a[i]];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const k = a[r][i] / a[i][i];
      for (let c = i; c <= n; c++) a[r][c] -= k * a[i][c];
    }
  }
  return a.map((row, i) => row[n] / row[i]);
}

export const lnAbs = (e: Expr) => call("ln", call("abs", e));
