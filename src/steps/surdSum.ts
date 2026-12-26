import { fraction, gcd, splitSquare } from "./common";

/** Exact sums of square roots: Σ (n/d)·√r. sin 15° is (√6 − √2)/4. */
export interface Part { n: number; d: number; r: number }
export type Surd = readonly Part[];
/** s·√root. The root is there only when it can't be written as a sum of simple roots: √(2 − √2)/2. */
export interface Value { s: Surd; root: Surd | null }

const part = (n: number, d: number, r: number): Part => { const g = gcd(n, d) || 1; return { n: ((d < 0 ? -1 : 1) * n) / g, d: Math.abs(d) / g, r }; };
export const rational = (n: number, d = 1): Surd => (n ? [part(n, d, 1)] : []);
export const rootOf = (n: number, d = 1): Surd => { if (!n) return []; const [k, m] = splitSquare(n * d); return [part(k, d, m)]; };
export const add = (a: Surd, b: Surd): Surd => {
  const out = [...a];
  for (const p of b) {
    const i = out.findIndex((q) => q.r === p.r);
    if (i < 0) out.push(p);
    else out[i] = part(out[i].n * p.d + p.n * out[i].d, out[i].d * p.d, p.r);
  }
  return out.filter((p) => p.n);
};
export const scale = (a: Surd, n: number, d = 1): Surd => (n ? a.map((p) => part(p.n * n, p.d * d, p.r)) : []);
export const minus = (a: Surd, b: Surd) => add(a, scale(b, -1));
export const mul = (a: Surd, b: Surd): Surd => a.flatMap((p) => b.map((q) => { const [k, m] = splitSquare(p.r * q.r); return part(p.n * q.n * k, p.d * q.d, m); })).reduce<Surd>((s, p) => add(s, [p]), []);
const firstPrime = (n: number) => { for (let p = 2; p * p <= n; p++) if (n % p === 0) return p; return n; };
/** 1/a, by multiplying by conjugates until the denominator has no roots. */
export function inverse(a: Surd): Surd {
  if (!a.length) throw new RangeError("division by zero");
  const root = a.find((p) => p.r > 1);
  if (!root) return rational(a[0].d, a[0].n);
  const p = firstPrime(root.r);
  const other = a.map((x) => (x.r % p === 0 ? { ...x, n: -x.n } : x));
  return mul(other, inverse(mul(a, other)));
}
export const divide = (a: Surd, b: Surd) => mul(a, inverse(b));
export const size = (a: Surd) => a.reduce((s, p) => s + (p.n / p.d) * Math.sqrt(p.r), 0);
export const sizeOf = (v: Value) => size(v.s) * (v.root ? Math.sqrt(size(v.root)) : 1);

/** √a as a sum of roots when that is possible, else as a root inside a root. null for a negative number. */
export function rootOfSum(a: Surd): Value | null {
  const x = size(a);
  if (x < -1e-12) return null;
  if (!a.length) return { s: [], root: null };
  if (a.length === 1 && a[0].r === 1) return { s: rootOf(a[0].n, a[0].d), root: null };
  if (a.length === 2 && a.some((p) => p.r === 1)) {
    const [q, w] = a[0].r === 1 ? a : [a[1], a[0]];
    // √(q ± w√r) = √((q + c)/2) ± √((q − c)/2), where c² = q² − w²r
    const c = fraction(Math.sqrt(Math.max(0, (q.n / q.d) ** 2 - (w.n / w.d) ** 2 * w.r)), 1000);
    if (c && Math.abs((c[0] / c[1]) ** 2 - ((q.n / q.d) ** 2 - (w.n / w.d) ** 2 * w.r)) < 1e-12) {
      const [up, low] = [1, -1].map((k) => part(q.n * c[1] + k * c[0] * q.d, 2 * q.d * c[1], 1));
      if (low.n >= 0) return { s: add(rootOf(up.n, up.d), scale(rootOf(low.n, low.d), w.n < 0 ? -1 : 1)), root: null };
    }
  }
  // whole numbers under the root: √(1/2 − √2/4) = √(2 − √2)/2
  const d = a.reduce((m, p) => (m * p.d) / gcd(m, p.d), 1);
  const [k, m] = splitSquare(d);
  const inside = scale(a, k * k * m * m);
  const [out] = [1].map(() => { const g = inside.reduce((s, p) => gcd(s, p.n), 0); return splitSquare(g)[0]; });
  return { s: rational(out, k * m), root: scale(inside, 1, out * out) };
}

const rootTex = (p: Part) => `${Math.abs(p.n) === 1 && p.r > 1 ? "" : Math.abs(p.n)}${p.r > 1 ? `\\sqrt{${p.r}}` : ""}`;
function sumTex(a: Surd): string {
  const order = [...a].sort((p, q) => Number(q.n > 0) - Number(p.n > 0) || (p.r === 1 ? -1 : q.r === 1 ? 1 : q.r - p.r));
  return order.map((p, i) => `${p.n < 0 ? "-" : i ? "+" : ""}${rootTex(p)}`).join("");
}
/** One fraction: (√6 − √2)/4. */
export function surdTex(a: Surd): string {
  if (!a.length) return "0";
  const d = a.reduce((m, p) => (m * p.d) / gcd(m, p.d), 1);
  const whole = scale(a, d);
  if (d === 1) return sumTex(whole);
  if (whole.length === 1) return `${whole[0].n < 0 ? "-" : ""}\\frac{${rootTex(whole[0])}}{${d}}`;
  return `\\frac{${sumTex(whole)}}{${d}}`;
}
export function valueTex({ s, root }: Value): string {
  if (!root || !s.length) return surdTex(s);
  const inside = `\\sqrt{${surdTex(root)}}`;
  if (s.length === 1 && s[0].r === 1) return `${s[0].n < 0 ? "-" : ""}${s[0].d === 1 ? `${Math.abs(s[0].n) === 1 ? "" : Math.abs(s[0].n)}${inside}` : `\\frac{${Math.abs(s[0].n) === 1 ? "" : Math.abs(s[0].n)}${inside}}{${s[0].d}}`}`;
  return s.length === 1 ? `${surdTex(s)}\\cdot ${inside}` : `\\left(${surdTex(s)}\\right)${inside}`;
}
/** In parentheses when it's a factor and it starts with a minus or has several terms. */
export const boxed = (t: string) => (/^-/.test(t) || (/[+-]/.test(t) && !/^\\(frac|sqrt)\{[^+]*$/.test(t) && !/^\\frac/.test(t)) ? `\\left(${t}\\right)` : t);

export const plain = (s: Surd): Value => ({ s, root: null });
/** null when the result has two different nested roots. */
export function addValues(a: Value, b: Value): Value | null {
  if (!a.s.length) return b;
  if (!b.s.length) return a;
  if (JSON.stringify(a.root) !== JSON.stringify(b.root)) return null;
  return { s: add(a.s, b.s), root: a.root };
}
export function mulValues(a: Value, b: Value): Value | null {
  if (!a.root || !b.root) return { s: mul(a.s, b.s), root: a.root ?? b.root };
  if (JSON.stringify(a.root) === JSON.stringify(b.root)) return plain(mul(mul(a.s, b.s), a.root));
  const both = rootOfSum(mul(a.root, b.root));
  return both && { s: mul(mul(a.s, b.s), both.s), root: both.root };
}
export const invertValue = (a: Value): Value => (a.root ? { s: inverse(mul(a.s, a.root)), root: a.root } : plain(inverse(a.s)));
