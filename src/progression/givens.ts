import { fromPoly, trim, type Poly } from "../analysis/poly";
import { bin, call, evaluate, num, parseExpr, variable, type Expr } from "../investigate/expr";
import { fraction, NoWay, ratio, tex } from "../steps/common";
import { written } from "../steps/radical";

/** arith: a₁ and d. geo: a₁ and q. inf: geometric with |q| < 1 and an infinite sum. */
export type Kind = "arith" | "geo" | "inf";
export interface Given { L: Expr; R: Expr; latex: string }

export const A1 = variable("a_{1}");
export const N = variable("n");
export const STEP = { arith: "d", geo: "q", inf: "q" } as const;
/** The sums of an infinite sequence, and how each one is written. */
const SPECIAL: Record<string, string> = { E: String.raw`S_{\text{זוגיים}}`, O: String.raw`S_{\text{אי־זוגיים}}`, R: String.raw`S_{\text{ריבועים}}` };
export const show = (e: Expr) => tex(e).replace(/(?<![\w{\\])([EOR])(?![\w}])/g, (_, c: string) => SPECIAL[c]);

/** a_3, a3, a_{3}, S10, S_n: how a teacher types them in a small field. */
export function readForm(raw: string, kind: Kind): Expr {
  const s = raw
    .trim()
    .replace(/−/g, "-")
    .replace(/[·×]/g, "*")
    .replace(/√\s*(\d+(?:\.\d+)?|\([^)]*\))/g, (_, x: string) => `sqrt(${x.replace(/^\(|\)$/g, "")})`)
    .replace(/([aS])\s*_?\s*(?:\{\s*(\d+|n)\s*\}|(\d+|n)(?![a-z\d]))/g, (_, c: string, x?: string, y?: string) => ` ${c}_{${x ?? y}} `);
  let e: Expr;
  try {
    e = parseExpr(s);
  } catch {
    throw new NoWay(`לא הצלחתי לקרוא את "${raw.trim()}". כותבים למשל a_3=7 או S_10=120`);
  }
  for (const v of namesOf(e)) {
    const index = /^[aS]_\{(\d+|n)\}$/.exec(v);
    if (index) {
      if (index[1] !== "n" && (Number(index[1]) < 1 || Number(index[1]) > 200)) throw new NoWay("המקום של איבר צריך להיות בין 1 ל-200");
      if (index[1] === "n" && kind === "inf") throw new NoWay("בסדרה אינסופית כותבים S לסכום כל האיברים");
      continue;
    }
    if (v === "n" || v === STEP[kind]) continue;
    if (kind === "inf" && /^[SEOR]$/.test(v)) continue;
    if (v === "S") throw new NoWay("סכום של כל האיברים (S) יש רק בסדרה הנדסית אינסופית. לסכום של 10 איברים כותבים S_10");
    if (v === "d" || v === "q") throw new NoWay(v === "d" ? "בסדרה הנדסית יש מנה q, ולא הפרש d" : "בסדרה חשבונית יש הפרש d, ולא מנה q");
    throw new NoWay(`לא מכיר את ${v}. אפשר להשתמש ב-a_k, ב-S_k, ב-${STEP[kind]} וב-n`);
  }
  return e;
}
export function namesOf(e: Expr, out = new Set<string>()): Set<string> {
  if (e.t === "var") out.add(e.name);
  else if (e.t === "neg") namesOf(e.a, out);
  else if (e.t === "bin") { namesOf(e.a, out); namesOf(e.b, out); }
  else if (e.t === "call") e.args.forEach((x) => namesOf(x, out));
  return out;
}

export function readGivens(text: string, kind: Kind): Given[] {
  const parts = text.split(/[;\n]|,(?!\d)/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new NoWay("חסרים נתונים. כותבים למשל a_3=7; S_10=120");
  return parts.map((p) => {
    const sides = p.split("=");
    if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) throw new NoWay(`כל נתון הוא שוויון, כמו a_3=7. לא הצלחתי לקרוא את "${p}"`);
    const [L, R] = sides.map((s) => readForm(s, kind));
    return { L, R, latex: `${show(L)}=${show(R)}` };
  });
}
export const readAsks = (text: string, kind: Kind): Expr[] => text.split(/[;,\n]/).map((s) => s.trim()).filter(Boolean).map((s) => readForm(s, kind));

