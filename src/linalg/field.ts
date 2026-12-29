/** Exact arithmetic for linear algebra. Everything above works over any `Field`. */
export interface Field<T> {
  zero: T;
  one: T;
  add(a: T, b: T): T;
  mul(a: T, b: T): T;
  neg(a: T): T;
  inv(a: T): T;
  isZero(a: T): boolean;
  int(n: bigint): T;
  /** `factored` writes a polynomial as a product when it has nice roots. */
  tex(a: T, factored?: boolean): string;
  /** Number of elements, for a finite field. */
  size?: number;
  /** The roots of a polynomial that are in the field, each once. */
  roots?(p: readonly T[]): T[];
  /** A number to multiply by, that leaves whole numbers without a common divisor. */
  content?(list: readonly T[]): T;
  /** How easy it is to divide by the number by hand. Smaller is easier. */
  weight(a: T): number;
  /** The square root of -1, if there is one here. */
  i?: T;
}

export const sub = <T>(F: Field<T>, a: T, b: T) => F.add(a, F.neg(b));
export const div = <T>(F: Field<T>, a: T, b: T) => F.mul(a, F.inv(b));
export const same = <T>(F: Field<T>, a: T, b: T) => F.isZero(sub(F, a, b));

const abs = (a: bigint) => (a < 0n ? -a : a);
const gcd = (a: bigint, b: bigint): bigint => {
  [a, b] = [abs(a), abs(b)];
  while (b) [a, b] = [b, a % b];
  return a;
};

// ---------- the rational numbers ----------

export interface Rat { n: bigint; d: bigint }
export function rat(n: bigint, d = 1n): Rat {
  if (d === 0n) throw new Error("יש חילוק באפס");
  const g = (gcd(n, d) || 1n) * (d < 0n ? -1n : 1n);
  return { n: n / g, d: d / g };
}
export const toNumber = (a: Rat) => Number(a.n) / Number(a.d);
const lcmOf = (list: readonly Rat[]) => list.reduce((l, x) => (l / gcd(l, x.d)) * x.d, 1n);

export const Q: Field<Rat> = {
  zero: rat(0n),
  one: rat(1n),
  add: (a, b) => rat(a.n * b.d + b.n * a.d, a.d * b.d),
  mul: (a, b) => rat(a.n * b.n, a.d * b.d),
  neg: (a) => ({ n: -a.n, d: a.d }),
  inv: (a) => rat(a.d, a.n),
  isZero: (a) => a.n === 0n,
  int: (n) => rat(n),
  tex: (a) => (a.d === 1n ? String(a.n) : `${a.n < 0n ? "-" : ""}\\frac{${abs(a.n)}}{${a.d}}`),
  weight: (a) => (abs(a.n) === 1n && a.d === 1n ? 0 : a.d === 1n ? 1 + Math.min(Number(abs(a.n)), 1e6) / 1e7 : 2),
  content(list) {
    const l = lcmOf(list);
    const g = list.reduce((x, y) => gcd(x, (y.n * l) / y.d), 0n) || 1n;
    return rat(l, g);
  },
  roots(p) {
    const lead = lcmOf(p) / p[p.length - 1].d * p[p.length - 1].n;
    return pick(Q, p, p.map((c) => [toNumber(c), 0]), ([x, y]) => (Math.abs(y) > 1e-3 * (1 + Math.abs(x)) ? null : rat(BigInt(Math.round(x * Number(lead))), lead)));
  },
};

// ---------- complex numbers with rational parts ----------

