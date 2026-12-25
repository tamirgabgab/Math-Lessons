import { bin, derive, isConstant, variable, type Expr } from "../investigate/expr";
import { asConstant, factorsOf, build, isExp, linear, type Item } from "./factors";
import { degree, polyAdd, polyMul, termsOf, toPoly, trim, type Poly } from "./poly";

/**
 * Integrals that are known to have no elementary antiderivative (Liouville's theorem and its classic
 * consequences). Only families where this is certain are listed: anything else stays undecided.
 */

/** ∫ P e^q with deg q ≥ 2 is elementary exactly when P = R' + R q' for a polynomial R. */
function expPolynomial(P: Poly, q: Poly): boolean {
  const dq = trim(q.slice(1).map((c, i) => c * (i + 1)));
  let rest = P;
  while (degree(rest) >= degree(dq)) {
    const k = degree(rest) - degree(dq);
    const R: Poly = [...Array<number>(k).fill(0), rest[degree(rest)] / dq[degree(dq)]];
    const dR = trim(k ? R.slice(1).map((c, i) => c * (i + 1)) : [0]);
    rest = trim(polyAdd(polyAdd(rest, polyMul(R, dq), -1), dR, -1).slice(0, degree(rest)));
    if (!rest.length) rest = [0];
  }
  return degree(rest) < 0;
}

/** No repeated root: P and P' have no common factor. */
function squarefree(p: Poly): boolean {
  let [a, b] = [p, trim(p.slice(1).map((c, i) => c * (i + 1)))];
  while (degree(b) >= 0) {
    if (degree(b) === 0) return true;
    let r = a;
    while (degree(r) >= degree(b)) {
      const k = degree(r) - degree(b);
      const c = r[degree(r)] / b[degree(b)];
      r = trim(r.map((x, i) => x - c * (b[i - k] ?? 0)).slice(0, degree(r)));
      if (!r.length) r = [0];
    }
    [a, b] = [b, r];
  }
  return false;
}

export function nonElementary(e: Expr, v: string): boolean {
  const { items } = factorsOf(e);
  if (!items.length) return false;
  const named = (i: Item, names: RegExp) => i.base.t === "call" && names.test(i.base.fn);
  const arg = (i: Item) => (i.base as Extract<Expr, { t: "call" }>).args[0];
  const [a, b] = items;

  const exp = items.find((i) => isExp(i.base));
  if (exp) {
    const q = isExp(exp.base)!;
    const others = items.filter((i) => i !== exp);
    const p = toPoly(q, v);
    if (p && degree(p) >= 2) {
      const P = toPoly(build(1, others), v);
      return !!P && !expPolynomial(P, p.map((c) => c * exp.power));
    }
    if (p && degree(p) === 1) {
      // e^x/xⁿ and e^x ln x
      return others.length === 1 && ((Number.isInteger(others[0].power) && others[0].power < 0 && !!linear(others[0].base, v)) || (named(others[0], /^ln$/) && others[0].power === 1 && !!linear(arg(others[0]), v)));
    }
    // e^(1/x) and e^(e^x)
    if (!others.length) return asConstant(derive(bin("*", q, variable(v)), v), v) !== null && !isConstant(q, v) || (!!isExp(q) && !!linear(isExp(q)!, v));
    return false;
  }
  if (items.length === 1) {
    const p = named(a, /^(sin|cos)$/) || named(a, /^ln$/) ? toPoly(arg(a), v) : toPoly(a.base, v);
    if (named(a, /^(sin|cos)$/)) return (a.power === 1 && !!p && degree(p) === 2) || (Math.abs(a.power) === 0.5 && !!p && degree(p) === 1);
    if (named(a, /^ln$/)) return Number.isInteger(a.power) && a.power < 0 && !!p && degree(p) === 1;
    if (p && a.power === -0.5) return (degree(p) === 3 || degree(p) === 4) && squarefree(p);
    if (p && a.power === 0.5) return (degree(p) === 3 && squarefree(p)) || (degree(p) === 4 && p[0] !== 0 && !p[1] && !p[2] && !p[3]);
    // x^x
    return a.base.t === "bin" && a.base.op === "^" && a.base.a.t === "var" && a.base.b.t === "var" && a.power === 1;
  }
  if (items.length !== 2) return false;
  for (const [i, j] of [[a, b], [b, a]]) {
    const below = Number.isInteger(j.power) && j.power < 0 && !!linear(j.base, v);
    // sin x/xⁿ
    if (named(i, /^(sin|cos)$/) && i.power === 1 && linear(arg(i), v) && below) return true;
    // x^k/ln x, apart from 1/(x ln x)
    if (named(i, /^ln$/) && arg(i).t === "var" && Number.isInteger(i.power) && i.power < 0 && j.base.t === "var" && j.power !== -1) return true;
    // ln x/(x + 1)
    if (named(i, /^ln$/) && i.power === 1 && arg(i).t === "var" && j.power === -1 && below && linear(j.base, v)![1] !== 0) return true;
    // x tan x and x/sin x
    if (j.base.t === "var" && j.power === 1 && ((named(i, /^(tan|cot)$/) && i.power === 1) || (named(i, /^(sin|cos)$/) && i.power === -1)) && linear(arg(i), v)) return true;
  }
  return false;
}

/** For a sum: one bad term is enough when all the others are elementary. */
export function surelyNonElementary(e: Expr, v: string, solves: (t: Expr) => boolean): boolean {
  const terms = termsOf(e);
  const bad = terms.filter((t) => nonElementary(t, v));
  return bad.length === 1 && terms.every((t) => t === bad[0] || solves(t));
}
