import { Q, toNumber, type Rat } from "../linalg/field";
import { NoWay } from "../steps/common";
import * as N from "./num";
import type { Num } from "./num";
import type { Piece } from "./read";

/**
 * A coefficient as a function of n: a sum of num · nᵏ · cos(nπρ) or sin(nπρ), over n² + d or over nothing.
 * Everything that depends on n stays exact, so (−1)ⁿ comes from cos nπ and not from guessing.
 */
export interface Den { /** a·n² + b */ a: Num; b: Num }
export interface Term { num: Num; n: number; den: Den | null; fn: "cos" | "sin"; rho: Rat }
export type Coef = readonly Term[];
type Fn = "cos" | "sin";

const TWO = N.r0(2);
/** cos(nπρ) with ρ between 0 and 1, and the sign that comes out. A sine of nπ is zero. */
export function tidy(t: Term): Term | null {
  let rho = t.rho;
  let num = t.num;
  if (rho.n < 0n) { rho = Q.neg(rho); if (t.fn === "sin") num = N.neg(num); }
  while (toNumber(rho) >= 2) rho = Q.add(rho, N.r0(-2));
  if (toNumber(rho) > 1) { rho = Q.add(TWO, Q.neg(rho)); if (t.fn === "sin") num = N.neg(num); }
  if (N.isZero(num) || (t.fn === "sin" && (rho.n === 0n || (rho.n === 1n && rho.d === 1n)))) return null;
  return { ...t, num, rho };
}
const denKey = (d: Den | null) => (d ? `${N.latex(d.a)};${N.latex(d.b)}` : "");
export function joined(list: readonly Term[]): Coef {
  const out: Term[] = [];
  for (const raw of list) {
    const t = tidy(raw);
    if (!t) continue;
    const old = out.findIndex((o) => o.n === t.n && o.fn === t.fn && o.rho.n === t.rho.n && o.rho.d === t.rho.d && denKey(o.den) === denKey(t.den));
    if (old < 0) out.push(t);
    else out[old] = { ...out[old], num: N.add(out[old].num, t.num) };
  }
  return out.filter((t) => !N.isZero(t.num));
}
export const scale = (c: Coef, k: Num): Coef => joined(c.map((t) => ({ ...t, num: N.mul(k, t.num) })));
export function coefAt(c: Coef, n: number): number {
  return c.reduce((s, t) => {
    const a = n * Math.PI * toNumber(t.rho);
    const d = t.den ? N.value(t.den.a) * n * n + N.value(t.den.b) : 1;
    return s + (N.value(t.num) * n ** t.n * (t.fn === "cos" ? Math.cos(a) : Math.sin(a))) / d;
  }, 0);
}

/** sin and cos of mπ for a fraction m, when the value is a fraction too. */
export function waveAt(fn: Fn, m: Rat): Rat {
  const v = (fn === "cos" ? Math.cos : Math.sin)(toNumber(m) * Math.PI);
  const q = N.fractionOf(v, 2);
  if (!q) throw new NoWay("הערך של הסינוס או הקוסינוס בקצה הקטע הוא לא מספר פשוט, והכלי לא עובד איתו");
  return q;
}
/** ρ = c·/L as a fraction. */
export function ratio(c: Num, L: Num): Rat {
  if (N.isZero(c)) return Q.zero;
  const r = N.mul(c, N.inverse(L)!);
  if (r.length !== 1 || r[0].p || r[0].u.n || r[0].v.n) throw new NoWay("היחס בין נקודת המעבר לחצי המחזור צריך להיות שבר, למשל נקודת מעבר π/2 במחזור 2π");
  return r[0].q;
}
const expAt = (a: Rat, c: Num): Num => {
  const e = N.times(a, c);
  let [u, v] = [Q.zero, Q.zero];
  for (const m of e) { if (m.p === 0) u = m.q; else if (m.p === 1) v = m.q; else throw new NoWay("המעריך בקצה הקטע מסובך מדי"); }
  return N.mono(Q.one, 0, u, v);
};
/** L/π to a power, and 1/n to the same power: 1/ω = L/(nπ). */
const inOmega = (L: Num, k: number): Num => N.pow(N.mul(L, N.mono(Q.one, -1)), k);

