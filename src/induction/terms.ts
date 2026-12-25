import { fromPoly, total } from "../analysis/poly";
import { bin, call, neg, num, variable, type Expr } from "../investigate/expr";
import { evaluate, fractions, letterOf, polyMul, Q, rat, toNumber, type Frac, type Rat } from "../linalg/field";
import { NoWay } from "../steps/common";
import { factored } from "../steps/equation";

/**
 * An expression in k as a sum of terms c(k)·bᵏ·(k!)ᵐ, where c is a quotient of polynomials with exact numbers.
 * Two expressions are the same for every k exactly when their terms are the same, so this is what proves a step.
 */
export interface Term {
  c: Frac<Rat>;
  base: Rat;
  /** The power of k!. */
  fact: number;
}
export type Terms = Term[];

export const K = fractions(Q, "k");
const k = letterOf(Q);
const ONE = rat(1n);
const same = (a: Rat, b: Rat) => a.n === b.n && a.d === b.d;
const like = (a: Term, b: Term) => same(a.base, b.base) && a.fact === b.fact;

const collect = (list: readonly Term[]): Terms => {
  const out: Terms = [];
  for (const t of list) {
    const i = out.findIndex((o) => like(o, t));
    if (i < 0) out.push(t);
    else out[i] = { ...t, c: K.add(out[i].c, t.c) };
  }
  // the fastest one first
  return out.filter((t) => !K.isZero(t.c)).sort((a, b) => b.fact - a.fact || Math.abs(toNumber(b.base)) - Math.abs(toNumber(a.base)));
};
export const add = (a: Terms, b: Terms) => collect([...a, ...b]);
export const scale = (a: Terms, c: Frac<Rat>) => collect(a.map((t) => ({ ...t, c: K.mul(t.c, c) })));
export const minus = (a: Terms, b: Terms) => add(a, scale(b, K.int(-1n)));
export const times = (a: Terms, b: Terms) => collect(a.flatMap((x) => b.map((y) => ({ c: K.mul(x.c, y.c), base: Q.mul(x.base, y.base), fact: x.fact + y.fact }))));
export const whole = (n: number | bigint): Terms => collect([{ c: K.int(BigInt(n)), base: ONE, fact: 0 }]);
function inverse(a: Terms): Terms {
  if (!a.length) throw new NoWay("יש חילוק באפס");
  if (a.length > 1) throw new NoWay("במכנה יש סכום עם חזקות או עצרת, והכלי לא יודע לפשט אותו");
  const [t] = a;
  return [{ c: K.inv(t.c), base: Q.inv(t.base), fact: -t.fact }];
}
const power = (a: Terms, n: number): Terms => (n < 0 ? inverse(power(a, -n)) : Array.from({ length: n }).reduce<Terms>((s) => times(s, a), whole(1)));
const plain = (t: Term) => t.fact === 0 && same(t.base, ONE);

function fromNumber(v: number): Rat {
  const text = String(v);
  const m = /^(-?\d+)(?:\.(\d+))?$/.exec(text);
  if (!m) throw new NoWay(`המספר ${text} גדול או קטן מדי`);
  return rat(BigInt(m[1] + (m[2] ?? "")), 10n ** BigInt(m[2]?.length ?? 0));
}
/** a·k + b with whole a and b, or null. */
export function linear(a: Terms): [number, number] | null {
  if (!a.length) return [0, 0];
  if (a.length > 1 || !plain(a[0]) || a[0].c.d.length > 1 || a[0].c.n.length > 2) return null;
  const [b, m] = [a[0].c.n[0] ?? Q.zero, a[0].c.n[1] ?? Q.zero];
  return b.d === 1n && m.d === 1n ? [Number(m.n), Number(b.n)] : null;
}