export interface Gauss { re: Rat; im: Rat }
const gauss = (re: Rat, im: Rat): Gauss => ({ re, im });
export const Qi: Field<Gauss> = {
  zero: gauss(Q.zero, Q.zero),
  one: gauss(Q.one, Q.zero),
  i: gauss(Q.zero, Q.one),
  add: (a, b) => gauss(Q.add(a.re, b.re), Q.add(a.im, b.im)),
  mul: (a, b) => gauss(sub(Q, Q.mul(a.re, b.re), Q.mul(a.im, b.im)), Q.add(Q.mul(a.re, b.im), Q.mul(a.im, b.re))),
  neg: (a) => gauss(Q.neg(a.re), Q.neg(a.im)),
  inv(a) {
    const size = Q.add(Q.mul(a.re, a.re), Q.mul(a.im, a.im));
    return gauss(div(Q, a.re, size), Q.neg(div(Q, a.im, size)));
  },
  isZero: (a) => Q.isZero(a.re) && Q.isZero(a.im),
  int: (n) => gauss(rat(n), Q.zero),
  tex(a) {
    if (Q.isZero(a.im)) return Q.tex(a.re);
    const im = Q.tex(a.im).replace(/^(-?)1$/, "$1") + "i";
    return Q.isZero(a.re) ? im : `${Q.tex(a.re)}${im.startsWith("-") ? "" : "+"}${im}`;
  },
  weight: (a) => Q.isZero(a.im) ? Q.weight(a.re) : 1.5 + (Q.isZero(a.re) ? 0 : 0.2),
  content: (list) => gauss(Q.content!(list.flatMap((x) => [x.re, x.im]).filter((x) => x.n)), Q.zero),
  roots(p) {
    const l = lcmOf(p.flatMap((c) => [c.re, c.im]));
    const lead = Qi.mul(p[p.length - 1], Qi.int(l));
    const [lr, li] = [toNumber(lead.re), toNumber(lead.im)];
    return pick(Qi, p, p.map((c) => [toNumber(c.re), toNumber(c.im)]), ([x, y]) =>
      div(Qi, gauss(rat(BigInt(Math.round(x * lr - y * li))), rat(BigInt(Math.round(x * li + y * lr)))), lead));
  },
};

// ---------- the rational numbers with one square root ----------

/** a + b√d */
export interface Surd { a: Rat; b: Rat }
/** d is a whole number without square factors. For a negative d these are complex numbers. */
export function surds(d: bigint): Field<Surd> {
  const D = rat(d);
  const root = d === -1n ? "i" : d < 0n ? `\\sqrt{${-d}}i` : `\\sqrt{${d}}`;
  const F: Field<Surd> = {
    zero: { a: Q.zero, b: Q.zero },
    one: { a: Q.one, b: Q.zero },
    add: (x, y) => ({ a: Q.add(x.a, y.a), b: Q.add(x.b, y.b) }),
    mul: (x, y) => ({ a: Q.add(Q.mul(x.a, y.a), Q.mul(D, Q.mul(x.b, y.b))), b: Q.add(Q.mul(x.a, y.b), Q.mul(x.b, y.a)) }),
    neg: (x) => ({ a: Q.neg(x.a), b: Q.neg(x.b) }),
    inv(x) {
      const size = sub(Q, Q.mul(x.a, x.a), Q.mul(D, Q.mul(x.b, x.b)));
      return { a: div(Q, x.a, size), b: Q.neg(div(Q, x.b, size)) };
    },
    isZero: (x) => !x.a.n && !x.b.n,
    int: (n) => ({ a: rat(n), b: Q.zero }),
    weight: (x) => (x.b.n ? 5 : Q.weight(x.a)),
    content: (list) => ({ a: Q.content!(list.flatMap((x) => [x.a, x.b]).filter((x) => x.n)), b: Q.zero }),
    tex(x) {
      if (!x.b.n) return Q.tex(x.a);
      // 1/√5, not √5/5
      if (!x.a.n && d > 0n && x.b.d % d === 0n) return `${x.b.n < 0n ? "-" : ""}\\frac{${abs(x.b.n)}}{${times1(String(x.b.d / d), root)}}`;
      const l = lcmOf([x.a, x.b]);
      let [a, b] = [(x.a.n * l) / x.a.d, (x.b.n * l) / x.b.d];
      const minus = l > 1n && a <= 0n && b < 0n;
      if (minus) [a, b] = [-a, -b];
      const top = joinTerms([...(a ? [String(a)] : []), times1(String(b), root)]);
      if (l === 1n) return top;
      return `${minus ? "-" : ""}\\frac{${top}}{${l}}`;
    },
  };
  return F;
}