/** Every a_k and S_k in terms of a₁ and d or q, as the formula sheet writes them. */
export function inFormulas(e: Expr, kind: Kind): Expr {
  const go = (x: Expr): Expr => {
    if (x.t === "neg") return { t: "neg", a: go(x.a) };
    if (x.t === "bin") return bin(x.op, go(x.a), go(x.b));
    if (x.t === "call") return call(x.fn, ...x.args.map(go));
    if (x.t !== "var") return x;
    const m = /^([aS])_\{(\d+|n)\}$/.exec(x.name);
    const s = variable(STEP[kind]);
    if (!m) {
      if (kind !== "inf") return x;
      const under = bin("-", num(1), x.name === "S" ? s : bin("^", s, num(2)));
      if (x.name === "S" || x.name === "O") return bin("/", A1, under);
      if (x.name === "E") return bin("/", bin("*", A1, s), under);
      if (x.name === "R") return bin("/", bin("^", A1, num(2)), under);
      return x;
    }
    const at = m[2] === "n" ? N : num(Number(m[2]));
    const less = m[2] === "n" ? bin("-", N, num(1)) : num(Number(m[2]) - 1);
    const one = m[2] === "1";
    if (one) return A1;
    if (m[1] === "a") return kind === "arith" ? bin("+", A1, bin("*", m[2] === "2" ? num(1) : less, s)) : bin("*", A1, m[2] === "2" ? s : bin("^", s, less));
    if (kind === "arith") return bin("/", bin("*", at, bin("+", bin("*", num(2), A1), bin("*", m[2] === "2" ? num(1) : less, s))), num(2));
    return bin("/", bin("*", A1, bin("-", bin("^", s, at), num(1))), bin("-", s, num(1)));
  };
  return go(e);
}

/** The value of an expression, by adding the terms one by one and not by the formulas. */
export function valueOf(e: Expr, kind: Kind, a1: number, step: number, n?: number): number {
  const term = (k: number) => (kind === "arith" ? a1 + (k - 1) * step : a1 * step ** (k - 1));
  const env: Record<string, number> = { [STEP[kind]]: step };
  for (const v of namesOf(e)) {
    const m = /^([aS])_\{(\d+|n)\}$/.exec(v);
    if (m) {
      const k = m[2] === "n" ? n ?? NaN : Number(m[2]);
      env[v] = m[1] === "a" ? term(k) : Array.from({ length: k || 0 }, (_, i) => term(i + 1)).reduce((s, x) => s + x, 0);
    } else if (v === "n") env[v] = n ?? NaN;
    else if (/^[SEOR]$/.test(v)) {
      let sum = 0;
      for (let k = 1; k <= 20000; k++) {
        const t = term(k);
        if (v === "S" || (v === "E" && k % 2 === 0) || (v === "O" && k % 2 === 1)) sum += t;
        if (v === "R") sum += t * t;
        if (Math.abs(t) < 1e-18) break;
      }
      env[v] = sum;
    }
  }
  return evaluate(e, env);
}

const smallFraction = (v: number) => {
  const f = Math.abs(v) > 1e-6 ? fraction(v, 60000) : null;
  return f && Math.abs(f[0] / f[1] - v) < 1e-12 ? f : null;
};
/** A number of a sequence: 3/512 stays a fraction, and a tiny one is written with a power of 10. */
export function W(v: number): string {
  if (Math.abs(v) < 1e-13) return "0";
  if (Math.abs(v) < 1) {
    const f = smallFraction(v);
    if (f) return tex(ratio(f[0], f[1]));
    if (Math.abs(v) < 1e-3) { const [m, p] = v.toExponential(3).split("e"); return `${Number(m)}\\cdot 10^{${Number(p)}}`; }
  }
  if (Math.abs(v) >= 1e15) { const [m, p] = v.toExponential(4).split("e"); return `${Number(m)}\\cdot 10^{${Number(p)}}`; }
  return tex(written(v).expr);
}
export const exact = (v: number) => (Math.abs(v) < 1 && !!smallFraction(v)) || Math.abs(v) < 1e-13 || (Math.abs(v) >= 1e-3 && Math.abs(v) < 1e15 && written(v).exact);
export const eq = (v: number) => `${exact(v) ? "=" : "\\approx "}${W(v)}`;
export const paren = (v: number) => { const s = W(v); return s.startsWith("-") || /[+-]/.test(s.replace(/\{[^{}]*\}/g, "")) ? `\\left(${s}\\right)` : s; };
/** The base of a power. */
export const base = (v: number) => (v < 0 || !Number.isInteger(v) ? `\\left(${W(v)}\\right)` : W(v));
export const writeQ = (p: Poly) => tex(fromPoly(trim(p), "q"));
