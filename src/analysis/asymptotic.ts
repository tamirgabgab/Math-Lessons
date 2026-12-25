import { evaluate, isConstant, type Expr } from "../investigate/expr";
import { lnGamma } from "../stats/special";
import { taylor } from "./jet";

/**
 * How an expression behaves near a point or at infinity, worked out exactly with series in t → ∞.
 * This one description decides limits, series and improper integrals, without the CAS.
 *
 * A term is c · t^a · (ln t)^b · (ln ln t)^d. A value is (−1)^t · osc · e^(big) · (term + smaller terms).
 */
export interface Term {
  a: number;
  b: number;
  d: number;
  c: number;
}
type Order = Pick<Term, "a" | "b" | "d">;

/** Terms from the largest down. Everything of order `o` and below is unknown (null: the terms are exact). */
interface Series {
  terms: Term[];
  o: Order | null;
}

/** A bounded factor that keeps oscillating: sin or cos of something that grows. */
export interface Oscillation {
  /** sin(kt + m) or cos(kt + m), otherwise null. */
  linear: { fn: "sin" | "cos"; k: number; m: number } | null;
}

export interface Growth {
  /** Growing terms inside the exponential, from the largest down: n ln n, n, √n… */
  big: Term[];
  s: Series;
  /** A factor (−1)^n. */
  alternating: boolean;
  osc: Oscillation | null;
  /** Built without lower order oscillations, so from some point on it is monotone. */
  smooth: boolean;
}

class Unknown extends Error {}
const fail = (): never => {
  throw new Unknown();
};

const EPS = 1e-11;
const DEPTH = 9;
const MAX_TERMS = 40;
const ONE: Order = { a: 0, b: 0, d: 0 };

/** > 0 when x grows faster than y. */
export const compare = (x: Order, y: Order): number => {
  for (const k of ["a", "b", "d"] as const) if (Math.abs(x[k] - y[k]) > EPS) return x[k] - y[k];
  return 0;
};
const times = (x: Order, y: Order): Order => ({ a: x.a + y.a, b: x.b + y.b, d: x.d + y.d });
const larger = (x: Order | null, y: Order | null) => (!x ? y : !y ? x : compare(x, y) >= 0 ? x : y);

function tidy(terms: Term[], o: Order | null): Series {
  const sorted = [...terms].sort((x, y) => compare(y, x));
  const out: Term[] = [];
  let size = 0;
  const flush = () => {
    // what is left after two equal numbers cancel is rounding noise
    const last = out[out.length - 1];
    if (last && Math.abs(last.c) <= EPS * size) out.pop();
  };
  for (const t of sorted) {
    const last = out[out.length - 1];
    if (last && compare(last, t) === 0) {
      out[out.length - 1] = { ...last, c: last.c + t.c };
      size = Math.max(size, Math.abs(t.c));
    } else {
      flush();
      out.push(t);
      size = Math.abs(t.c);
    }
  }
  flush();
  let kept = out.filter((t) => t.c !== 0 && (!o || compare(t, o) > 0));
  const cut = kept.findIndex((t, i) => i >= MAX_TERMS || t.a < kept[0].a - DEPTH);
  if (cut > 0) {
    o = larger(o, kept[cut]);
    kept = kept.slice(0, cut);
  }
  if (kept.some((t) => !Number.isFinite(t.c))) fail();
  return { terms: kept, o };
}

const constant = (c: number): Series => ({ terms: c === 0 ? [] : [{ ...ONE, c }], o: null });
const lead = (s: Series): Term => s.terms[0] ?? fail();
const plus = (x: Series, y: Series): Series => tidy([...x.terms, ...y.terms], larger(x.o, y.o));
const scale = (x: Series, t: Term): Series => ({ terms: x.terms.map((y) => ({ ...times(y, t), c: y.c * t.c })), o: x.o && times(x.o, t) });

