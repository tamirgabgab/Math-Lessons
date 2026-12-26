import { constant, degree, fromPoly, polyAt, toPoly, trim, type Poly } from "../analysis/poly";
import { bin, call, evaluate, isConstant, neg, num, parseExpr, variable, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { close, fraction, gcd, NoWay, tex } from "../steps/common";

/**
 * The general term of a power series, taken apart: c · Tⁿ · polynomials in n · factorials, times (αx + β)^{kn + m}.
 * In this form a ratio of two terms, a derivative and an integral are only a change of powers.
 */
export interface Coef {
  /** The number in front, with its sign. */
  c: number;
  /** What is raised to the power of n, with its sign. */
  T: number;
  polys: { p: Poly; power: number }[];
  /** (an + b)! */
  facts: { a: number; b: number; power: number }[];
  /** A polynomial to the power of an + b, such as nⁿ. */
  towers: { p: Poly; a: number; b: number }[];
  /** ln n and other slow factors. */
  others: { e: Expr; power: number }[];
}
export interface Series {
  coef: Coef;
  k: number;
  m: number;
  /** The base of the power: αx + β. */
  alpha: number;
  beta: number;
  from: number;
}

const N = variable("n");
export const one = (): Coef => ({ c: 1, T: 1, polys: [], facts: [], towers: [], others: [] });
const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;

// ---------- building ----------
/** 2n + 2 is 2(n + 1), so that it cancels with n + 1. */
function primitive(p: Poly): { c: number; p: Poly } {
  const lead = p[p.length - 1];
  const parts = p.map((x) => fraction(x / lead));
  if (parts.some((x) => !x)) return { c: 1, p };
  const d = parts.reduce((s, x) => (s * x![1]) / gcd(s, x![1]), 1);
  return { c: lead / d, p: p.map((x) => Math.round((x / lead) * d)) };
}
const samePoly = (p: Poly, q: Poly) => p.length === q.length && p.every((x, i) => close(x, q[i]));
export function timesPoly(a: Coef, p0: Poly, power: number): Coef {
  const p1 = trim(p0);
  if (degree(p1) < 0) throw new NoWay("כל האיברים הם 0");
  if (degree(p1) === 0) return { ...a, c: a.c * p1[0] ** power };
  const { c, p } = primitive(p1);
  if (c < 0 && !Number.isInteger(power)) throw new NoWay("יש שורש של מספר שלילי באיבר הכללי");
  let out: Coef = { ...a, c: a.c * c ** power };
  // n · 1/n! is 1/(n−1)!, and 1/(n+1) · 1/n! is 1/(n+1)!
  if (degree(p) === 1 && Number.isInteger(power)) {
    for (let left = power; left !== 0; ) {
      const i = out.facts.findIndex((f) => Math.sign(f.power) !== 0 && f.a === p[1] && (left > 0 ? (f.power < 0 ? f.b === p[0] : f.b + 1 === p[0]) : f.power < 0 ? f.b + 1 === p[0] : f.b === p[0]));
      if (i < 0) return joinPoly(out, p, left);
      const f = out.facts[i];
      const unit = Math.sign(f.power);
      out = timesFact({ ...out, facts: out.facts.map((x, j) => (j === i ? { ...x, power: x.power - unit } : x)).filter((x) => x.power) }, f.a, f.b + Math.sign(left) * unit, unit);
      left -= Math.sign(left);
    }
    return out;
  }
  return joinPoly(out, p, power);
}
function joinPoly(a: Coef, p: Poly, power: number): Coef {
  const i = a.polys.findIndex((x) => samePoly(x.p, p));
  const polys = i < 0 ? [...a.polys, { p, power }] : a.polys.map((x, j) => (j === i ? { p, power: x.power + power } : x));
  return { ...a, polys: polys.filter((x) => Math.abs(x.power) > 1e-9) };
}
export function timesFact(a: Coef, fa: number, fb: number, power: number): Coef {
  const i = a.facts.findIndex((f) => f.a === fa && f.b === fb);
  const facts = i < 0 ? [...a.facts, { a: fa, b: fb, power }] : a.facts.map((f, j) => (j === i ? { ...f, power: f.power + power } : f));
  return { ...a, facts: facts.filter((f) => f.power) };
}

/** Reads \sum_{n=1}^{∞} … or only the general term. */
export function readSum(latex: string, from: number): { e: Expr; from: number } {
  const m = /^\s*(?:[A-Za-z]\s*(?:\\left\(x\\right\)|\(x\))?\s*=\s*)?\\sum(?:\\limits)?\s*_\{?\s*n\s*=\s*(\d+)\s*\}?\s*\^\{?\s*\\infty\s*\}?/.exec(latex);
  const body = (m ? latex.slice(m[0].length) : latex).replace(/^\s*[au]_\{?n\}?\s*(\(x\)|\\left\(x\\right\))?\s*=/, "");
  if (/\\sum/.test(body)) throw new NoWay("כתבו רק את האיבר הכללי, עם n");
  const { ggb, variables } = latexToGgb(body);
  if (variables.some((v) => v !== "n" && v !== "x")) throw new NoWay("באיבר הכללי מותר להשתמש רק ב-$n$ וב-$x$");
  const start = m ? Number(m[1]) : from;
  if (!Number.isInteger(start) || start < 0 || start > 50) throw new NoWay("הסכום צריך להתחיל ממספר שלם בין 0 ל-50");
  return { e: parseExpr(ggb), from: start };
}

/** The factors of a product, each with its exponent. Exponents of powers of powers are multiplied. */
function factors(e: Expr, exp: Expr = num(1)): { base: Expr; exp: Expr }[] {
  const times = (x: Expr) => (exp.t === "num" && exp.v === 1 ? x : x.t === "num" && x.v === 1 ? exp : bin("*", exp, x));
  if (e.t === "neg") return [{ base: num(-1), exp }, ...factors(e.a, exp)];
  if (e.t === "bin" && e.op === "*") return [...factors(e.a, exp), ...factors(e.b, exp)];
  if (e.t === "bin" && e.op === "/") return [...factors(e.a, exp), ...factors(e.b, exp.t === "num" ? num(-exp.v) : neg(exp))];
  if (e.t === "bin" && e.op === "^") return factors(e.a, times(e.b));
  if (e.t === "call" && e.fn === "sqrt") return factors(e.args[0], times(num(0.5)));
  if (e.t === "call" && e.fn === "exp") return [{ base: num(Math.E), exp: times(e.args[0]) }];
  if (e.t === "call" && e.fn === "nCr") { const [n, k] = e.args; return factors(bin("/", call("fact", n), bin("*", call("fact", k), call("fact", bin("-", n, k)))), exp); }
  if (e.t === "call" && e.fn === "cos" && [0, 1, 2, 3, 6].every((n) => close(evaluate(e, { n, x: 1 }), (-1) ** n))) return [{ base: num(-1), exp: times(N) }];
  return [{ base: e, exp }];
}
const linearIn = (e: Expr, v: string): [number, number] | null => { const p = toPoly(e, v); return p && degree(p) <= 1 ? [p[1] ?? 0, p[0]] : null; };
const uses = (e: Expr, v: string) => !isConstant(e, v);

export function readSeries(latex: string, start: number, { numbers = false } = {}): Series {
  const { e, from } = readSum(latex, start);
  let coef = one();
  let [k, m] = [0, 0];
  let base: { alpha: number; beta: number } | null = null;
  for (const f of factors(e)) {
    const exp = linearIn(f.exp, "n");
    if (!exp || uses(f.exp, "x")) throw new NoWay("המעריך צריך להיות ביטוי ליניארי ב-$n$, כמו $2n+1$");
    const [a, b] = exp;
    if (uses(f.base, "x")) {
      const u = linearIn(f.base, "x");
      if (!u || uses(f.base, "n")) throw new NoWay("זה לא טור חזקות: צריך חזקות של $x$ או של $x-x_0$");
      if (!whole(a) || !whole(b)) throw new NoWay("המעריך של $x$ צריך להיות שלם");
      if (!base) base = { alpha: u[0], beta: u[1] };
      else if (!close(u[0] * base.beta, u[1] * base.alpha)) throw new NoWay("זה לא טור חזקות: יש בו חזקות של שני ביטויים שונים");
      const ratio = u[0] / base.alpha;
      coef = { ...coef, c: coef.c * ratio ** b, T: coef.T * ratio ** a };
      k += Math.round(a);
      m += Math.round(b);
    } else if (!uses(f.base, "n")) {
      const q = evaluate(f.base, {});
      if (!Number.isFinite(q) || q === 0) throw new NoWay("יש באיבר הכללי מספר לא מוגדר");
      const [T, c] = [q ** a, q ** b];
      if (!Number.isFinite(T) || !Number.isFinite(c)) throw new NoWay("יש חזקה לא שלמה של מספר שלילי");
      coef = { ...coef, c: coef.c * c, T: coef.T * T };
    } else if (f.base.t === "call" && f.base.fn === "fact") {
      const arg = linearIn(f.base.args[0], "n");
      if (a || !whole(b) || !arg || !whole(arg[0]) || !whole(arg[1]) || arg[0] < 1) throw new NoWay("עצרת צריכה להיות של ביטוי כמו $n$, $2n+1$ או $n-1$");
      if (arg[0] * from + arg[1] < 0) throw new NoWay(`העצרת לא מוגדרת עבור $n=${from}$. התחילו מערך גדול יותר של $n$`);
      coef = timesFact(coef, Math.round(arg[0]), Math.round(arg[1]), Math.round(b));
    } else {
      const p = toPoly(f.base, "n");
      if (p && a) coef = { ...coef, towers: [...coef.towers, { p, a, b }] };
      else if (p) coef = timesPoly(coef, p, b);
      else if (a) throw new NoWay("המנה של איברים עוקבים מסובכת מדי בטור הזה");
      else coef = { ...coef, others: [...coef.others, { e: f.base, power: b }] };
    }
  }
  // an exponent such as 2n − n leaves the first n
  if (!numbers && (!base || k === 0)) throw new NoWay("אין באיבר הכללי חזקה של $x$ שתלויה ב-$n$");
  if (k < 0) throw new NoWay("החזקות של $x$ יורדות, ולכן זה לא טור חזקות. מציבים $t=\\frac1x$");
  const s: Series = { coef, k, m, alpha: base?.alpha ?? 1, beta: base?.beta ?? 0, from };
  if (base && k * from + m < 0) throw new NoWay(`עבור $n=${from}$ יש חזקה שלילית של $x$. התחילו מערך גדול יותר של $n$`);
  for (let n = from; n < from + 12; n++) if (!Number.isFinite(valueOf(coef, n))) throw new NoWay(`האיבר לא מוגדר עבור $n=${n}$. התחילו מערך גדול יותר של $n$`);
  return s;
}

// ---------- values ----------
const lnFact: number[] = [0];
function lnF(n: number): number {
  for (let i = lnFact.length; i <= n; i++) lnFact.push(lnFact[i - 1] + Math.log(i));
  return n < 0 ? Infinity : lnFact[n];
}
/** ln|c(n)| and its sign, so that n! doesn't overflow. */
export function sized(a: Coef, n: number): { ln: number; sign: number } {
  let ln = Math.log(Math.abs(a.c)) + n * Math.log(Math.abs(a.T));
  let sign = Math.sign(a.c) * (a.T < 0 && n % 2 ? -1 : 1);
  const mul = (v: number, power: number) => { ln += power * Math.log(Math.abs(v)); if (v < 0) sign *= Number.isInteger(power) ? (power % 2 ? -1 : 1) : NaN; };
  for (const { p, power } of a.polys) mul(polyAt(p, n), power);
  for (const { a: x, b, power } of a.facts) ln += power * lnF(x * n + b);
  for (const { p, a: x, b } of a.towers) mul(polyAt(p, n), x * n + b);
  for (const { e, power } of a.others) mul(evaluate(e, { n }), power);
  return { ln, sign };
}
export const valueOf = (a: Coef, n: number) => { const { ln, sign } = sized(a, n); return ln === -Infinity ? 0 : sign * Math.exp(ln); };
/** The sum of the series at u, and null when it isn't settled after many terms. */
export function sumAt(s: Pick<Series, "coef" | "k" | "m" | "from">, u: number): number | null {
  let sum = 0;
  let small = 0;
  for (let n = s.from; n < s.from + 4000; n++) {
    const { ln, sign } = sized(s.coef, n);
    const e = s.k * n + s.m;
    const t = u === 0 ? (e === 0 ? sign * Math.exp(ln) : 0) : ln === -Infinity ? 0 : sign * (u < 0 && e % 2 ? -1 : 1) * Math.exp(ln + e * Math.log(Math.abs(u)));
    sum += t;
    small = Math.abs(t) < 1e-15 * (1 + Math.abs(sum)) ? small + 1 : 0;
    if (small > 4) return sum;
    if (!Number.isFinite(sum)) return null;
  }
  return null;
}

// ---------- writing ----------
const plus = (e: Expr, c: number): Expr => (c === 0 ? e : c > 0 ? bin("+", e, num(c)) : bin("-", e, num(-c)));
export const linearExpr = (a: number, b: number): Expr => (a === 0 ? num(b) : plus(a === 1 ? N : a === -1 ? neg(N) : bin("*", constant(a), N), b));
const raise = (e: Expr, p: number): Expr => (p === 1 ? e : p === 0.5 ? call("sqrt", e) : bin("^", e, constant(p)));

/** What stands over the line and under it, in the order of the board: (−1)ⁿ, numbers, n, factorials, and last the power of x. */
export function expression(a: Coef, u?: { base: Expr; k: number; m: number }): Expr {
  const [up, down]: [Expr[], Expr[]] = [[], []];
  // π² isn't 98548/9985
  const exactly = (v: number, most: number) => { const f = fraction(v, most); return f && Math.abs(f[0] / f[1] - v) < 1e-14 * (1 + v) ? f : null; };
  const ct = exactly(Math.abs(a.c), 1e6);
  const tt = exactly(Math.abs(a.T), 1e4);
  // (−1)^{n+1}, and not −(−1)ⁿ
  const minus = a.c < 0;
  if (a.T < 0) up.push(bin("^", num(-1), minus ? bin("+", N, num(1)) : N));
  let [p, q] = ct ?? [1, 1];
  if (!ct) { const c = constant(Math.abs(a.c)); if (c.t === "bin" && c.op === "/") { if (!(c.a.t === "num" && c.a.v === 1)) up.push(c.a); down.push(c.b); } else up.push(c); }
  const [P, Q] = tt ?? [1, 1];
  const power = (list: Expr[], base: number, rest: number): number => {
    if (base === 1) return rest;
    let j = 0;
    while (rest % base === 0) { rest /= base; j++; }
    list.push(bin("^", num(base), plus(N, j)));
    return rest;
  };
  const [tops, bottoms]: [Expr[], Expr[]] = [[], []];
  p = power(tops, P, p);
  q = power(bottoms, Q, q);
  if (p !== 1) up.push(num(p));
  up.push(...tops);
  if (!tt) {
    // π² to the n is π^{2n}
    const pi = [1, 2, 3, 4].find((k) => Math.abs(Math.abs(a.T) / Math.PI ** k - 1) < 1e-12);
    up.push(pi ? bin("^", parseExpr("π"), pi === 1 ? N : bin("*", num(pi), N)) : bin("^", constant(Math.abs(a.T)), N));
  }
  if (q !== 1) down.push(num(q));
  down.push(...bottoms);
  const put = (e: Expr, k: number) => (k > 0 ? up : down).push(raise(e, Math.abs(k)));
  for (const x of [...a.polys].sort((s, t) => s.p.length - t.p.length || Math.abs(s.p[0]) - Math.abs(t.p[0]))) put(x.p.length === 2 ? linearExpr(x.p[1], x.p[0]) : fromPoly(x.p, "n"), x.power);
  for (const x of a.towers) { const back = x.a < 0 || (x.a === 0 && x.b < 0); (back ? down : up).push(bin("^", fromPoly(x.p, "n"), linearExpr(Math.abs(x.a), back ? -x.b : x.b))); }
  for (const x of a.others) put(x.e, x.power);
  for (const x of a.facts) put(call("fact", linearExpr(x.a, x.b)), x.power);
  if (u) { const e = linearExpr(u.k, u.m); if (!(e.t === "num" && e.v === 0)) up.push(e.t === "num" && e.v === 1 ? u.base : bin("^", u.base, e)); }
  const product = (list: Expr[]) => (list.length ? list.reduce((x, y) => bin("*", x, y)) : num(1));
  const body = down.length ? bin("/", product(up), product(down)) : product(up);
  return minus && a.T > 0 ? neg(body) : body;
}
export const baseOf = (s: Pick<Series, "alpha" | "beta">): Expr => fromPoly([s.beta, s.alpha], "x");
export const termTex = (s: Series) => tex(expression(s.coef, { base: baseOf(s), k: s.k, m: s.m }));
export const sumTex = (s: Series, from = s.from) => { const t = termTex(s); return `\\sum_{n=${from}}^{\\infty}${/^\{?-/.test(t) ? `\\left(${t}\\right)` : t}`; };