// ---------- the integers modulo a prime ----------

export const PRIMES = [2, 3, 5, 7, 11, 13];
export function Zp(p: number): Field<number> {
  const mod = (n: number) => ((n % p) + p) % p;
  return {
    zero: 0,
    one: 1,
    size: p,
    add: (a, b) => mod(a + b),
    mul: (a, b) => mod(a * b),
    neg: (a) => mod(-a),
    inv(a) {
      if (!a) throw new Error(`יש חילוק באפס: ב-ℤ${p} המספר ${p} הוא 0`);
      for (let x = 1; x < p; x++) if (mod(a * x) === 1) return x;
      throw new Error(`${p} אינו ראשוני`);
    },
    isZero: (a) => a === 0,
    int: (n) => Number(((n % BigInt(p)) + BigInt(p)) % BigInt(p)),
    tex: String,
    weight: (a) => (a === 1 ? 0 : 1),
    roots: (q) => Array.from({ length: p }, (_, x) => x).filter((x) => mod(q.reduceRight((s, c) => mod(s * x + c), 0)) === 0),
  };
}

// ---------- polynomials (coefficients from low to high, no zeros at the end) ----------

export type Poly<T> = readonly T[];
const trim = <T>(F: Field<T>, p: readonly T[]): Poly<T> => {
  let n = p.length;
  while (n && F.isZero(p[n - 1])) n--;
  return p.slice(0, n);
};
export const polyAdd = <T>(F: Field<T>, a: Poly<T>, b: Poly<T>) => trim(F, Array.from({ length: Math.max(a.length, b.length) }, (_, i) => F.add(a[i] ?? F.zero, b[i] ?? F.zero)));
export const polyScale = <T>(F: Field<T>, a: Poly<T>, k: T) => trim(F, a.map((c) => F.mul(c, k)));
export function polyMul<T>(F: Field<T>, a: Poly<T>, b: Poly<T>): Poly<T> {
  if (!a.length || !b.length) return [];
  const out = Array.from({ length: a.length + b.length - 1 }, () => F.zero);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] = F.add(out[i + j], F.mul(x, y)))));
  return trim(F, out);
}
export function polyDivide<T>(F: Field<T>, a: Poly<T>, b: Poly<T>): [Poly<T>, Poly<T>] {
  const rest = [...a];
  const out: T[] = [];
  const lead = F.inv(b[b.length - 1]);
  for (let i = a.length - b.length; i >= 0; i--) {
    const k = F.mul(rest[i + b.length - 1], lead);
    out[i] = k;
    b.forEach((c, j) => (rest[i + j] = sub(F, rest[i + j], F.mul(k, c))));
  }
  return [trim(F, out), trim(F, rest.slice(0, b.length - 1))];
}
const monic = <T>(F: Field<T>, p: Poly<T>) => (p.length ? polyScale(F, p, F.inv(p[p.length - 1])) : p);
export function polyGcd<T>(F: Field<T>, a: Poly<T>, b: Poly<T>): Poly<T> {
  while (b.length) [a, b] = [b, polyDivide(F, a, b)[1]];
  return monic(F, a);
}
/** p(x₀ + t) as a polynomial in t. */
export const polyShift = <T>(F: Field<T>, p: Poly<T>, x0: T): Poly<T> => p.reduceRight<Poly<T>>((out, c) => polyAdd(F, polyMul(F, out, [x0, F.one]), F.isZero(c) ? [] : [c]), []);
export const evaluate = <T>(F: Field<T>, p: Poly<T>, x: T) => p.reduceRight((s, c) => F.add(F.mul(s, x), c), F.zero);
const derivative = <T>(F: Field<T>, p: Poly<T>) => trim(F, p.slice(1).map((c, i) => F.mul(c, F.int(BigInt(i + 1)))));

