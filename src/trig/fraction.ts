import { bin, evaluate, num, type Expr } from "../investigate/expr";
import { product as joined } from "../analysis/factors";
import { hasVariable, scaled } from "../analysis/poly";
import { asNumber, content, divideRing, equalRings, fromRing, nothing, plus, power, ring, stretch, times, toRing, type Ring } from "../steps/ring";

/** A fraction whose denominator is kept as a product. `top` is the numerator before the parentheses are opened. */
export interface Frac { n: Ring; top: Expr; d: { ring: Ring; expr: Expr }[] }

const product = (list: readonly Expr[]) => list.reduce<Expr>((a, b) => bin("*", a, b), num(1));
/** x·x·y as x²y */
export function denominator(d: Frac["d"]): Expr {
  const seen: { expr: Expr; n: number }[] = [];
  for (const f of d) {
    const same = seen.find((s) => JSON.stringify(s.expr) === JSON.stringify(f.expr));
    if (same) same.n++;
    else seen.push({ expr: f.expr, n: 1 });
  }
  return product(seen.sort((a, b) => Number(isSum(a.expr)) - Number(isSum(b.expr)) || (isSum(a.expr) ? 0 : JSON.stringify(b.expr).localeCompare(JSON.stringify(a.expr)))).map((s) => bin("^", s.expr, num(s.n))));
}
const isSum = (e: Expr) => e.t === "bin" && (e.op === "+" || e.op === "-");
export const fracExpr = (top: Expr, d: Frac["d"]) => (d.length ? bin("/", top, denominator(d)) : top);
export const productRing = (d: Frac["d"], size: number) => d.reduce((a, f) => times(a, f.ring), ring(size).constant(1));

/** What is in `a` and not in `b`. */
function missing(a: Frac["d"], b: Frac["d"]): Frac["d"] {
  const left = [...b];
  return a.filter((f) => {
    const i = left.findIndex((g) => equalRings(f.ring, g.ring));
    if (i >= 0) left.splice(i, 1);
    return i < 0;
  });
}

/** Writes an expression as one fraction. Null when it holds something that isn't a polynomial of the atoms. */
export function toFrac(e: Expr, atoms: readonly Expr[], atom: (e: Expr) => Ring | null): Frac | null {
  const size = atoms.length;
  const R = ring(size);
  const go = (x: Expr): Frac | null => {
    if (!hasVariable(x)) { const v = evaluate(x, {}); return Number.isFinite(v) ? { n: R.constant(v), top: x, d: [] } : null; }
    const plain = toRing(x, size, atom);
    if (plain) return { n: plain, top: x, d: [] };
    if (x.t === "neg") { const a = go(x.a); return a && { ...a, n: stretch(a.n, -1), top: scaled(-1, a.top) }; }
    if (x.t !== "bin") return null;
    const a = go(x.a);
    if (!a) return null;
    if (x.op === "^") {
      const p = evaluate(x.b, {});
      if (!Number.isInteger(p) || Math.abs(p) > 8 || p === 0) return null;
      const up: Frac = { n: power(a.n, Math.abs(p), R.constant(1)), top: bin("^", a.top, num(Math.abs(p))), d: Array.from({ length: Math.abs(p) }, () => a.d).flat() };
      return p > 0 ? up : flip(up);
    }
    const b = go(x.b);
    if (!b) return null;
    if (x.op === "*") return { n: times(a.n, b.n), top: joined(bin("*", a.top, b.top)), d: [...a.d, ...b.d] };
    if (x.op === "/") {
      const under = split(b.top);
      if (!under) return null;
      // (a/m) / (b/m): the same denominator goes away at once
      const [down, up] = [missing(a.d, b.d), missing(b.d, a.d)];
      return { n: stretch(times(a.n, productRing(up, size)), 1 / under.c), top: scaled(1 / under.c, joined(bin("*", a.top, denominator(up)))), d: [...down, ...under.d] };
    }
    const [forA, forB] = [missing(b.d, a.d), missing(a.d, b.d)];
    const n = plus(times(a.n, productRing(forA, size)), times(b.n, productRing(forB, size)), x.op === "-" ? -1 : 1);
    return { n, top: bin(x.op, forA.length ? joined(bin("*", a.top, denominator(forA))) : a.top, forB.length ? joined(bin("*", b.top, denominator(forB))) : b.top), d: [...a.d, ...forA] };
  };
  const flip = (a: Frac): Frac | null => {
    const under = split(a.top);
    return under && { n: stretch(productRing(a.d, size), 1 / under.c), top: scaled(1 / under.c, denominator(a.d)), d: under.d };
  };
  /** 2 sin x (1 + cos x) as a number and a list of factors. */
  const split = (x: Expr): { c: number; d: Frac["d"] } | null => {
    if (!hasVariable(x)) { const v = evaluate(x, {}); return v ? { c: v, d: [] } : null; }
    if (x.t === "neg") { const a = split(x.a); return a && { ...a, c: -a.c }; }
    if (x.t === "bin" && x.op === "*") { const [a, b] = [split(x.a), split(x.b)]; return a && b && { c: a.c * b.c, d: [...a.d, ...b.d] }; }
    if (x.t === "bin" && x.op === "^" && !hasVariable(x.b)) {
      const n = evaluate(x.b, {});
      const a = split(x.a);
      return a && Number.isInteger(n) && n > 0 ? { c: a.c ** n, d: Array.from({ length: n }, () => a.d).flat() } : null;
    }
    const r = toRing(x, size, atom);
    if (!r || nothing(r)) return null;
    const c = asNumber(r);
    if (c !== null) return { c, d: [] };
    // sin x + sin x cos x = sin x (1 + cos x)
    const low = content(r);
    const letters = low.powers.flatMap((p, i) => Array.from({ length: p }, () => ({ ring: R.letter(i), expr: atoms[i] })));
    if (!letters.length && low.c === 1) return { c: 1, d: [{ ring: r, expr: x }] };
    const rest = divideRing(r, stretch(productRing(letters, size), low.c))!;
    const k = asNumber(rest);
    return { c: low.c * (k ?? 1), d: [...letters, ...(k === null ? [{ ring: rest, expr: fromRing(rest, atoms) }] : [])] };
  };
  return go(e);
}