/** ∫ f(x)·fn(nπx/L) dx over the pieces, as a function of n. Nothing is divided yet. */
export function integral(pieces: readonly Piece[], L: Num, fn: Fn): Coef {
  const out: Term[] = [];
  const cos = fn === "cos";
  for (const p of pieces) for (const t of p.terms) for (const [end, sign] of [[p.to, 1], [p.from, -1]] as const) {
    const rho = ratio(end, L);
    const s = N.r0(sign);
    if (!t.w && !t.a.n) {
      // tabular integration by parts: each step differentiates xᵏ and integrates the wave
      let c = N.times(s, t.c);
      for (let j = 0; j <= t.k; j++) {
        const [wave, up]: readonly [Fn, number] = cos ? ([["sin", 1], ["cos", 1], ["sin", -1], ["cos", -1]] as const)[j % 4] : ([["cos", -1], ["sin", 1], ["cos", 1], ["sin", -1]] as const)[j % 4];
        out.push({ num: N.times(N.r0(up), N.mul(N.mul(c, N.pow(end, t.k - j)), inOmega(L, j + 1))), n: -(j + 1), den: null, fn: wave, rho });
        c = N.times(N.r0(t.k - j), c);
      }
      continue;
    }
    if (t.k) throw new NoWay("מכפלה של x ב-e^x או בסינוס לא נמצאת בכלי הזה. אפשר חזקות של x, או e^{ax}, או sin ו-cos");
    const lp = inOmega(L, 1);
    if (!t.w) {
      // e^{ax}(a·cos ωx + ω·sin ωx)/(a² + ω²), and the denominator is multiplied by (L/π)²
      const e = N.mul(N.times(s, t.c), expAt(t.a, end));
      const al = N.times(t.a, lp);
      const den = clear({ a: N.int(1), b: N.mul(al, al) });
      const f = N.mul(N.mul(e, lp), den.by);
      out.push({ num: N.mul(f, al), n: 0, den: den.den, fn, rho });
      out.push({ num: cos ? f : N.neg(f), n: 1, den: den.den, fn: cos ? "sin" : "cos", rho });
      continue;
    }
    if (t.a.n) throw new NoWay("מכפלה של e^x בסינוס או בקוסינוס לא נמצאת בכלי הזה");
    // the wave of the function: b = mπ/L
    const m = ratio(N.mul(t.b, L), N.mono(Q.one, 1));
    const mr = Q.mul(m, rho);
    const [sb, cb] = [waveAt("sin", mr), waveAt("cos", mr)];
    const den = clear({ a: N.int(1), b: N.mono(Q.neg(Q.mul(m, m))) });
    const f = N.mul(N.mul(N.times(s, t.c), lp), den.by);
    const put = (q: Rat, n: number, wave: Fn) => out.push({ num: N.times(q, f), n, den: den.den, fn: wave, rho });
    if (t.w === "sin" && cos) { put(Q.mul(m, cb), 0, "cos"); put(sb, 1, "sin"); }
    if (t.w === "cos" && cos) { put(cb, 1, "sin"); put(Q.neg(Q.mul(m, sb)), 0, "cos"); }
    if (t.w === "sin" && !cos) { put(Q.mul(m, cb), 0, "sin"); put(Q.neg(sb), 1, "cos"); }
    if (t.w === "cos" && !cos) { put(Q.neg(cb), 1, "cos"); put(Q.neg(Q.mul(m, sb)), 0, "sin"); }
  }
  return joined(out);
}
/** a·n² + b with whole numbers, and what the numerator is multiplied by. */
function clear(d: Den): { den: Den; by: Num } {
  const { q, p } = N.content([d.a, d.b]);
  const by = N.mono(Q.inv(q), -p);
  return { den: { a: N.mul(d.a, by), b: N.mul(d.b, by) }, by };
}

