import { constant, total, scaled } from "../analysis/poly";
import { bin, call, evaluate, num, type Expr } from "../investigate/expr";
import { splitSquare } from "../steps/common";

/** A number that is a sum of a fraction and a few known ones: ln 2 − 1, e/2 − 1, 4 − ln 3, √3/2 − π/6. */
export function exactly(value: number, hints: readonly Expr[]): Expr | null {
  if (!Number.isFinite(value) || Math.abs(value) > 1e4) return null;
  const atoms = atomsOf(hints);
  const near = (x: number, denominators: readonly number[], limit: number) => {
    for (const d of denominators) {
      const n = Math.round(x * d);
      if (Math.abs(n) <= limit * d && Math.abs(x * d - n) < 3e-11 * d * (1 + Math.abs(value))) return n / d + 0;
    }
    return null;
  };
  const write = (parts: [number, Expr | null][]): Expr => {
    const terms = parts.filter(([k]) => k).map(([k, e]) => (!e ? constant(k) : over(k, e)));
    // the positive term is written first
    terms.sort((a, b) => Number(startsMinus(a)) - Number(startsMinus(b)));
    return total(terms);
  };
  for (const a of atoms) {
    for (const q of steps([1, 2, 3, 4, 6, 8, 9, 12], 40)) {
      const p = near(value - q * a.value, [1, 2, 3, 4, 6, 8, 9, 12, 16, 24], 400);
      if (p !== null) return write([[q, a.expr], [p, null]]);
    }
  }
  const small = steps([1, 2, 3, 4, 6], 12);
  for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) {
    for (const q of small) for (const r of small) {
      const p = near(value - q * atoms[i].value - r * atoms[j].value, [1, 2, 3, 4, 6, 8, 12], 60);
      if (p !== null) return write([[q, atoms[i].expr], [r, atoms[j].expr], [p, null]]);
    }
  }
  return null;
}

/** ±n/d, from the simplest. */
const known = new Map<string, number[]>();
function steps(denominators: readonly number[], limit: number): number[] {
  const key = `${denominators.join()}|${limit}`;
  let out = known.get(key);
  if (!out) {
    const seen = new Set<number>();
    out = [];
    for (const d of denominators) for (let n = 1; n <= limit; n++) {
      const x = n / d;
      if (seen.has(x)) continue;
      seen.add(x);
      out.push(x, -x);
    }
    known.set(key, out);
  }
  return out;
}
/** 3e/2 and not 1.5e */
function over(k: number, e: Expr): Expr {
  for (const d of [1, 2, 3, 4, 6, 8, 9, 12]) {
    const n = Math.round(Math.abs(k) * d);
    if (Math.abs(Math.abs(k) * d - n) > 1e-9) continue;
    const top = n === 1 ? e : bin("*", num(n), e);
    const out = d === 1 ? top : e.t === "call" && e.fn === "ln" ? bin("*", bin("/", num(n), num(d)), e) : bin("/", top, num(d));
    return k < 0 ? { t: "neg", a: out } : out;
  }
  return scaled(k, e);
}
const startsMinus = (e: Expr): boolean => e.t === "neg" || (e.t === "num" && e.v < 0) || (e.t === "bin" && (e.op === "*" || e.op === "/") && startsMinus(e.a));

function atomsOf(hints: readonly Expr[]): { expr: Expr; value: number }[] {
  const out = new Map<string, { expr: Expr; value: number }>();
  const add = (key: string, expr: Expr) => { if (!out.has(key) && out.size < 7) out.set(key, { expr, value: evaluate(expr, {}) }); };
  const E: Expr = { t: "const", name: "e" };
  const PI: Expr = { t: "const", name: "pi" };
  const root = (n: number) => { const [, m] = splitSquare(n); if (m > 1 && m < 200) add(`r${m}`, call("sqrt", num(m))); };
  const log = (x: number) => {
    // ln(6/5) is made of ln 2, ln 3 and ln 5
    for (let d = 1; d <= 60; d++) {
      const n = Math.round(x * d);
      if (n < 1 || Math.abs(x * d - n) > 1e-9 * d) continue;
      if (n < 1000) for (let [k, p] = [n * d, 2]; k > 1; p++) while (k % p === 0) { add(`l${p}`, call("ln", num(p))); k /= p; }
      return;
    }
  };
  const value = (e: Expr) => evaluate(e, {});
  const go = (e: Expr): void => {
    if (e.t === "const") add(e.name === "e" ? "e" : "π", e.name === "e" ? E : PI);
    else if (e.t === "neg") go(e.a);
    else if (e.t === "call") {
      e.args.forEach(go);
      const x = value(e.args[0]);
      if (e.fn === "ln" || e.fn === "log" || e.fn === "lg") log(x);
      else if (e.fn === "sqrt") for (const d of [1, 2, 3, 4, 5, 6]) { const n = x * d * d; if (Math.abs(n - Math.round(n)) < 1e-9 && n > 0) { root(Math.round(n)); break; } }
      else if (/^(sin|cos|tan|cot)$/.test(e.fn)) { root(2); root(3); }
    } else if (e.t === "bin") {
      if (e.op === "^") {
        const [b, k] = [value(e.a), value(e.b)];
        if (Math.abs(b - Math.E) < 1e-12) {
          const twice = Math.round(k * 2);
          if (Math.abs(k * 2 - twice) < 1e-9 && twice && Math.abs(twice) <= 12) add(`e${twice}`, twice === 2 ? E : twice === 1 ? call("sqrt", E) : twice > 0 ? bin("^", E, constant(twice / 2)) : twice === -2 ? bin("/", num(1), E) : bin("/", num(1), bin("^", E, constant(-twice / 2))));
          // e^(ln 2) is a number
          return twice && Math.abs(k * 2 - twice) < 1e-9 ? undefined : go(e.b);
        }
        if (Math.abs(k * 2 - Math.round(k * 2)) < 1e-9 && Math.abs(k - Math.round(k)) > 0.1 && Math.abs(b - Math.round(b)) < 1e-9 && b > 0) root(Math.round(b));
      }
      go(e.a);
      go(e.b);
    }
  };
  hints.forEach(go);
  if (out.has("π") && out.has("r3")) add("πr3", bin("*", call("sqrt", num(3)), PI));
  return [...out.values()];
}
