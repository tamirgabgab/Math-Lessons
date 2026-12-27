import { bin, call, evaluate, neg, num, type Env, type Expr } from "../investigate/expr";
import { build, collect, expOf, factorsOf, isExp, type Item } from "./factors";
import { constant, degree, fromPoly, hasVariable, polyDivide, scaled, termsOf, toPoly, toRational, total, type Poly } from "./poly";

const key = (e: Expr) => JSON.stringify(e);
const isSum = (e: Expr) => e.t === "bin" && (e.op === "+" || e.op === "-");

/**
 * Tidies an expression: joins powers and exponentials, cancels ln with e, drops |·| when the sign is known.
 * `env` is a point of the range where the expression is used; it only decides signs.
 */
export function simplify(e: Expr, env: Env): Expr {
  if (!hasVariable(e)) {
    const c = evaluate(e, {});
    return Number.isFinite(c) ? constant(c) : e;
  }
  const go = (x: Expr) => simplify(x, env);
  if (e.t === "var") return e;
  if (e.t === "neg" || isSum(e)) return collect(total(termsOf(e).map((t) => (t.t === "neg" ? scaled(-1, go(t.a)) : go(t)))), true);
  const inner = isExp(e);
  if (inner) {
    // e^(ln y) = y, also for a multiple of it
    const parts = termsOf(go(inner));
    const out: Item[] = [];
    const rest: Expr[] = [];
    for (const p of parts) {
      const f = factorsOf(p);
      const log = f.items.find((i) => i.base.t === "call" && i.base.fn === "ln" && i.power === 1);
      if (log && f.items.length === 1) out.push({ base: (log.base as Extract<Expr, { t: "call" }>).args[0], power: f.c });
      else rest.push(p);
    }
    const tail = rest.length ? expOf(total(rest)) : null;
    if (!out.length) return tail ?? num(1);
    return build(1, [...out, ...(tail ? [{ base: tail, power: 1 }] : [])]);
  }
  if (e.t === "call") {
    const x = go(e.args[0]);
    if (e.fn === "abs") {
      const y = evaluate(x, env);
      return y > 0 ? x : y < 0 ? go(neg(x)) : call("abs", x.t === "neg" ? x.a : x);
    }
    if (e.fn === "ln") {
      const w = isExp(x);
      if (w) return w;
    }
    if (e.fn !== "sqrt") return call(e.fn, x, ...e.args.slice(1).map(go));
  }
  // a product: every factor is tidied, and then equal bases are joined
  const f = factorsOf(e);
  let c = f.c;
  const items: Item[] = [];
  const exponents: Expr[] = [];
  const push = (base: Expr, power: number) => {
    if (!hasVariable(base)) {
      c *= evaluate(base, {}) ** power;
      return;
    }
    const w = isExp(base);
    if (w) {
      exponents.push(scaled(power, w));
      return;
    }
    const same = items.find((i) => key(i.base) === key(base));
    if (same) same.power += power;
    else items.push({ base, power });
  };
  for (const i of f.items) {
    if (i.base.t === "bin" && i.base.op === "^") {
      const w = isExp(i.base);
      if (w) push(go(i.base), i.power);
      else push(bin("^", go(i.base.a), go(i.base.b)), i.power);
      continue;
    }
    const base = go(i.base);
    if (isSum(base)) {
      // 2 − 2x is written as 2(1 − x) inside a product
      const terms = termsOf(base);
      const g = terms.map((t) => Math.abs(factorsOf(t).c)).reduce(common);
      if (g > 1) c *= g ** i.power;
      push(g > 1 ? total(terms.map((t) => scaled(1 / g, t))) : base, i.power);
      continue;
    }
    const g = factorsOf(base);
    // √(−x) is √|x| where x is negative, and stays as it is when the sign isn't known
    const minus = g.c < 0 && !Number.isInteger(i.power);
    if (minus && !(evaluate(build(1, g.items), env) < 0)) {
      push(base, i.power);
      continue;
    }
    c *= (minus ? -g.c : g.c) ** i.power;
    for (const j of g.items) {
      // (y²)^(1/2) = |y|, and the sign of y is known
      const negative = !Number.isInteger(i.power) && evaluate(j.base, env) < 0;
      if (negative) push(go(neg(j.base)), j.power * i.power);
      else push(j.base, j.power * i.power);
    }
  }
  const exponent = exponents.length ? go(total(exponents)) : null;
  const all = items.filter((i) => Math.abs(i.power) > 1e-12);
  return build(c, exponent && !(exponent.t === "num" && exponent.v === 0) ? [...all, { base: expOf(exponent), power: 1 }] : all);
}

/** The common divisor of whole coefficients, otherwise 1. */
const common = (p: number, q: number): number => (!Number.isInteger(p) || !Number.isInteger(q) ? 1 : q === 0 ? p : common(q, p % q));