/** Reads an expression in k. Throws when it holds something that this form can't. */
export function termsOf(e: Expr): Terms {
  switch (e.t) {
    case "num":
      return e.v ? [{ c: { n: [fromNumber(e.v)], d: [ONE] }, base: ONE, fact: 0 }] : [];
    case "var":
      if (e.name !== "k") throw new NoWay(`יש כאן אות נוספת: ${e.name}`);
      return [{ c: k, base: ONE, fact: 0 }];
    case "const":
      throw new NoWay("הכלי עובד עם מספרים רציונליים, בלי e ובלי π");
    case "neg":
      return scale(termsOf(e.a), K.int(-1n));
    case "call": {
      if (e.fn !== "fact") throw new NoWay("הכלי עובד עם פולינומים, שברים, חזקות ועצרת. ביטוי עם שורש, לוגריתם או סינוס צריך להוכיח ידנית");
      const at = linear(termsOf(e.args[0]));
      if (!at || (at[0] !== 0 && at[0] !== 1)) throw new NoWay("עצרת צריכה להיות של n ועוד מספר, כמו n! או (n+1)!");
      const [m, b] = at;
      if (!m) {
        if (b < 0) throw new NoWay("אין עצרת למספר שלילי");
        return whole(Array.from({ length: b }, (_, i) => BigInt(i + 1)).reduce((x, y) => x * y, 1n));
      }
      // (k+2)! = (k+2)(k+1)·k!
      let c = K.one;
      for (let i = 1; i <= Math.abs(b); i++) c = K.mul(c, K.add(k, K.int(BigInt(b > 0 ? i : i + b))));
      return [{ c: b < 0 ? K.inv(c) : c, base: ONE, fact: 1 }];
    }
    case "bin": {
      const a = termsOf(e.a);
      if (e.op === "+") return add(a, termsOf(e.b));
      if (e.op === "-") return minus(a, termsOf(e.b));
      if (e.op === "*") return times(a, termsOf(e.b));
      if (e.op === "/") return times(a, inverse(termsOf(e.b)));
      const at = linear(termsOf(e.b));
      if (!at) throw new NoWay("המעריך צריך להיות מהצורה an+b, עם מספרים שלמים");
      const [m, b] = at;
      if (!m) {
        if (Math.abs(b) > 60) throw new NoWay("החזקה גדולה מדי");
        return power(a, b);
      }
      if (!a.length) throw new NoWay("הבסיס של החזקה הוא אפס");
      const base = a[0];
      if (a.length > 1 || !plain(base) || base.c.n.length > 1 || base.c.d.length > 1) throw new NoWay("כשהמעריך תלוי ב-n, הבסיס צריך להיות מספר");
      const q = base.c.n[0];
      const pow = (n: number) => { const x = Array.from({ length: Math.abs(n) }).reduce<Rat>((s) => Q.mul(s, q), ONE); return n < 0 ? Q.inv(x) : x; };
      return [{ c: { n: [pow(b)], d: [ONE] }, base: pow(m), fact: 0 }];
    }
  }
}

/** The exact value at a whole number. null when it isn't defined there. */
export function valueAt(a: Terms, n: number): Rat | null {
  const x = rat(BigInt(n));
  let sum = Q.zero;
  for (const t of a) {
    const d = evaluate(Q, t.c.d, x);
    if (Q.isZero(d)) return null;
    let v = Q.mul(evaluate(Q, t.c.n, x), Q.inv(d));
    const p = rat(t.base.n ** BigInt(Math.abs(n)), t.base.d ** BigInt(Math.abs(n)));
    v = Q.mul(v, n < 0 ? Q.inv(p) : p);
    const f = Array.from({ length: Math.max(0, n) }, (_, i) => BigInt(i + 1)).reduce((s, i) => s * i, 1n);
    for (let i = 0; i < Math.abs(t.fact); i++) v = Q.mul(v, t.fact > 0 ? rat(f) : rat(1n, f));
    sum = Q.add(sum, v);
  }
  return sum;
}

// ---------- writing ----------