function product(x: Series, y: Series): Series {
  if ((!x.terms.length && !x.o) || (!y.terms.length && !y.o)) return constant(0);
  const top = (s: Series) => s.terms[0] ?? s.o!;
  const o = larger(x.o && times(x.o, top(y)), y.o && times(y.o, top(x)));
  return tidy(x.terms.flatMap((p) => y.terms.map((q) => ({ ...times(p, q), c: p.c * q.c }))), o);
}

/** Σ coefs[k] · u^k, for u that tends to 0. The sum is cut, so the next power is the error. */
function compose(coefs: readonly number[], u: Series): Series {
  if (!u.terms.length) return u.o ? { terms: constant(coefs[0]).terms, o: u.o } : constant(coefs[0]);
  let sum = constant(coefs[0]);
  let power = constant(1);
  for (let k = 1; k < coefs.length; k++) {
    power = product(power, u);
    if (coefs[k]) sum = plus(sum, scale(power, { ...ONE, c: coefs[k] }));
  }
  const top = u.terms[0];
  const n = coefs.length;
  return tidy(sum.terms, larger(sum.o, { a: top.a * n, b: top.b * n, d: top.d * n }));
}

/** s = lead · (1 + u) */
const split = (s: Series): { t: Term; u: Series } => {
  const t = lead(s);
  return { t, u: scale({ terms: s.terms.slice(1), o: s.o }, { a: -t.a, b: -t.b, d: -t.d, c: 1 / t.c }) };
};

const N = 14;
const binomial = (r: number) => {
  const out = [1];
  for (let k = 1; k < N; k++) out.push((out[k - 1] * (r - k + 1)) / k);
  return out;
};
const LOG = Array.from({ length: N }, (_, k) => (k === 0 ? 0 : (k % 2 ? 1 : -1) / k));
const EXP = binomial(0).map((_, k) => Math.exp(-lnGamma(k + 1)));

function logSeries(s: Series): Series {
  const { t, u } = split(s);
  if (t.c < 0) fail();
  if (t.d) fail(); // a fourth level of logarithms
  return plus(tidy([{ ...ONE, c: Math.log(t.c) }, { a: 0, b: 1, d: 0, c: t.a }, { a: 0, b: 0, d: 1, c: t.b }].filter((x) => x.c !== 0), null), compose(LOG, u));
}

const pure = (s: Series, big: Term[] = []): Growth => ({ big, s, alternating: false, osc: null, smooth: true });
/** The value as a plain series, when nothing exponential or oscillating is left in it. */
const plain = (g: Growth): Series => (g.big.length || g.alternating || g.osc ? fail() : g.s);

function multiply(x: Growth, y: Growth): Growth {
  return {
    big: tidy([...x.big, ...y.big], null).terms,
    s: product(x.s, y.s),
    alternating: x.alternating !== y.alternating,
    osc: x.osc && y.osc ? { linear: null } : (x.osc ?? y.osc),
    smooth: x.smooth && y.smooth,
  };
}

const isZero = (g: Growth) => !g.s.terms.length && !g.s.o;

function sum(x: Growth, y: Growth): Growth {
  if (isZero(x)) return y;
  if (isZero(y)) return x;
  const gap = tidy([...x.big, ...y.big.map((t) => ({ ...t, c: -t.c }))], null).terms[0];
  // an exponentially smaller term is below every order that is kept
  if (gap) {
    const [win, lose] = gap.c > 0 ? [x, y] : [y, x];
    const top = lead(win.s);
    return { ...win, s: tidy(win.s.terms, larger(win.s.o, { ...top, a: top.a - DEPTH })), smooth: win.smooth && lose.smooth && !lose.osc && !lose.alternating };
  }
  if (!x.osc && !y.osc && x.alternating === y.alternating) return { ...x, s: plus(x.s, y.s), smooth: x.smooth && y.smooth };
  // different oscillations: the smaller one is only an error term of the larger
  const [a, b] = [x.s.terms[0] ?? x.s.o!, y.s.terms[0] ?? y.s.o!];
  const order = compare(a, b);
  if (order === 0) fail();
  const [win, small] = order > 0 ? [x, b] : [y, a];
  return { ...win, s: tidy(win.s.terms, larger(win.s.o, small)), smooth: false };
}

