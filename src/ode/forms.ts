import { build, collect, expOf, factorsOf, isExp, product, type Item } from "../analysis/factors";
import { constant, degree, fromPoly, hasVariable, polyDivide, scaled, termsOf, toRational, total } from "../analysis/poly";
import { expand } from "../analysis/simplify";
import { bin, call, evaluate, isConstant, num, substitute, variable, type Expr } from "../investigate/expr";
import { exactly, flat, isNothing, positive, primitivePart, same, tidy } from "../multi/common";
import { fraction, isSum, polyGcd, whole } from "../steps/common";
import { cost } from "../steps/derivative";

/** Forms of expressions that differential equations need: powers of e that join, and an arbitrary constant. */

export const C = variable("C");

/** e^{2x} · e^{−x} = e^x, in every term of a sum. */
export function joinPowers(e: Expr): Expr {
  const terms = expand(e).map((t) => {
    const f = factorsOf(t);
    const powers = f.items.filter((i) => isExp(i.base));
    if (!powers.length || (powers.length === 1 && powers[0].power === 1)) return build(f.c, f.items);
    const sum = flat(total(powers.map((i) => scaled(i.power, isExp(i.base)!))));
    return build(f.c, [...f.items.filter((i) => !isExp(i.base)), ...(isNothing(sum) ? [] : [{ base: expOf(sum), power: 1 }])]);
  });
  return collect(total(terms.length ? terms : [num(0)]), true);
}

/** y/(2x) and not ½ · y/x */
function inFractions(e: Expr): Expr {
  return total(termsOf(e).map((t) => {
    if (!hasVariable(t)) return t;
    const { c, items } = factorsOf(t);
    const low = items.filter((i) => i.power < 0 && !isExp(i.base));
    const part = fraction(Math.abs(c), 60);
    if (!low.length || !part || part[1] === 1) return t;
    const out = bin("/", build(part[0], items.filter((i) => !low.includes(i))), build(part[1], low.map((i) => ({ ...i, power: -i.power }))));
    return c < 0 ? { t: "neg", a: out } : out;
  }));
}
/** (u² − 1)/(2u) and not (u²/2 − 1/2)/u */
function wholeParts(e: Expr): Expr {
  const f = factorsOf(e);
  let c = f.c;
  const items = f.items.map((i) => {
    if (!isSum(i.base) || !Number.isInteger(i.power)) return i;
    const base = primitivePart(i.base);
    const at = [0.7, 1.9, 0.35].map((t) => ({ x: t, y: t + 0.6, C: 1.3 })).find((p) => Math.abs(evaluate(base, p)) > 1e-9);
    c *= at ? (evaluate(i.base, at) / evaluate(base, at)) ** i.power : NaN;
    return { base, power: i.power };
  });
  return build(Number(c.toPrecision(13)), items);
}
/** One fraction, in lowest terms, when e is a rational function of one variable. */
export function oneFraction(e: Expr): Expr {
  const v = ["x", "y"].filter((n) => !isConstant(e, n));
  const r = v.length === 1 ? toRational(e, v[0]) : null;
  if (!r || degree(r[1]) < 1) return e;
  const g = polyGcd(r[0], r[1]);
  const [p, q] = r.map((t) => (degree(g) > 0 ? polyDivide(t, g).quotient : t));
  // the same number for both, so that all the coefficients are whole
  const [a, b] = [whole(p), whole(q)];
  const c = fraction((p[p.length - 1] / a[a.length - 1]) / (q[q.length - 1] / b[b.length - 1]));
  if (!c) return e;
  const top = c[0] < 0 && a.some((t) => t < 0) ? a.map((t) => -t + 0) : a;
  const sign = c[0] < 0 && top === a;
  const n = Math.abs(c[0]);
  const up = fromPoly(top.map((t) => (n === 1 || top.filter(Boolean).length === 1 ? t * n : t)), v[0]);
  const upper = n === 1 || top.filter(Boolean).length === 1 ? up : bin("*", num(n), up);
  const low = fromPoly(b, v[0]);
  const lower = c[1] === 1 ? low : b.filter(Boolean).length === 1 ? scaled(c[1], low) : bin("*", num(c[1]), low);
  const out = bin("/", upper, lower);
  return sign ? { t: "neg", a: out } : out;
}
/** 2/(x − 1) and not −2/(1 − x) */
function signInside(e: Expr): Expr {
  const { c, items } = factorsOf(e);
  const low = items.find((i) => i.power === -1 && isSum(i.base));
  if (c > 0 || !low) return e;
  const turned = total(termsOf(low.base).map((t) => (hasVariable(t) ? product(scaled(-1, t)) : num(-evaluate(t, {})))).reverse());
  return termsOf(turned)[0].t === "neg" ? e : build(-c, items.map((i) => (i === low ? { ...i, base: turned } : i)));
}
/** (1 − ln x)/x³ + ln x/x³ = 1/x³ */
function overEach(e: Expr): Expr {
  return collect(total(termsOf(e).flatMap((t) => {
    const { c, items } = factorsOf(t);
    const top = items.find((i) => i.power === 1 && isSum(i.base));
    if (!top) return [t];
    const rest = items.filter((i) => i !== top);
    return termsOf(top.base).map((s) => {
      const f = factorsOf(s);
      return product(build(c * f.c, [...f.items, ...rest]));
    });
  })), true);
}
export const shortest = (...forms: Expr[]) => forms.sort((a, b) => cost(a) - cost(b))[0];
/** The shortest usual form of an expression in x and y. */
export function neat(e: Expr): Expr {
  const out = short(e);
  if (!hasVariable(out)) return out;
  const forms = [out];
  for (const make of [inFractions, wholeParts, (x: Expr) => inFractions(wholeParts(x)), oneFraction, signInside, overEach]) {
    try {
      const f = make(out);
      if (same(f, out)) forms.push(f);
    } catch {
      // that form isn't for this expression
    }
  }
  return forms.sort((a, b) => cost(a) - cost(b))[0];
}
function short(e: Expr): Expr {
  if (!hasVariable(e)) return exactly(e) ?? constant(evaluate(e, {}));
  const plain = tidy(e);
  if (!JSON.stringify(plain).includes('"e"')) return plain;
  try {
    const joined = joinPowers(e);
    if (!same(joined, e)) return plain;
    // e^{-x} is written like that and not 1/e^x
    const low = (x: Expr): boolean => (x.t === "bin" ? (x.op === "/" && /"e"/.test(JSON.stringify(x.b))) || low(x.a) || low(x.b) : x.t === "neg" ? low(x.a) : false);
    const forms = [joined, tidy(joined), plain];
    return forms.sort((a, b) => Number(low(a)) - Number(low(b)) || cost(a) - cost(b))[0];
  } catch {
    return plain;
  }
}