const numbers = (p: readonly Rat[]) => p.map(toNumber);
const gcd = (a: bigint, b: bigint): bigint => (b ? gcd(b, a % b) : a < 0n ? -a : a);
/** c = a·N/(b·D), where N and D have whole coefficients without a common factor. */
export function split(c: Frac<Rat>): { a: bigint; b: bigint; N: Rat[]; D: Rat[] } {
  const primitive = (p: readonly Rat[]): [Rat, Rat[]] => {
    const l = p.reduce((s, x) => (s / gcd(s, x.d)) * x.d, 1n);
    const g = p.reduce((s, x) => gcd(s, (x.n * l) / x.d), 0n) || 1n;
    const s = p[p.length - 1].n < 0n ? -1n : 1n;
    return [rat(g * s, l), p.map((x) => Q.mul(x, rat(l * s, g)))];
  };
  const [[x, N], [y, D]] = [primitive(c.n), primitive(c.d)];
  const q = Q.mul(x, Q.inv(y));
  return { a: q.n, b: q.d, N, D };
}
const asNumber = (n: bigint) => num(Number(n));
export const polyExpr = (p: readonly Rat[], product: boolean, v = "k"): Expr => (p.length === 1 ? num(toNumber(p[0])) : product ? factored(numbers(p), v) : fromPoly(numbers(p), v));

function termExpr(t: Term, product: boolean): Expr {
  const { a, b, N, D } = split(t.c);
  const minusSign = a < 0n;
  const size = minusSign ? -a : a;
  const top: Expr[] = [];
  const bottom: Expr[] = [];
  const p = (x: bigint) => bin("^", num(Number(x)), variable("k"));
  const alone = N.length > 1 && plain(t) && b === 1n && D.length === 1;
  if (alone && !product) return fromPoly(numbers(t.c.n), "k");
  let rest = size;
  let below = b;
  const powers: Expr[] = [];
  const under: Expr[] = [];
  // 2·2ᵏ stays, and 2ᵏ/2 is 2^{k−1}
  if (t.base.d === 1n && t.base.n !== 1n) {
    const q = t.base.n;
    let shift = 0;
    while (q > 1n && below % q === 0n) [below, shift] = [below / q, shift + 1];
    powers.push(q < 0n ? bin("^", num(Number(q)), variable("k")) : shift ? bin("^", num(Number(q)), bin("-", variable("k"), num(shift))) : p(q));
  } else if (t.base.d !== 1n) {
    if (t.base.n === 1n) under.push(p(t.base.d));
    else powers.push(bin("^", bin("/", asNumber(t.base.n), asNumber(t.base.d)), variable("k")));
  }
  for (let i = 0; i < Math.abs(t.fact); i++) (t.fact > 0 ? powers : under).push(call("fact", variable("k")));
  if (rest !== 1n || (N.length === 1 && !powers.length)) top.push(asNumber(rest));
  if (N.length > 1) top.push(polyExpr(N, product));
  top.push(...powers);
  if (below !== 1n) bottom.push(asNumber(below));
  if (D.length > 1) bottom.push(polyExpr(D, true));
  bottom.push(...under);
  rest = 1n;
  const mult = (list: Expr[]) => (list.length ? list.slice(1).reduce((x, y) => bin("*", x, y), list[0]) : num(1));
  const e = bottom.length ? bin("/", mult(top), mult(bottom)) : mult(top);
  return minusSign ? neg(e) : e;
}
/** Back to an expression. `product`: polynomials are written with their factors. */
export const exprOf = (a: Terms, product = false): Expr => (a.length ? total(a.map((t) => termExpr(t, product))) : num(0));

/** Only polynomials and their quotients. null when there are powers or factorials. */
export const rational = (a: Terms): Frac<Rat> | null => (!a.length ? K.zero : a.length === 1 && plain(a[0]) ? a[0].c : null);
export const multiply = (a: readonly Rat[], b: readonly Rat[]) => [...polyMul(Q, a, b)];