function exponential(s: Series): Growth {
  if (s.o && compare(s.o, ONE) >= 0) fail();
  const big: Term[] = [];
  let factor: Term = { ...ONE, c: 1 };
  const small: Term[] = [];
  for (const t of s.terms) {
    const order = compare(t, ONE);
    if (order < 0) small.push(t);
    else if (order === 0) factor = { ...factor, c: factor.c * Math.exp(t.c) };
    else if (t.a === 0 && t.b === 1 && t.d === 0) factor = { ...factor, a: factor.a + t.c };
    else if (t.a === 0 && t.b === 0 && t.d === 1) factor = { ...factor, b: factor.b + t.c };
    else big.push(t);
  }
  return pure(scale(compose(EXP, { terms: small, o: s.o }), factor), big);
}

/** Powers with a constant exponent. */
function power(x: Growth, r: number): Growth {
  if (r === 0) return pure(constant(1));
  const whole = Number.isInteger(r);
  if (x.osc && !(whole && r > 0)) fail();
  if (isZero(x)) return r > 0 ? x : fail();
  const { t, u } = split(x.s);
  if ((t.c < 0 || x.alternating) && !whole) fail();
  const sign = t.c < 0 && r % 2 !== 0 ? -1 : 1;
  return {
    big: x.big.map((y) => ({ ...y, c: y.c * r })),
    s: scale(compose(binomial(r), u), { a: t.a * r, b: t.b * r, d: t.d * r, c: sign * Math.abs(t.c) ** r }),
    alternating: x.alternating && r % 2 !== 0,
    osc: x.osc && (r === 1 ? x.osc : { linear: null }),
    smooth: x.smooth,
  };
}

const logarithm = (x: Growth): Growth => {
  if (x.alternating || x.osc) fail();
  return { ...pure(plus({ terms: x.big, o: null }, logSeries(x.s))), smooth: x.smooth };
};

const HALF_LOG_2PI = 0.5 * Math.log(2 * Math.PI);
/** m! by Stirling's series. */
function stirling(m: Series): Growth {
  if (compare(lead(m), ONE) <= 0 || lead(m).c < 0) fail();
  const log = logSeries(m);
  const inverse = power(pure(m), -1).s;
  const cube = product(product(inverse, inverse), inverse);
  const parts = [product(m, log), scale(m, { ...ONE, c: -1 }), scale(log, { ...ONE, c: 0.5 }), constant(HALF_LOG_2PI), scale(inverse, { ...ONE, c: 1 / 12 }), scale(cube, { ...ONE, c: -1 / 360 })];
  const all = parts.reduce(plus);
  const top = lead(m);
  return exponential(tidy(all.terms, larger(all.o, { a: -5 * top.a, b: 0, d: 0 })));
}

export interface Where {
  /** The point that is approached. */
  at: number;
  /** For a finite point: from the right (1) or from the left (−1). */
  side?: 1 | -1;
  /** The variable takes only whole values, so (−1)^n and cos(πn) have a meaning. */
  whole?: boolean;
}

