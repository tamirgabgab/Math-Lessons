import { constant, scaled, total } from "../analysis/poly";
import { bin, evaluate, num, type Expr } from "../investigate/expr";

/** Polynomials in several letters (or in several fixed expressions, such as sin x and cos x). The key of a term is its powers: "2,0". */
export type Ring = ReadonlyMap<string, number>;

const powers = (key: string) => key.split(",").map(Number);
const tidy = (m: Map<string, number>): Ring => {
  const size = Math.max(1, ...[...m.values()].map(Math.abs));
  for (const [k, c] of m) {
    if (Math.abs(c) < 1e-11 * size) m.delete(k);
    else if (Math.abs(c - Math.round(c)) < 1e-11 * size) m.set(k, Math.round(c));
  }
  return m;
};

export const ring = (n: number) => {
  const zeros = new Array<number>(n).fill(0);
  const key = zeros.join(",");
  return {
    constant: (c: number): Ring => tidy(new Map([[key, c]])),
    letter: (i: number, power = 1): Ring => new Map([[zeros.map((_, j) => (j === i ? power : 0)).join(","), 1]]),
  };
};

export function plus(a: Ring, b: Ring, k = 1): Ring {
  const out = new Map(a);
  for (const [key, c] of b) out.set(key, (out.get(key) ?? 0) + k * c);
  return tidy(out);
}
export function times(a: Ring, b: Ring): Ring {
  const out = new Map<string, number>();
  for (const [ka, ca] of a) {
    const pa = powers(ka);
    for (const [kb, cb] of b) {
      const k = powers(kb).map((p, i) => p + pa[i]).join(",");
      out.set(k, (out.get(k) ?? 0) + ca * cb);
    }
  }
  return tidy(out);
}
export const stretch = (a: Ring, k: number): Ring => tidy(new Map([...a].map(([key, c]) => [key, c * k])));
export const nothing = (a: Ring) => a.size === 0;
export const equalRings = (a: Ring, b: Ring) => nothing(plus(a, b, -1));
/** The number that a ring is, or null when it has letters. */
export const asNumber = (a: Ring): number | null => (a.size === 0 ? 0 : a.size === 1 && powers([...a.keys()][0]).every((p) => p === 0) ? [...a.values()][0] : null);
export const degreeIn = (a: Ring, i: number) => Math.max(0, ...[...a.keys()].map((k) => powers(k)[i]));
/** Every power of the letter i is even. */
export const evenIn = (a: Ring, i: number) => [...a.keys()].every((k) => powers(k)[i] % 2 === 0);
export const termsOfRing = (a: Ring) => [...a].map(([k, c]) => ({ powers: powers(k), c }));

/** a^n */
export function power(a: Ring, n: number, one: Ring): Ring {
  let out = one;
  for (let i = 0; i < n; i++) out = times(out, a);
  return out;
}

const compare = (a: number[], b: number[]) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
const leading = (a: Ring) => termsOfRing(a).reduce((m, t) => (compare(t.powers, m.powers) > 0 ? t : m));

/** a/b when it leaves no rest. */
export function divideRing(a: Ring, b: Ring): Ring | null {
  if (nothing(b)) return null;
  const top = leading(b);
  let rest = a;
  let out: Ring = new Map();
  for (let guard = 0; !nothing(rest); guard++) {
    const t = leading(rest);
    const p = t.powers.map((x, i) => x - top.powers[i]);
    if (guard > 200 || p.some((x) => x < 0)) return null;
    const q: Ring = new Map([[p.join(","), t.c / top.c]]);
    out = plus(out, q);
    rest = plus(rest, times(q, b), -1);
  }
  return out;
}

/** Replaces letter[i]² by `by`, as many times as it takes. */
export function replaceSquare(a: Ring, i: number, by: Ring): Ring {
  let out: Ring = new Map();
  for (const [k, c] of a) {
    const p = powers(k);
    const n = Math.floor(p[i] / 2);
    let t: Ring = new Map([[p.map((x, j) => (j === i ? x % 2 : x)).join(","), c]]);
    for (let j = 0; j < n; j++) t = times(t, by);
    out = plus(out, t);
  }
  return out;
}

/** Reads an expression. `atom` says what a part is, and null leaves it to the arithmetic. Null when something doesn't fit. */
export function toRing(e: Expr, n: number, atom: (e: Expr) => Ring | null): Ring | null {
  const R = ring(n);
  const go = (x: Expr): Ring | null => {
    const own = atom(x);
    if (own) return own;
    if (x.t === "num" || x.t === "const") return R.constant(evaluate(x, {}));
    if (x.t === "neg") { const a = go(x.a); return a && stretch(a, -1); }
    if (x.t === "call") { const v = evaluate(x, {}); return Number.isFinite(v) ? R.constant(v) : null; }
    if (x.t === "var") return null;
    const a = go(x.a);
    if (x.op === "^") {
      const p = evaluate(x.b, {});
      return a && Number.isInteger(p) && p >= 0 && p <= 12 ? power(a, p, R.constant(1)) : null;
    }
    const b = go(x.b);
    if (!a || !b) return null;
    if (x.op === "+") return plus(a, b);
    if (x.op === "-") return plus(a, b, -1);
    if (x.op === "*") return times(a, b);
    const c = asNumber(b);
    return c ? stretch(a, 1 / c) : null;
  };
  return go(e);
}

/** Written the way a student writes it: the high powers first, and a positive term in front when there is one. */
export function fromRing(a: Ring, atoms: readonly Expr[]): Expr {
  const all = termsOfRing(a).sort((x, y) => sum(y.powers) - sum(x.powers) || compare(y.powers, x.powers));
  const first = all.findIndex((t) => t.c > 0);
  if (first > 0 && all[0].c < 0) all.unshift(...all.splice(first, 1));
  return total(all.map((t) => {
    const parts = t.powers.flatMap((p, i) => (p ? [p === 1 ? atoms[i] : bin("^", atoms[i], num(p))] : []));
    return parts.length ? scaled(t.c, parts.reduce((x, y) => bin("*", x, y))) : constant(t.c);
  }));
}
const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);

/** c·xᵃyᵇ, when every term can be divided by it. */
export function content(a: Ring): { c: number; powers: number[] } {
  const ts = termsOfRing(a);
  const low = ts[0].powers.map((_, i) => Math.min(...ts.map((t) => t.powers[i])));
  const whole = ts.every((t) => Number.isInteger(t.c));
  const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x));
  return { c: whole ? ts.map((t) => t.c).reduce(gcd, 0) : 1, powers: low };
}