/** (1 − x²)/(2 − 2x) → (x + 1)/2. Anything that isn't a quotient of polynomials in v is returned as it is. */
export function cancel(e: Expr, v: string): Expr {
  const r = toRational(e, v);
  if (!r || degree(r[1]) < 1) return e;
  const small = (p: Poly) => {
    const top = Math.max(...p.map(Math.abs));
    return top < 1e-9;
  };
  let [p, q] = r;
  while (degree(q) >= 1) {
    const { rest } = polyDivide(p, q);
    [p, q] = [q, small(rest) ? [0] : rest];
  }
  // a constant remainder: nothing in common
  if (degree(q) === 0) return e;
  const [top, bottom] = [polyDivide(r[0], p).quotient, polyDivide(r[1], p).quotient];
  const lead = bottom[degree(bottom)];
  if (degree(bottom) === 0) return fromPoly(top.map((c) => c / lead), v);
  return bin("/", fromPoly(top.map((c) => c / lead), v), fromPoly(bottom.map((c) => c / lead), v));
}

/** Multiplies out products of sums and small powers of sums. */
export function expand(e: Expr): Expr[] {
  if (e.t === "neg" || isSum(e)) return termsOf(e).flatMap((t) => (t.t === "neg" ? expand(t.a).map((x) => neg(x)) : expand(t)));
  const f = factorsOf(e);
  let out: Expr[] = [constant(f.c)];
  for (const i of f.items) {
    const sum = isSum(i.base) && Number.isInteger(i.power) && i.power > 0 && i.power <= 6;
    const parts = sum ? termsOf(i.base).flatMap((t) => (t.t === "neg" ? expand(t.a).map((x) => neg(x)) : expand(t))) : [build(1, [i])];
    for (let k = 0; k < (sum ? i.power : 1); k++) out = out.flatMap((a) => parts.map((b) => bin("*", a, b)));
  }
  return out;
}

/** The ways to write x from g(x) = y, by undoing one operation at a time. The caller picks the branch. */
export function inverses(g: Expr, v: string, y: Expr): Expr[] {
  const has = (e: Expr): boolean => (e.t === "var" ? e.name === v : e.t === "neg" ? has(e.a) : e.t === "bin" ? has(e.a) || has(e.b) : e.t === "call" && e.args.some(has));
  const undo = (e: Expr, t: Expr): Expr[] => {
    if (e.t === "var") return [t];
    if (e.t === "neg") return undo(e.a, neg(t));
    if (e.t === "bin") {
      const [l, r] = [has(e.a), has(e.b)];
      if (l && r) {
        // a x² + b x + c: completing the square leaves one x
        const p = toPoly(e, v);
        if (!p || degree(p) !== 2) return [];
        const [c, b, a] = p;
        const square = scaled(1 / a, bin("+", t, constant((b * b) / (4 * a) - c)));
        return [1, -1].map((s) => bin("+", scaled(s, call("sqrt", square)), constant(-b / (2 * a))));
      }
      const [x, k] = l ? [e.a, e.b] : [e.b, e.a];
      switch (e.op) {
        case "+": return undo(x, bin("-", t, k));
        case "-": return undo(x, l ? bin("+", t, k) : bin("-", k, t));
        case "*": return undo(x, bin("/", t, k));
        case "/": return undo(x, l ? bin("*", t, k) : bin("/", k, t));
        case "^": {
          if (!l) return undo(x, k.t === "const" && k.name === "e" ? call("ln", t) : bin("/", call("ln", t), call("ln", k)));
          const n = hasVariable(k) ? NaN : evaluate(k, {});
          const root = n === 2 ? call("sqrt", t) : n === -1 ? bin("/", num(1), t) : bin("^", t, bin("/", num(1), k));
          return n % 2 === 0 ? [...undo(x, root), ...undo(x, neg(root))] : n % 2 !== 0 && n !== -1 ? [...undo(x, root), ...undo(x, neg(bin("^", neg(t), bin("/", num(1), k))))] : undo(x, root);
        }
      }
    }
    if (e.t === "call") {
      const x = e.args[0];
      switch (e.fn) {
        case "sqrt": return undo(x, bin("^", t, num(2)));
        case "cbrt": return undo(x, bin("^", t, num(3)));
        case "exp": return undo(x, call("ln", t));
        case "ln": return undo(x, expOf(t));
        case "abs": return [...undo(x, t), ...undo(x, neg(t))];
        case "sin": return undo(x, call("asin", t));
        case "cos": return undo(x, call("acos", t));
        case "tan": return undo(x, call("atan", t));
        case "atan": return undo(x, call("tan", t));
        case "asin": return undo(x, call("sin", t));
        case "acos": return undo(x, call("cos", t));
      }
    }
    return [];
  };
  return undo(g, y);
}
