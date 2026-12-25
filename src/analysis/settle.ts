import { bin, call, evaluate, num, variable, type Expr } from "../investigate/expr";
import { build, collect, factorsOf, isExp, key, type Item } from "./factors";
import { constant, fromPoly, hasVariable, powerOf, scaled, termsOf, toPoly, total, type Poly } from "./poly";

/** Cleaning up after a substitution is undone. */

const isSum = (e: Expr) => e.t === "bin" && (e.op === "+" || e.op === "-");

/** 1 − x² and not −x² + 1. */
export const inOrder = (p: Poly, v: string): Expr => (p[p.length - 1] < 0 && (p.find((c) => c !== 0) ?? 0) > 0 ? total(p.map((c, k) => (c ? (k ? scaled(c, powerOf(variable(v), k)) : constant(c)) : num(0)))) : fromPoly(p, v));

/** Rewrites every polynomial inside e in the usual order. */
export function normal(e: Expr, v: string): Expr {
  if (!hasVariable(e)) return constant(evaluate(e, {}));
  if (e.t === "var") return e;
  if (isSum(e)) {
    const p = toPoly(e, v);
    return p ? inOrder(p, v) : collect(total(termsOf(e).map((t) => (t.t === "neg" ? scaled(-1, normal(t.a, v)) : normal(t, v)))), true);
  }
  if (isExp(e)) return bin("^", { t: "const", name: "e" }, normal(isExp(e)!, v));
  if (e.t === "call") return call(e.fn, normal(e.args[0], v), ...e.args.slice(1));
  const f = factorsOf(e);
  if (f.items.length === 1 && key(f.items[0].base) === key(e)) return e;
  const inner = factorsOf(build(1, f.items.map((i): Item => ({ base: normal(i.base, v), power: i.power }))));
  return build(f.c * inner.c, inner.items);
}

/** ln|x/2 + √(x²+4)/2| → ln|x + √(x²+4)|: a constant factor inside ln belongs to C. */
function logArgument(x: Expr): Expr {
  if (!isSum(x)) return build(1, factorsOf(x).items);
  const all = termsOf(x).map(factorsOf);
  const least = Math.min(...all.map((f) => Math.abs(f.c)));
  const bases = all.flatMap((f) => f.items.map((i) => i.base)).filter((b, i, list) => list.findIndex((c) => key(c) === key(b)) === i);
  const power = (f: (typeof all)[number], b: Expr) => f.items.find((i) => key(i.base) === key(b))?.power ?? 0;
  const shared = bases.map((b): Item => ({ base: b, power: Math.min(...all.map((f) => power(f, b))) })).filter((i) => i.power !== 0);
  const rest = all.map((f) => ({ c: f.c / least, items: bases.map((b): Item => ({ base: b, power: power(f, b) - (shared.find((i) => key(i.base) === key(b))?.power ?? 0) })).filter((i) => i.power !== 0) }));
  if (rest.every((r) => r.c < 0)) rest.forEach((r) => (r.c = -r.c));
  const late = (r: (typeof rest)[number]) => (r.c < 0 ? 2 : r.items.some((i) => !Number.isInteger(i.power)) ? 1 : 0);
  rest.sort((a, b) => late(a) - late(b));
  const sum = total(rest.map((r) => (r.items.length ? build(r.c, r.items) : constant(r.c))));
  return build(1, [...(hasVariable(sum) ? [{ base: sum, power: 1 }] : []), ...shared]);
}

/** ln|e^x| = x, ln|x⁵| = 5 ln|x|. */
export function polish(F: Expr, v: string): Expr {
  // arcsin(2(x − 1/2)) = arcsin(2x − 1)
  const whole = (e: Expr): Expr => {
    if (e.t === "neg") return { ...e, a: whole(e.a) };
    if (e.t === "bin") return { ...e, a: whole(e.a), b: whole(e.b) };
    if (e.t !== "call") return e;
    const p = /^(asin|acos|atan|sin|cos|tan|cot)$/.test(e.fn) ? toPoly(e.args[0], v) : null;
    return p && p.length === 2 && p.every(Number.isInteger) ? call(e.fn, inOrder(p, v)) : call(e.fn, ...e.args.map(whole));
  };
  return collect(total(termsOf(whole(F)).flatMap((t) => {
    const { c, items } = factorsOf(t);
    const b = items[0]?.base;
    if (items.length !== 1 || items[0].power !== 1 || b.t !== "call" || b.fn !== "ln") return [t];
    const x = b.args[0].t === "call" && b.args[0].fn === "abs" ? (b.args[0] as Extract<Expr, { t: "call" }>).args[0] : b.args[0];
    const e = isExp(x);
    if (e) return termsOf(e).map((y) => scaled(c, y));
    const inner = factorsOf(x);
    return inner.items.length === 1 && inner.items[0].power !== 1 ? [scaled(c * inner.items[0].power, call("ln", call("abs", inner.items[0].base)))] : [t];
  })));
}

/** An antiderivative after going back to the first variable. */
export function settle(F: Expr, v: string): Expr {
  const terms = termsOf(F).map((t) => {
    const { c, items } = factorsOf(normal(t.t === "neg" ? t.a : t, v));
    const k = t.t === "neg" ? -c : c;
    const b = items[0]?.base;
    if (items.length !== 1 || items[0].power !== 1 || b.t !== "call" || b.fn !== "ln") return build(k, items);
    const abs = b.args[0].t === "call" && b.args[0].fn === "abs";
    const x = logArgument(abs ? (b.args[0] as Extract<Expr, { t: "call" }>).args[0] : b.args[0]);
    // ln|y²| = 2 ln|y|
    const one = factorsOf(x).items;
    if (one.length === 1 && one[0].power !== 1) return scaled(k * one[0].power, call("ln", call("abs", one[0].base)));
    return scaled(k, call("ln", abs ? call("abs", x) : x));
  });
  return collect(total(terms.length ? terms : [num(0)]));
}