type C = [number, number];
const times = ([a, b]: C, [c, d]: C): C => [a * c - b * d, a * d + b * c];
/** All complex roots at once (Durand–Kerner). The polynomial has no double roots. */
export function numericRoots(p: C[]): C[] {
  const n = p.length - 1;
  const [lr, li] = p[n];
  const s = lr * lr + li * li;
  const q = p.map((c) => times(c, [lr / s, -li / s]));
  const radius = 1 + Math.max(...q.slice(0, n).map(([x, y]) => Math.hypot(x, y)));
  let z = Array.from({ length: n }, (_, k): C => [radius * 0.7 * Math.cos((2 * Math.PI * k) / n + 0.4), radius * 0.7 * Math.sin((2 * Math.PI * k) / n + 0.4)]);
  for (let step = 0; step < 400; step++) {
    let moved = 0;
    z = z.map((x, k) => {
      const top = q.reduceRight<C>((v, c) => { const t = times(v, x); return [t[0] + c[0], t[1] + c[1]]; }, [0, 0]);
      const bottom = z.reduce<C>((v, y, j) => (j === k ? v : times(v, [x[0] - y[0], x[1] - y[1]])), [1, 0]);
      const m = bottom[0] ** 2 + bottom[1] ** 2 || 1e-300;
      const d = times(top, [bottom[0] / m, -bottom[1] / m]);
      moved = Math.max(moved, Math.hypot(...d));
      return [x[0] - d[0], x[1] - d[1]];
    });
    if (moved < 1e-14 * radius) break;
  }
  return z;
}
/** A root in the field, times the leading coefficient, is a whole number: so it is found by rounding, and then checked exactly. */
function pick<T>(F: Field<T>, p: Poly<T>, values: C[], exact: (z: C) => T | null): T[] {
  const out: T[] = [];
  for (const z of numericRoots(values)) {
    const x = exact(z);
    if (x !== null && F.isZero(evaluate(F, p, x)) && !out.some((y) => same(F, x, y))) out.push(x);
  }
  return out;
}

/** Every polynomial of the list as roots in the field, and what is left without such roots. */
export function rootsOf<T>(F: Field<T>, p: Poly<T>): { roots: T[]; rest: Poly<T> } {
  if (p.length < 2) return { roots: [], rest: [F.one] };
  let rest = monic(F, polyDivide(F, p, polyGcd(F, p, derivative(F, p)))[0]);
  const roots = rest.length === 2 ? [F.neg(rest[0])] : (F.roots?.(rest) ?? []);
  for (const x of roots) rest = polyDivide(F, rest, [F.neg(x), F.one])[0];
  return { roots, rest };
}

/** How many real roots, by Sturm's theorem; and their approximate values. */
export function realRoots(p: Poly<Rat>): number[] {
  const chain: Poly<Rat>[] = [p, derivative(Q, p)];
  while (chain[chain.length - 1].length > 1) {
    const r = polyDivide(Q, chain[chain.length - 2], chain[chain.length - 1])[1];
    if (!r.length) break;
    chain.push(polyScale(Q, r, rat(-1n)));
  }
  const changes = (x: Rat) => {
    const signs = chain.map((c) => evaluate(Q, c, x).n).filter((v) => v !== 0n).map((v) => v > 0n);
    return signs.filter((s, i) => i && s !== signs[i - 1]).length;
  };
  const top = p.reduce((m, c) => Math.max(m, Math.abs(toNumber(c) / toNumber(p[p.length - 1]))), 0) + 1;
  const bound = BigInt(Math.ceil(top));
  const find = (lo: Rat, hi: Rat): number[] => {
    const n = changes(lo) - changes(hi);
    if (!n) return [];
    if (n === 1 && toNumber(hi) - toNumber(lo) < 1e-9) return [toNumber(hi)];
    const mid = rat(lo.n * hi.d + hi.n * lo.d, 2n * lo.d * hi.d);
    return [...find(lo, mid), ...find(mid, hi)];
  };
  return find(rat(-bound), rat(bound));
}

// ---------- writing ----------

