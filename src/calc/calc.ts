import { evaluate, num, substitute, toNotebook, type Expr } from "../investigate/expr";
import { valueAt } from "../study/base";
import { inDegrees, readTyped, withDegreeSigns } from "./read";

/** A fraction with no rounding at all. */
export interface Ratio { n: bigint; d: bigint }

const abs = (n: bigint) => (n < 0n ? -n : n);
const gcd = (a: bigint, b: bigint): bigint => (b ? gcd(b, a % b) : abs(a));
function ratio(n: bigint, d: bigint): Ratio | null {
  if (!d) return null;
  const g = gcd(n, d) || 1n;
  return d < 0n ? { n: -n / g, d: -d / g } : { n: n / g, d: d / g };
}
function root(n: bigint): bigint | null {
  if (n < 2n) return n < 0n ? null : n;
  let x = BigInt(Math.floor(Math.sqrt(Number(n))));
  for (let i = 0; i < 60; i++) {
    const y = (x + n / x) / 2n;
    if (abs(y - x) <= 1n) { x = y; break; }
    x = y;
  }
  return [x - 1n, x, x + 1n].find((k) => k * k === n) ?? null;
}
const literal = (v: number): Ratio | null => {
  const m = /^(-?\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(String(v));
  // a longer number was already rounded when it was read
  if (!m || (Math.abs(v) > 2 ** 53)) return null;
  const digits = m[2] ?? "";
  const power = Number(m[3] ?? 0) - digits.length;
  const n = BigInt(m[1] + digits);
  return power >= 0 ? ratio(n * 10n ** BigInt(power), 1n) : ratio(n, 10n ** BigInt(-power));
};
/** More digits than this aren't written, and take time. */
const LONG = 400;
const size = (r: Ratio) => Math.max(abs(r.n).toString().length, r.d.toString().length);

/** The value as a fraction, when every step of it is one. */
export function exactRatio(e: Expr): Ratio | null {
  const go = exactRatio;
  switch (e.t) {
    case "num":
      return literal(e.v);
    case "neg": {
      const a = go(e.a);
      return a && { n: -a.n, d: a.d };
    }
    case "bin": {
      const [a, b] = [go(e.a), go(e.b)];
      if (!a || !b) return null;
      if (e.op === "+") return ratio(a.n * b.d + b.n * a.d, a.d * b.d);
      if (e.op === "-") return ratio(a.n * b.d - b.n * a.d, a.d * b.d);
      if (e.op === "*") return ratio(a.n * b.n, a.d * b.d);
      if (e.op === "/") return ratio(a.n * b.d, a.d * b.n);
      if (b.d === 2n) {
        // 4^(1/2)
        const [p, q] = [root(a.n), root(a.d)];
        return p === null || q === null ? null : go({ t: "bin", op: "^", a: { t: "bin", op: "/", a: num(Number(p)), b: num(Number(q)) }, b: num(Number(b.n)) });
      }
      const k = Number(abs(b.n));
      if (b.d !== 1n || size(a) * k > LONG || (k === 0 && a.n === 0n)) return null;
      const p = { n: a.n ** BigInt(k), d: a.d ** BigInt(k) };
      return b.n < 0n ? ratio(p.d, p.n) : ratio(p.n, p.d);
    }
    case "call": {
      const [a, b] = e.args.map(go);
      if (!a) return null;
      if (e.fn === "abs") return { n: abs(a.n), d: a.d };
      if (e.fn === "sqrt") {
        const [p, q] = [root(a.n), root(a.d)];
        return p === null || q === null ? null : { n: p, d: q };
      }
      const whole = a.d === 1n && a.n >= 0n && a.n <= 170n;
      if (e.fn === "fact" && whole) {
        let p = 1n;
        for (let i = 2n; i <= a.n; i++) p *= i;
        return { n: p, d: 1n };
      }
      if (e.fn === "nCr" && a.d === 1n && a.n >= 0n && a.n <= 400n && b?.d === 1n && b.n >= 0n) {
        let p = b.n > a.n ? 0n : 1n;
        for (let i = 1n; i <= b.n && p; i++) p = (p * (a.n - b.n + i)) / i;
        return { n: p, d: 1n };
      }
      return null;
    }
  }
  return null;
}

/** A sum or a sine that is 0, though the computer is left with a tiny number: cos 90°. */
function vanishes(e: Expr): boolean {
  if (e.t === "neg") return vanishes(e.a);
  if (e.t === "call") return /^(sin|cos|tan|cot)$/.test(e.fn) && Math.abs(evaluate(e, {})) < 1e-12 * Math.max(1, Math.abs(evaluate(e.args[0], {}))) && Math.abs(evaluate(e.args[0], {})) > 1e-6;
  if (e.t !== "bin") return false;
  if (e.op === "+" || e.op === "-") return Math.abs(evaluate(e, {})) <= 1e-14 * (Math.abs(evaluate(e.a, {})) + Math.abs(evaluate(e.b, {})));
  return vanishes(e.a) || (e.op === "*" && vanishes(e.b));
}
/** The same, also when only the value is a fraction and not its steps: sin 30°. */
export function ratioOf(e: Expr): Ratio | null {
  const known = exactRatio(e);
  const v = evaluate(e, {});
  if (known || !Number.isFinite(v)) return known;
  if (vanishes(e)) return { n: 0n, d: 1n };
  const found = valueAt(e, "#", { expr: num(0), value: 0 });
  const r = found.approx || Math.abs(v) > 1e6 ? null : exactRatio(found.expr);
  return r && Math.abs(divide(r) - v) <= 1e-12 * Math.abs(v) ? r : null;
}

/** With 10 digits, and as a power of ten when it's very large or very small. */
export function decimalTex(v: number): string {
  if (v === 0) return "0";
  const size = Math.abs(v);
  if (size >= 1e12 || size < 1e-6) {
    const [m, p] = v.toExponential(8).split("e");
    return `${Number(m)}\\cdot 10^{${Number(p)}}`;
  }
  return String(Number(v.toPrecision(10)));
}

export interface Result {
  /** What was typed, as it's written by hand. */
  expression: string;
  /** The exact value, or null when it can only be rounded. */
  exact: string | null;
  /** The value as a decimal, or null when the exact one already is. */
  decimal: string | null;
  /** The decimal has all its digits: 0.75 and not 0.333. */
  ends: boolean;
  /** For Ans. */
  value: Expr;
}

const MESSAGE = "חסר כאן משהו, או שיש סימן שהמחשבון לא מכיר";

export function calculate(raw: string, degrees: boolean, ans: Expr | null = null): Result {
  if (!raw.trim()) throw new Error("");
  const text = raw.replace(/(?<![a-zA-Z])ans(?![a-zA-Z])/gi, "(Ans)");
  if (/\(Ans\)/.test(text) && !ans) throw new Error("עוד אין תשובה קודמת");
  let typed: Expr;
  try {
    typed = readTyped(text, ["Ans"]);
  } catch (e) {
    throw new Error(e instanceof Error && e.message.startsWith("לא מכיר") ? e.message : MESSAGE);
  }
  const e = ans ? substitute(typed, "Ans", ans) : typed;
  return resultOf(degrees ? inDegrees(e) : e, toNotebook(degrees ? withDegreeSigns(e, toNotebook) : e));
}
/** The value of an expression without letters. */
export function resultOf(ready: Expr, expression = toNotebook(ready)): Result {
  // sin 30° isn't a fraction by its steps, but its value is one
  const v = evaluate(ready, {});
  const r = ratioOf(ready);
  if (!r && (!Number.isFinite(v) || (Math.abs(v) > 1e15 && poles(ready)))) throw new Error(reason(ready));
  if (r) {
    const value: Expr = r.d === 1n ? num(Number(r.n)) : { t: "bin", op: "/", a: num(Number(abs(r.n))), b: num(Number(r.d)) };
    const signed: Expr = r.d !== 1n && r.n < 0n ? { t: "neg", a: value } : value;
    const v = divide(r);
    if (r.d === 1n) {
      const digits = r.n.toString();
      return digits.length <= 21 ? { expression, exact: digits, decimal: null, ends: true, value } : { expression, exact: null, decimal: decimalTex(v), ends: false, value: num(v) };
    }
    let d = r.d;
    while (d % 2n === 0n) d /= 2n;
    while (d % 5n === 0n) d /= 5n;
    const decimal = decimalTex(v);
    const ends = d === 1n && /^-?\d+\.\d+$/.test(decimal) && literal(Number(decimal))?.n === r.n && literal(Number(decimal))?.d === r.d;
    return size(r) <= 9 ? { expression, exact: `${r.n < 0n ? "-" : ""}\\frac{${abs(r.n)}}{${r.d}}`, decimal, ends, value: signed } : { expression, exact: null, decimal, ends, value: num(v) };
  }
  const found = valueAt(ready, "#", { expr: num(0), value: 0 });
  const exact = found.approx || Math.abs(v) > 1e9 ? null : toNotebook(found.expr);
  const plain = exact !== null && /^-?\d+$/.test(exact);
  return { expression, exact, decimal: plain ? null : decimalTex(v), ends: false, value: exact === null ? num(v) : found!.expr };
}
/** Number() of a very long numerator or denominator is infinite, and their ratio isn't. */
function divide({ n, d }: Ratio): number {
  const cut = Math.max(0, d.toString().length - 300);
  const k = 10n ** BigInt(cut);
  return Number(n / k) / Number(d / k);
}
/** tan 90° is a huge number because π is rounded. */
export const poles = (e: Expr): boolean => (e.t === "call" ? /^(tan|cot)$/.test(e.fn) || e.args.some(poles) : e.t === "neg" ? poles(e.a) : e.t === "bin" ? poles(e.a) || poles(e.b) : false);

function reason(e: Expr): string {
  const bad = (x: Expr): string | null => {
    const inner = x.t === "neg" ? bad(x.a) : x.t === "bin" ? (bad(x.a) ?? bad(x.b)) : x.t === "call" ? x.args.map(bad).find(Boolean) ?? null : null;
    if (inner) return inner;
    if (x.t === "bin" && x.op === "/" && Math.abs(evaluate(x.b, {})) < 1e-15) return "אי אפשר לחלק באפס";
    if (x.t !== "call") return null;
    const v = evaluate(x.args[x.args.length - 1], {});
    if (x.fn === "sqrt" && v < 0) return "אין שורש ריבועי למספר שלילי";
    if (/^(ln|lg|log)$/.test(x.fn) && v <= 0) return "לוגריתם מוגדר רק למספר חיובי";
    if (/^a(sin|cos)$/.test(x.fn) && Math.abs(v) > 1) return "הערך צריך להיות בין 1- ל-1";
    if (/^(tan|cot)$/.test(x.fn)) return "הטנגנס לא מוגדר בזווית הזאת";
    return x.fn === "fact" ? "עצרת מוגדרת רק למספר שלם שאינו שלילי" : null;
  };
  return bad(e) ?? (evaluate(e, {}) === Infinity || evaluate(e, {}) === -Infinity ? "התוצאה גדולה מדי" : "הביטוי לא מוגדר");
}

/** Four digits after the point are enough on the board. */
export const shorter = (r: Result): Result => {
  const v = Number(r.decimal);
  if (r.decimal === null || r.ends || !Number.isFinite(v)) return r;
  return { ...r, decimal: Math.abs(v) >= 0.01 ? String(Number(v.toFixed(4))) : String(Number(v.toPrecision(4))) };
};
/** The whole line, or the answer alone. */
export function lineOf(r: Result, whole: boolean): string {
  const answer = r.exact ?? r.decimal!;
  if (!whole) return answer;
  const same = r.exact === r.expression;
  const about = r.decimal === null ? "" : `${r.ends ? "=" : "\\approx "}${r.decimal}`;
  return r.exact === null || same ? `${r.expression}${about}` : `${r.expression}=${r.exact}${about}`;
}
