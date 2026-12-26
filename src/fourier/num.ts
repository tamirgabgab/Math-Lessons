import { Q, rat, toNumber, type Rat } from "../linalg/field";

/** Exact constants of Fourier series: sums of q·πᵖ·e^{u + vπ}, where q, u and v are fractions. */
export interface Mono { q: Rat; p: number; u: Rat; v: Rat }
export type Num = readonly Mono[];
const O = Q.zero;
export const r0 = (n: number, d = 1) => rat(BigInt(n), BigInt(d));
const key = (m: Mono) => `${m.p}|${m.u.n}/${m.u.d}|${m.v.n}/${m.v.d}`;

export const mono = (q: Rat, p = 0, u: Rat = O, v: Rat = O): Num => (Q.isZero(q) ? [] : [{ q, p, u, v }]);
export const int = (n: number): Num => mono(r0(n));
export const ZERO: Num = [];
export function add(...list: readonly Num[]): Num {
  const out = new Map<string, Mono>();
  for (const m of list.flat()) {
    const old = out.get(key(m));
    out.set(key(m), old ? { ...old, q: Q.add(old.q, m.q) } : m);
  }
  return [...out.values()].filter((m) => !Q.isZero(m.q));
}
export const mul = (a: Num, b: Num): Num => add(a.flatMap((x) => b.map((y) => ({ q: Q.mul(x.q, y.q), p: x.p + y.p, u: Q.add(x.u, y.u), v: Q.add(x.v, y.v) }))));
export const times = (q: Rat, a: Num): Num => mul(mono(q), a);
export const neg = (a: Num): Num => times(r0(-1), a);
export const sub = (a: Num, b: Num): Num => add(a, neg(b));
export const pow = (a: Num, k: number): Num => { let out = int(1); for (let i = 0; i < k; i++) out = mul(out, a); return out; };
/** 1/a, for a single term. */
export function inverse(a: Num): Num | null {
  if (a.length !== 1) return null;
  const [m] = a;
  return [{ q: Q.inv(m.q), p: -m.p, u: Q.neg(m.u), v: Q.neg(m.v) }];
}
export const isZero = (a: Num) => a.length === 0;
export const value = (a: Num): number => a.reduce((s, m) => s + toNumber(m.q) * Math.PI ** m.p * Math.exp(toNumber(m.u) + toNumber(m.v) * Math.PI), 0);
export const same = (a: Num, b: Num) => isZero(sub(a, b));

/** A number as a fraction with a small denominator. */
export function fractionOf(v: number, limit = 240): Rat | null {
  for (let d = 1; d <= limit; d++) { const n = Math.round(v * d); if (Math.abs(v * d - n) < 1e-9 * (1 + Math.abs(n))) return r0(n, d); }
  return null;
}
/** A decimal value as q·πᵖ, or null. */
export function recognise(v: number): Num | null {
  if (Math.abs(v) < 1e-12) return ZERO;
  for (const p of [0, 1, -1, 2, -2, 3]) { const q = fractionOf(v / Math.PI ** p, p ? 60 : 240); if (q) return mono(q, p); }
  // π − 1, 2 + π/2
  for (const d of [1, 2, 3, 4]) for (let n = -8; n <= 8; n++) { if (!n) continue; const q = fractionOf(v - (n * Math.PI) / d, 24); if (q) return add(mono(q), mono(r0(n, d), 1)); }
  return null;
}

// ---------- how it is written ----------

const power = (p: number) => (p === 0 ? "" : p === 1 ? "\\pi" : `\\pi^{${p}}`);
const size = (n: bigint) => (n < 0n ? -n : n);
function expo({ u, v }: Mono): string {
  if (Q.isZero(u) && Q.isZero(v)) return "";
  const part = (q: Rat, name: string) => {
    if (Q.isZero(q)) return "";
    const top = `${size(q.n) === 1n && name ? "" : size(q.n)}${name}`;
    return `${q.n < 0n ? "-" : ""}${q.d === 1n ? top : `\\frac{${top}}{${q.d}}`}`;
  };
  const [a, b] = [part(u, ""), part(v, "\\pi")];
  return `e^{${a}${a && b && !b.startsWith("-") ? "+" : ""}${b}}`;
}
/** One term without its sign. */
function termTex(m: Mono): string {
  const top = [power(Math.max(0, m.p)), expo(m)].join(" ").trim();
  const n = size(m.q.n);
  const upper = `${n === 1n && top ? "" : n}${top}`;
  const lower = `${m.q.d === 1n ? "" : m.q.d}${power(Math.max(0, -m.p))}`;
  return lower ? `\\frac{${upper}}{${lower}}` : upper;
}
const order = (a: Mono, b: Mono) => toNumber(b.v) - toNumber(a.v) || toNumber(b.u) - toNumber(a.u) || b.p - a.p;
/** A sum, beginning with a positive term when there is one. */
export function latex(a: Num): string {
  if (!a.length) return "0";
  const list = [...a].sort(order);
  const i = list.findIndex((m) => m.q.n > 0n);
  const all = i > 0 ? [list[i], ...list.slice(0, i), ...list.slice(i + 1)] : list;
  return all.map((m, j) => `${m.q.n < 0n ? "-" : j ? "+" : ""}${termTex(m)}`).join("");
}
export const bracketed = (a: Num) => (a.length > 1 || (a[0]?.q.n ?? 0n) < 0n ? `\\left(${latex(a)}\\right)` : latex(a));

const gcd = (a: bigint, b: bigint): bigint => { [a, b] = [size(a), size(b)]; while (b) [a, b] = [b, a % b]; return a; };
/** The fraction and the power of π that all the numbers share. Without them every number is whole. */
export function content(list: readonly Num[]): { q: Rat; p: number } {
  const all = list.flat();
  if (!all.length) return { q: Q.one, p: 0 };
  const d = all.reduce((l, m) => (l * m.q.d) / gcd(l, m.q.d), 1n);
  const n = all.reduce((g, m) => gcd(g, (m.q.n * d) / m.q.d), 0n) || 1n;
  return { q: rat(n, d), p: Math.min(...all.map((m) => m.p)) };
}