/** null when the behaviour can't be decided this way. */
export function growth(e: Expr, v: string, { at, side = 1, whole = false }: Where): Growth | null {
  const x: Series = Number.isFinite(at)
    ? tidy([{ ...ONE, c: at }, { a: -1, b: 0, d: 0, c: side }].filter((t) => t.c !== 0), null)
    : { terms: [{ a: 1, b: 0, d: 0, c: Math.sign(at) }], o: null };

  /** A function that has a Taylor series at the limit of its argument. */
  const analytic = (fn: string, u: Growth): Growth => {
    const s = plain(u);
    const top = s.terms[0];
    const c0 = top && compare(top, ONE) === 0 ? top.c : 0;
    if (top && compare(top, ONE) > 0) fail();
    if (s.o && compare(s.o, ONE) >= 0) fail();
    const coefs = taylor({ t: "call", fn, args: [{ t: "var", name: "x" }] }, "x", c0, N - 1).map((c) => (Math.abs(c) < 1e-14 ? 0 : c));
    if (coefs.some((c) => !Number.isFinite(c))) fail();
    return { ...pure(compose(coefs, { terms: c0 ? s.terms.slice(1) : s.terms, o: s.o })), smooth: u.smooth };
  };

  const wave = (fn: "sin" | "cos", u: Growth): Growth => {
    const top = u.s.terms[0];
    if (!u.big.length && !u.osc && !u.alternating && (!top || compare(top, ONE) <= 0)) return analytic(fn, u);
    const linear = !u.big.length && !u.osc && !u.alternating && !u.s.o && u.s.terms.every((t) => t.b === 0 && t.d === 0 && (t.a === 1 || t.a === 0));
    const k = linear ? top.c : 0;
    const m = linear ? (u.s.terms[1]?.c ?? 0) : 0;
    const halfTurns = k / Math.PI;
    if (linear && whole && Math.abs(halfTurns - Math.round(halfTurns)) < 1e-12) {
      const c = fn === "sin" ? Math.sin(m) : Math.cos(m);
      return { ...pure(constant(Math.abs(c) < 1e-14 ? 0 : c)), alternating: Math.round(halfTurns) % 2 !== 0 };
    }
    return { ...pure(constant(1)), osc: { linear: linear ? { fn, k, m } : null }, smooth: true };
  };

  const go = (y: Expr): Growth => {
    if (isConstant(y, v)) {
      const c = evaluate(y, {});
      return Number.isFinite(c) ? pure(constant(c)) : fail();
    }
    switch (y.t) {
      case "var":
        return pure(x);
      case "neg":
        return multiply(pure(constant(-1)), go(y.a));
      case "bin": {
        if (y.op === "+") return sum(go(y.a), go(y.b));
        if (y.op === "-") return sum(go(y.a), multiply(pure(constant(-1)), go(y.b)));
        if (y.op === "*") return multiply(go(y.a), go(y.b));
        if (y.op === "/") return multiply(go(y.a), power(go(y.b), -1));
        if (isConstant(y.b, v)) return power(go(y.a), evaluate(y.b, {}));
        const exponent = go(y.b);
        const base = go(y.a);
        if (isZero(base)) fail();
        // (−r)^(kn + m)
        if (lead(base.s).c < 0 || base.alternating) {
          const s = plain(exponent);
          if (!whole || base.alternating || base.osc || s.o || !s.terms.every((t) => t.b === 0 && t.d === 0 && (t.a === 1 || t.a === 0) && Number.isInteger(t.c))) return fail();
          const k = s.terms.find((t) => t.a === 1)?.c ?? 0;
          const m = s.terms.find((t) => t.a === 0)?.c ?? 0;
          const size = exponential(product(s, plain(logarithm(multiply(pure(constant(-1)), base)))));
          return multiply(size, { ...pure(constant(m % 2 ? -1 : 1)), alternating: k % 2 !== 0 });
        }
        return { ...exponential(product(plain(exponent), plain(logarithm(base)))), smooth: base.smooth && exponent.smooth };
      }
      case "call": {
        const [u, w] = y.args;
        const minus = (g: Growth) => multiply(pure(constant(-1)), g);
        const e = (g: Growth) => ({ ...exponential(plain(g)), smooth: g.smooth });
        const root = (k: number) => {
          const g = go(u);
          return !g.alternating && g.s.terms[0]?.c < 0 && k % 2 !== 0 ? minus(power(minus(g), 1 / k)) : power(g, 1 / k);
        };
        switch (y.fn) {
          case "sin":
          case "cos":
            return wave(y.fn, go(u));
          case "tan": return multiply(wave("sin", go(u)), power(wave("cos", go(u)), -1));
          case "cot": return multiply(wave("cos", go(u)), power(wave("sin", go(u)), -1));
          case "exp": return e(go(u));
          case "sinh":
          case "cosh": {
            const g = go(u);
            return multiply(pure(constant(0.5)), sum(e(g), y.fn === "sinh" ? minus(e(minus(g))) : e(minus(g))));
          }
          case "tanh": {
            const [p, m] = [e(go(u)), e(minus(go(u)))];
            return multiply(sum(p, minus(m)), power(sum(p, m), -1));
          }
          case "ln": return logarithm(go(u));
          case "lg": return multiply(pure(constant(1 / Math.LN10)), logarithm(go(u)));
          case "log": return w ? multiply(logarithm(go(w)), power(logarithm(go(u)), -1)) : logarithm(go(u));
          case "sqrt": return power(go(u), 0.5);
          case "cbrt": return root(3);
          case "nroot": return isConstant(w, v) ? root(evaluate(w, {})) : e(multiply(logarithm(go(u)), power(go(w), -1)));
          case "abs": {
            const g = go(u);
            if (g.osc) return { ...g, osc: { linear: null }, s: scale(g.s, { ...ONE, c: Math.sign(lead(g.s).c) }) };
            const positive = isZero(g) || lead(g.s).c > 0;
            return { ...(positive ? g : minus(g)), alternating: false };
          }
          case "sgn": {
            const g = go(u);
            return g.osc || g.alternating ? fail() : pure(constant(Math.sign(lead(g.s).c)));
          }
          case "atan": {
            const g = go(u);
            const top = g.big[0] ?? g.s.terms[0];
            const infinite = g.big.length ? g.big[0].c > 0 : top && compare(top, ONE) > 0;
            if (g.big.length && !infinite) return sum(pure(constant(0)), g); // atan of something tiny behaves like it
            if (!infinite) return analytic("atan", g);
            const sign = Math.sign(lead(g.s).c);
            const inverse = power(g, -1);
            if (inverse.osc || inverse.alternating) fail();
            return sum(pure(constant((sign * Math.PI) / 2)), minus(inverse.big.length ? inverse : analytic("atan", inverse)));
          }
          case "asin":
          case "acos":
            return analytic(y.fn, go(u));
          case "fact": return stirling(plain(go(u)));
          case "nCr": {
            const [n, k] = [go(u), go(w)];
            // k! is a number when k doesn't change
            const factorial = (g: Growth, arg: Expr) => (isConstant(arg, v) ? pure(constant(evaluate({ t: "call", fn: "fact", args: [arg] }, {}))) : stirling(plain(g)));
            return multiply(factorial(n, u), power(multiply(factorial(k, w), stirling(plain(sum(n, minus(k))))), -1));
          }
        }
        return fail();
      }
    }
    return fail();
  };

  try {
    return go(e);
  } catch (error) {
    if (error instanceof Unknown) return null;
    throw error;
  }
}