/** The value of one piece at a point, also at its ends. */
export function valueAt(p: Piece, x: Num): Num {
  return N.add(...p.terms.map((t) => N.mul(N.mul(t.c, N.pow(x, t.k)), N.mul(expAt(t.a, x), t.w ? N.mono(waveAt(t.w, ratio(N.mul(t.b, x), N.mono(Q.one, 1)))) : N.int(1)))));
}
/** ∫ of the pieces themselves. */
export function area(pieces: readonly Piece[]): Num {
  let sum: Num = N.ZERO;
  for (const p of pieces) for (const t of p.terms) {
    if (t.a.n && t.w) throw new NoWay("את האינטגרל הזה הכלי לא יודע לחשב במדויק");
    const plain = !t.w && !t.a.n;
    // xᵏ is differentiated and the other factor is integrated, until nothing is left
    let [c, w, front]: [number, Fn | "", Num] = plain ? [0, "", N.int(1)] : [1, t.w, N.int(1)];
    const by = plain ? N.ZERO : t.w ? N.inverse(t.b)! : N.mono(Q.inv(t.a));
    for (let j = 0; j <= (plain ? 0 : t.k); j++) {
      if (!plain) { front = N.mul(front, by); if (w === "sin") [w, front] = ["cos", N.neg(front)]; else if (w === "cos") w = "sin"; }
      const part = { c: plain ? N.times(N.r0(1, t.k + 1), t.c) : N.times(N.r0(c), N.mul(front, t.c)), k: plain ? t.k + 1 : t.k - j, a: t.a, w, b: t.b };
      sum = N.add(sum, valueAt({ ...p, terms: [part] }, p.to), N.neg(valueAt({ ...p, terms: [part] }, p.from)));
      c = -c * (t.k - j);
    }
  }
  return sum;
}
/** The whole numbers n with the same wave as one in the function: there the coefficient is calculated by itself. */
export const specials = (pieces: readonly Piece[], L: Num): number[] => {
  const out = new Set<number>();
  for (const p of pieces) for (const t of p.terms) if (t.w) { const m = ratio(N.mul(t.b, L), N.mono(Q.one, 1)); if (m.d === 1n) out.add(Math.abs(Number(m.n))); }
  return [...out].sort((a, b) => a - b);
};

// ---------- how a coefficient is written ----------