const bare = (e: Expr): Expr => (e.t === "call" && e.fn === "abs" ? e.args[0] : e);
/** c · ln|u|, when that is all the term is. */
export function logOf(t: Expr): { c: number; u: Expr } | null {
  const { c, items } = factorsOf(t);
  const [i] = items;
  return items.length === 1 && i.power === 1 && i.base.t === "call" && i.base.fn === "ln" ? { c, u: bare(i.base.args[0]) } : null;
}
/** e^{kG}. A logarithm in G becomes a power, without the absolute value: the sign belongs to the constant.
 * `bars` keeps it inside a root, where the sign can't leave. */
export function raise(G: Expr, k = 1, bars = false): Expr {
  const items: Item[] = [];
  const rest: Expr[] = [];
  for (const t of termsOf(G)) {
    const log = hasVariable(t) ? logOf(t) : null;
    const power = log ? Number((k * log.c).toPrecision(12)) : 0;
    if (log) items.push({ base: bars && !Number.isInteger(power) && !positive(log.u) ? call("abs", log.u) : log.u, power });
    else if (hasVariable(t)) rest.push(scaled(k, t));
  }
  return build(1, [...items, ...(rest.length ? [{ base: expOf(neat(total(rest))), power: 1 }] : [])]);
}
/** ln(x² + 1) needs no absolute value. */
export function withoutBars(e: Expr): Expr {
  if (e.t === "call") return e.fn === "abs" && positive(e.args[0]) ? withoutBars(e.args[0]) : { ...e, args: e.args.map(withoutBars) };
  if (e.t === "neg") return { t: "neg", a: withoutBars(e.a) };
  return e.t === "bin" ? { ...e, a: withoutBars(e.a), b: withoutBars(e.b) } : e;
}
/** C · m, where a number in m joins the constant. */
export function withConstant(m: Expr, constantName: Expr = C): { e: Expr; m: Expr } {
  if (!hasVariable(m)) return { e: constantName, m: num(1) };
  const { items } = factorsOf(joinPowers(m));
  // e^{-x} and not 1/e^x
  const up = items.map((i) => {
    const x = isExp(i.base);
    return x && i.power < 0 ? { base: expOf(flat(scaled(i.power, x))), power: 1 } : i;
  });
  return { e: build(1, [{ base: constantName, power: 1 }, ...up]), m: build(1, up) };
}
/** The value of the constant, exact when it has a form. */
export const valueOf = (e: Expr): Expr => exactly(e) ?? constant(evaluate(e, {}));
export const put = (e: Expr, name: string, by: Expr) => substitute(e, name, by);
/** Does e change with the letter? Decided with numbers, because a letter may cancel. */
export const depends = (e: Expr, name: "x" | "y") => {
  for (const o of [0.6, 1.4, 2.3, -0.7]) {
    const ys = [0.35, 0.9, 1.7, 2.6, -0.45, -1.3].map((v) => evaluate(e, name === "x" ? { x: v, y: o } : { x: o, y: v })).filter(Number.isFinite);
    if (ys.length > 1 && ys.some((y) => Math.abs(y - ys[0]) > 1e-8 * (1 + Math.abs(ys[0])))) return true;
  }
  return false;
};