/** Is there a + or − outside brackets, after the first sign? Then it needs brackets in a product. */
export function compound(tex: string): boolean {
  let depth = 0;
  for (let i = 0; i < tex.length; i++) {
    if ("{(".includes(tex[i])) depth++;
    else if ("})".includes(tex[i])) depth--;
    else if (i && !depth && (tex[i] === "+" || tex[i] === "-")) return true;
  }
  return false;
}
export const wrap = (tex: string) => (compound(tex) || tex.startsWith("-") ? `\\left(${tex}\\right)` : tex);
/** k·name, without 1 and with brackets where they are needed. */
export const times1 = (k: string, name: string) => (!name ? k : k === "1" ? name : k === "-1" ? `-${name}` : compound(k) ? `\\left(${k}\\right)${name}` : `${k}${name}`);
/** Terms with their own signs → a sum. */
export const joinTerms = (terms: readonly string[]) => terms.map((t, i) => (i && !t.startsWith("-") ? `+${t}` : t)).join("") || "0";
/** Σ kᵢ·nameᵢ */
export const combination = <T>(F: Field<T>, ks: readonly T[], names: readonly string[]) => joinTerms(ks.flatMap((k, i) => (F.isZero(k) ? [] : [times1(F.tex(k), names[i])])));

function polyTex<T>(F: Field<T>, p: Poly<T>, v: string, factored = false): string {
  const power = (k: number) => (k === 0 ? "" : k === 1 ? v : `${v}^{${k}}`);
  const plain = (q: Poly<T>) => joinTerms(q.flatMap((c, k) => (F.isZero(c) ? [] : [times1(F.tex(c), power(k)) || "1"])).reverse());
  if (!factored || p.length < 3) return plain(p);
  const { roots } = rootsOf(F, p);
  let rest = p;
  let out = "";
  for (const x of [...roots].sort((a, b) => Number(F.isZero(b)) - Number(F.isZero(a)))) {
    const factor = [F.neg(x), F.one];
    let k = 0;
    for (;;) {
      const [q, r] = polyDivide(F, rest, factor);
      if (r.length) break;
      rest = q;
      k++;
    }
    const base = F.isZero(x) ? v : `(${plain(factor)})`;
    out += k > 1 ? `${base}^{${k}}` : base;
  }
  if (!out) return plain(p);
  if (rest.length < 2) return times1(plain(rest), out);
  // −(λ−1)(λ²+λ+1): the minus goes before the product
  const lead = F.tex(rest[rest.length - 1]);
  const minus = lead.startsWith("-") && !compound(lead);
  return `${minus ? "-" : ""}${out}(${plain(minus ? polyScale(F, rest, F.neg(F.one)) : rest)})`;
}

// ---------- expressions with a parameter ----------

export interface Frac<T> { n: Poly<T>; d: Poly<T> }