/** n, nπ, 2n, nπ/2: the number that x is multiplied by. */
export function omegaTex(L: Num, n: string): string {
  const w = N.inverse(inOmega(L, 1))!;
  const [{ q, p }] = w;
  const top = `${q.n === 1n ? "" : /^\d/.test(n) ? `${q.n}\\cdot ` : q.n}${n === "1" && (p || q.n !== 1n) ? "" : n}${p === 1 ? "\\pi " : p > 1 ? `\\pi^{${p}}` : ""}`;
  const low = `${q.d === 1n ? "" : q.d}${p < 0 ? (p === -1 ? "\\pi" : `\\pi^{${-p}}`) : ""}`;
  return low ? `\\frac{${top.replace(/\\cdot $/, "")}}{${low}}` : top.replace(/\\cdot $/, "");
}
/** m·name·tail as one fraction: n²π²kt/4. */
export function product([{ q, p }]: Num, name: string, tail: string): string {
  const pi = (k: number) => (k <= 0 ? "" : k === 1 ? "\\pi " : `\\pi^{${k}}`);
  const rest = `${name}${pi(p)}${tail}`;
  const top = `${q.n === 1n && rest ? "" : q.n}${rest}`.trim();
  const low = `${q.d === 1n ? "" : q.d}${pi(-p)}`.trim();
  return low ? `\\frac{${top}}{${low}}` : top;
}
/** nπx/L with a number instead of n, already reduced: 2x, 3πx/2. */
export const anglesTex = (L: Num, n: number) => product(N.times(N.r0(n), N.inverse(inOmega(L, 1))!), "", "x");
export const waveTex = (fn: Fn, L: Num, n = "n") => { const w = omegaTex(L, n); return w.startsWith("\\frac{") ? `\\${fn}${w.replace(/\}\{/, "x}{")}` : `\\${fn}${w.length > 1 ? `\\left(${w}x\\right)` : ` ${w}x`}`; };
const trig = (t: Term): string => {
  const { n, d } = t.rho;
  if (n === 0n) return "";
  if (n === 1n && d === 1n) return "(-1)^{n}";
  return `\\${t.fn}\\frac{${n === 1n ? "" : n}n\\pi}{${d}}`;
};
export const nPower = (k: number) => (k === 0 ? "" : k === 1 ? "n" : `n^{${k}}`);
export function denTex(d: Den): string {
  const a = `${N.latex(d.a) === "1" ? "" : N.latex(d.a)}n^{2}`;
  const b = N.latex(d.b);
  return `${a}${b.startsWith("-") ? "" : "+"}${b}`;
}
/** Σ as one fraction for every power of n and every denominator. */
export function coefTex(c: Coef): string {
  if (!c.length) return "0";
  const groups: Term[][] = [];
  for (const t of c) { const g = groups.find(([o]) => o.n === t.n && denKey(o.den) === denKey(t.den)); if (g) g.push(t); else groups.push([t]); }
  return groups.sort((a, b) => b[0].n - a[0].n).map((g, i) => {
    let { sign, body } = groupTex(g);
    if (sign < 0) return `-${body}`;
    return `${i ? "+" : ""}${body}`;
  }).join("");
}
function groupTex(g: readonly Term[]): { sign: number; body: string } {
  const { q, p } = N.content(g.map((t) => t.num));
  const by = N.mono(Q.inv(q), -p);
  let parts = g.map((t) => ({ num: N.mul(t.num, by), trig: trig(t) }));
  let sign = 1;
  if (parts.length === 1) {
    const [only] = parts;
    const lead = N.latex(only.num);
    if (lead.startsWith("-")) {
      parts = [{ ...only, num: N.neg(only.num) }];
      // −(−1)ⁿ is (−1)ⁿ⁺¹
      if (only.trig === "(-1)^{n}") parts[0].trig = "(-1)^{n+1}"; else sign = -1;
    }
  } else {
    parts = [...parts].sort((a, b) => a.trig.length - b.trig.length);
    if (parts.every((x) => N.latex(x.num).startsWith("-"))) { sign = -1; parts = parts.map((x) => ({ ...x, num: N.neg(x.num) })); }
    const first = parts.findIndex((x) => !N.latex(x.num).startsWith("-"));
    if (first > 0) parts.unshift(...parts.splice(first, 1));
  }
  const [{ n, den }] = g;
  const factor = (x: { num: Num; trig: string }) => { const s = N.latex(x.num); return !x.trig ? s : s === "1" ? x.trig : s === "-1" ? `-${x.trig}` : `${x.num.length > 1 ? `\\left(${s}\\right)` : s}${x.trig}`; };
  const inside = parts.map(factor).reduce((s, x) => (s ? `${s}${x.startsWith("-") ? "" : "+"}${x}` : x), "");
  const top = q.n < 0n ? -q.n : q.n;
  const front = `${top === 1n ? "" : top}${p > 0 ? (p === 1 ? "\\pi " : `\\pi^{${p}}`) : ""}${n > 0 ? nPower(n) : ""}`;
  const sum = parts.length > 1 || (parts[0].num.length > 1 && !parts[0].trig);
  const upper = !front ? inside : inside === "1" ? front : `${front}${sum ? `\\left(${inside}\\right)` : `${/\d$/.test(front) && /^\d/.test(inside) ? "\\cdot " : ""}${inside}`}`;
  const lower = [q.d === 1n ? "" : String(q.d), p < 0 ? (p === -1 ? "\\pi " : `\\pi^{${-p}}`) : "", n < 0 ? nPower(-n) : "", den ? denTex(den) : ""];
  const others = lower.slice(0, 3).join("");
  const down = den ? (others ? `${others}\\left(${lower[3]}\\right)` : lower[3]) : others;
  return { sign, body: down ? `\\frac{${upper}}{${down}}` : upper };
}