/** The size of the value: −1 tends to 0, 0 tends to a number, 1 grows without bound. */
export const size = (g: Growth): -1 | 0 | 1 | null => {
  if (isZero(g)) return -1;
  if (g.big.length) return g.big[0].c > 0 ? 1 : -1;
  const top = g.s.terms[0];
  if (!top) return compare(g.s.o!, ONE) < 0 ? -1 : null;
  return Math.sign(compare(top, ONE)) as -1 | 0 | 1;
};

/** The limit: a number, ±∞, "none" when there is no limit, null when it can't be decided. */
export function limitOf(e: Expr, v: string, where: Where): number | "none" | null {
  const g = growth(e, v, where);
  if (!g) return null;
  const kind = size(g);
  if (kind === null) return null;
  if (kind < 0) return 0;
  if (g.alternating) return "none";
  if (g.osc) return g.osc.linear || !where.whole ? "none" : null;
  const top = lead(g.s);
  return kind > 0 ? Math.sign(top.c) * Infinity : top.c;
}

/** ln of the leading term at t, without the sign and the oscillation. */
export function lnLeading(g: Growth, t: number): number {
  const L = Math.log(t);
  const value = (x: Term) => x.c * t ** x.a * L ** x.b * Math.log(L) ** x.d;
  const top = lead(g.s);
  return g.big.reduce((s, x) => s + value(x), 0) + Math.log(Math.abs(top.c)) + top.a * L + top.b * Math.log(L) + (top.d ? top.d * Math.log(Math.log(L)) : 0);
}