/** Quotients of polynomials in one letter. */
export function fractions<T>(F: Field<T>, letter: string): Field<Frac<T>> {
  const make = (n: Poly<T>, d: Poly<T>): Frac<T> => {
    if (!d.length) throw new Error("יש חילוק באפס");
    if (!n.length) return { n, d: [F.one] };
    if (d.length > 1) {
      const g = polyGcd(F, n, d);
      if (g.length > 1) [n, d] = [polyDivide(F, n, g)[0], polyDivide(F, d, g)[0]];
    }
    const k = F.inv(d[d.length - 1]);
    return { n: polyScale(F, n, k), d: polyScale(F, d, k) };
  };
  const one = [F.one];
  return {
    zero: { n: [], d: one },
    one: { n: one, d: one },
    ...(F.i !== undefined ? { i: { n: [F.i], d: one } } : {}),
    add: (a, b) => make(polyAdd(F, polyMul(F, a.n, b.d), polyMul(F, b.n, a.d)), polyMul(F, a.d, b.d)),
    mul: (a, b) => make(polyMul(F, a.n, b.n), polyMul(F, a.d, b.d)),
    neg: (a) => ({ n: a.n.map(F.neg), d: a.d }),
    inv: (a) => make(a.d, a.n),
    isZero: (a) => !a.n.length,
    int: (n) => ({ n: trim(F, [F.int(n)]), d: one }),
    weight: (a) => (a.d.length > 1 ? 40 : 0) + (a.n.length > 1 ? 10 * a.n.length : F.weight(a.n[0] ?? F.zero)),
    tex(a, factored) {
      if (!a.n.length) return "0";
      if (a.d.length === 1 && a.n.length === 1) return F.tex(a.n[0]);
      // (a+1)/(2a), not (a/2+1/2)/a
      const content = (p: Poly<T>) => F.content?.(p.filter((c) => !F.isZero(c))) ?? F.one;
      const [sn, sd] = [content(a.n), content(a.d)];
      const k = div(F, sd, sn);
      const by = F.content?.([k]) ?? F.one; // k in whole numbers is ±above/below, and this is below/above
      const { above, below } = parts(F, by);
      const n = polyScale(F, a.n, F.mul(F.mul(sn, F.mul(k, by)), below));
      const d = polyScale(F, a.d, F.mul(sd, above));
      if (d.length === 1) {
        const c = F.tex(d[0]);
        if (c === "1") return polyTex(F, n, letter, factored);
        // a polynomial with fractions: term by term, unless it is a product
        if (!factored) return polyTex(F, a.n, letter);
        return fractionTex(polyTex(F, n, letter, true), c);
      }
      return fractionTex(polyTex(F, n, letter, true), polyTex(F, d, letter, true));
    },
  };
}
function fractionTex(top: string, bottom: string): string {
  const minus = top.startsWith("-") && !compound(top);
  return `${minus ? "-" : ""}\\frac{${minus ? top.slice(1) : top}}{${bottom}}`;
}
/** x = above/below in whole numbers, where x is a positive rational number. */
function parts<T>(F: Field<T>, x: T): { above: T; below: T } {
  const real = (x as { re?: Rat }).re ?? (x as unknown as Rat);
  return typeof real === "object" && typeof real.d === "bigint" ? { above: F.int(real.n), below: F.int(real.d) } : { above: x, below: F.one };
}

export const letterOf = <T>(F: Field<T>): Frac<T> => ({ n: [F.zero, F.one], d: [F.one] });

/** Thrown when an element of `quotient` turns out to be neither zero nor invertible: the condition splits in two. */
export class Split<T> extends Error {
  constructor(readonly factor: Poly<T>) {
    super("split");
  }
}
/** The numbers of the field together with a root of p, which is written with its letter. */
export function quotient<T>(F: Field<T>, p: Poly<T>, letter: string): Field<Poly<T>> {
  const mod = (a: Poly<T>) => (a.length < p.length ? a : polyDivide(F, a, p)[1]);
  return {
    zero: [],
    one: [F.one],
    add: (a, b) => polyAdd(F, a, b),
    mul: (a, b) => mod(polyMul(F, a, b)),
    neg: (a) => a.map(F.neg),
    inv(a) {
      if (!a.length) throw new Error("יש חילוק באפס");
      let [r0, r1, t0, t1]: Poly<T>[] = [p, a, [], [F.one]];
      while (r1.length) {
        const [q, r] = polyDivide(F, r0, r1);
        [r0, r1, t0, t1] = [r1, r, t1, polyAdd(F, t0, polyScale(F, polyMul(F, q, t1), F.neg(F.one)))];
      }
      if (r0.length > 1) throw new Split(monic(F, r0));
      return mod(polyScale(F, t0, F.inv(r0[0])));
    },
    isZero: (a) => !a.length,
    int: (n) => trim(F, [F.int(n)]),
    weight: (a) => (a.length > 1 ? 10 * a.length : F.weight(a[0] ?? F.zero)),
    tex: (a) => (a.length ? polyTex(F, a, letter) : "0"),
  };
}
/** The value of an expression at the root that `quotient` adds. */
export const inQuotient = <T>(F: Field<T>, p: Poly<T>, letter: string) => (x: Frac<T>): Poly<T> => {
  const R = quotient(F, p, letter);
  const mod = (a: Poly<T>) => R.mul(a, R.one);
  return R.mul(mod(x.n), R.inv(mod(x.d)));
};