// ---------- the values for even and odd n ----------

export interface Residue { mod: number; r: number; value: Num }
/** The number of values of n after which the waves repeat, or 0 when some value isn't a fraction. */
export function periodOf(c: Coef): number {
  const d = c.reduce((l, t) => { const m = Number(t.rho.d); return (l * m) / gcd(l, m); }, 1);
  const mod = c.every((t) => t.rho.n === 0n) ? 1 : 2 * d;
  for (const t of c) for (let r = 0; r < mod; r++) try { waveAt(t.fn, Q.mul(t.rho, N.r0(r))); } catch { return 0; }
  return mod;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** The numerator for n ≡ r. All terms must have the same power of n and the same denominator. */
export function residues(c: Coef): { n: number; den: Den | null; mod: number; values: Num[] } | null {
  if (!c.length) return { n: 0, den: null, mod: 1, values: [N.ZERO] };
  const [{ n, den }] = c;
  if (c.some((t) => t.n !== n || denKey(t.den) !== denKey(den))) return null;
  const mod = periodOf(c);
  if (!mod) return null;
  return { n, den, mod, values: Array.from({ length: mod }, (_, r) => N.add(...c.map((t) => N.times(waveAt(t.fn, Q.mul(t.rho, N.r0(r))), t.num)))) };
}
/** The coefficient at one n, exactly, or null when it isn't a short number. */
export function exactAt(c: Coef, n: number): Num | null {
  let sum: Num = N.ZERO;
  for (const t of c) {
    let w: Rat;
    try { w = waveAt(t.fn, Q.mul(t.rho, N.r0(n))); } catch { return null; }
    const top = N.times(Q.mul(w, t.n >= 0 ? N.r0(n ** t.n) : N.r0(1, n ** -t.n)), t.num);
    if (!t.den) { sum = N.add(sum, top); continue; }
    const under = N.inverse(N.add(N.times(N.r0(n * n), t.den.a), t.den.b));
    if (!under) return null;
    sum = N.add(sum, N.mul(top, under));
  }
  return sum;
}
/** The value for each kind of n, as cases: 0 for an even n and 4/(πn) for an odd one. */
export function casesTex(c: Coef): string | null {
  const all = residues(c);
  if (!all || (all.mod !== 2 && all.mod !== 4)) return null;
  const groups: { rs: number[]; value: Num }[] = [];
  all.values.forEach((value, r) => { const g = groups.find((x) => N.same(x.value, value)); if (g) g.rs.push(r); else groups.push({ rs: [r], value }); });
  if (groups.length < 2) return null;
  // two values that are only (−1)ⁿ apart say nothing new
  if (all.mod === 2 && N.same(all.values[0], N.neg(all.values[1]))) return null;
  const name = (rs: number[]) => {
    const s = rs.join();
    if (all.mod === 2) return s === "0" ? "n=2k" : "n=2k-1";
    return s === "0,2" ? "n=2k" : s === "1,3" ? "n=2k-1" : rs.map((r) => (r === 0 ? "n=4k" : `n=4k-${4 - r}`)).join(",\\ ");
  };
  return `\\begin{cases}${groups.map((g) => `${N.isZero(g.value) ? "0" : coefTex([{ num: g.value, n: all.n, den: all.den, fn: "cos", rho: Q.zero }])} & ${name(g.rs)}`).join("\\\\ ")}\\end{cases}`;
}
