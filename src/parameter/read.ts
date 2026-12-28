import { fromPoly, hasVariable, toPoly, trim, type Poly } from "../analysis/poly";
import { bin, call, evaluate, num, parseExpr, variable, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { NoWay, tex, writePoly } from "../steps/common";
import { logOf } from "./inside";
import { written } from "../steps/radical";
import type { Relation } from "../steps/inequality";
import { ring, stretch, termsOfRing, times, toRing, type Ring } from "../steps/ring";

export type Sign = "=" | Relation;
/** The unknown inside a square, a power, a root or an absolute value: t = x², t = 2^x. */
export interface Inside {
  t: string;
  expr: Expr;
  /** How many values of x a value of t gives. */
  count: (t: number) => number;
  /** In words, for the explanation. */
  why: string;
  /** Only positive (or non-negative) values of t give a solution. */
  positive: "yes" | "zero" | "no";
  /** x that gives this t, or the positive one of the two. */
  back: (t: Expr) => Expr;
  both?: true;
  /** t goes down when x goes up. */
  falls?: boolean;
  /** x begins at zero. */
  start?: "open" | "closed";
}
/** L rel R with an unknown and a parameter, as a polynomial of the unknown whose coefficients are polynomials of the parameter. */
export interface Given {
  L: Expr;
  R: Expr;
  rel: Sign;
  x: string;
  m: string;
  /** From the lowest power to the highest. */
  c: Poly[];
  inside: Inside | null;
  /** L − R with numbers. */
  value: (x: number, m: number) => number;
}

const RELATION = /\\leqslant|\\geqslant|\\leq?(?![a-zA-Z])|\\geq?(?![a-zA-Z])|\\lt(?![a-zA-Z])|\\gt(?![a-zA-Z])|≤|≥|<|>|=/g;
const signOf = (s: string): Sign => (s === "=" ? "=" : /^(\\l[te]|\\leq|≤|<)/.test(s) ? (/lt|</.test(s) ? "<" : "\\le ") : /gt|>/.test(s) ? ">" : "\\ge ");

export function lettersOf(e: Expr): string[] {
  const out = new Set<string>();
  const go = (x: Expr) => {
    if (x.t === "var") out.add(x.name);
    else if (x.t === "neg") go(x.a);
    else if (x.t === "bin") { go(x.a); go(x.b); }
    else if (x.t === "call") x.args.forEach(go);
  };
  go(e);
  return [...out];
}

/** Reads the exercise. The unknown is x when there is one. */
export function readGiven(latex: string): Given {
  const s = latex.trim().replace(/[.,;]\s*$/, "").replace(/\\left(?=[<>])|\\right(?=[<>])/g, "");
  const signs = [...s.matchAll(RELATION)];
  if (signs.length !== 1) throw new NoWay(signs.length ? "כאן כותבים משוואה אחת או אי־שוויון אחד" : "צריך לכתוב משוואה או אי־שוויון, למשל x² − (m+1)x + m = 0");
  const read = (part: string) => {
    if (!part.trim()) throw new NoWay("חסר אגף אחד");
    return parseExpr(latexToGgb(part).ggb);
  };
  const [L, R] = [read(s.slice(0, signs[0].index)), read(s.slice(signs[0].index + signs[0][0].length))];
  const letters = lettersOf(bin("-", L, R));
  if (letters.length < 2) throw new NoWay("אין כאן פרמטר. משוואה עם נעלם אחד פותרים בכלי \"משוואות, גבולות ונגזרות בצעדים\"");
  if (letters.length > 2) throw new NoWay(`יש כאן יותר מפרמטר אחד (${letters.join(", ")})`);
  const x = letters.includes("x") ? "x" : letters.find((l) => /[tyz]/.test(l)) ?? letters[0];
  const m = letters.find((l) => l !== x)!;
  const D = bin("-", L, R);
  const { c, inside } = polynomialIn(D, x, m);
  return { L, R, rel: signOf(signs[0][0]), x, m, c, inside, value: (a, b) => evaluate(D, { [x]: a, [m]: b }) };
}

const powersOf = (e: Expr, x: string): { base: number; exponent: Poly }[] | null => {
  const out: { base: number; exponent: Poly }[] = [];
  let ok = true;
  const go = (y: Expr) => {
    if (y.t === "neg") go(y.a);
    else if (y.t === "call") y.args.forEach(go);
    else if (y.t === "bin") {
      if (y.op === "^" && lettersOf(y.b).includes(x)) {
        const p = toPoly(y.b, x);
        if (hasVariable(y.a) || !p || lettersOf(y.b).length > 1 || p.length !== 2) ok = false;
        else out.push({ base: evaluate(y.a, {}), exponent: p });
      } else { go(y.a); go(y.b); }
    }
  };
  go(e);
  return ok ? out : null;
};

function polynomialIn(D: Expr, x: string, m: string): Pick<Given, "c" | "inside"> {
  const Rg = ring(2);
  const [X, M] = [Rg.letter(0), Rg.letter(1)];
  const plain = toRing(D, 2, (e) => (e.t === "var" ? (e.name === x ? X : M) : null));
  if (plain) {
    const c = coefficients(plain);
    // x⁴ − 2mx² + m = 0
    if (c.length === 5 && !c[1].some(Boolean) && !c[3].some(Boolean)) {
      return { c: [c[0], c[2], c[4]], inside: { t: x === "t" ? "u" : "t", expr: bin("^", variable(x), num(2)), count: (t) => (t > 1e-9 ? 2 : t > -1e-9 ? 1 : 0), why: `$t=${x}^2$ לא יכול להיות שלילי. כל $t$ חיובי נותן שני פתרונות, ו-$t=0$ נותן אחד`, positive: "zero", both: true, back: (e) => call("sqrt", e) } };
    }
    if (c.length > 3) throw new NoWay(`הנעלם ${x} מופיע כאן בחזקה גבוהה מ-2. הכלי חוקר משוואות ממעלה ראשונה ושנייה, ומשוואות שמגיעות אליהן בהצבה`);
    return { c, inside: null };
  }
  const t = x === "t" ? "u" : "t";
  // t = a^x
  const powers = powersOf(D, x);
  if (powers?.length) {
    const base = powers.map((p) => p.base).reduce((a, b) => Math.min(a, b));
    const steps = powers.map((p) => (Math.log(p.base) / Math.log(base)) * p.exponent[1]);
    const unit = Math.min(...steps.map(Math.abs));
    if (unit > 1e-9 && steps.every((k) => k > 0 && Math.abs(k / unit - Math.round(k / unit)) < 1e-9)) {
      const read = toRing(D, 2, (e) => {
        if (e.t === "var") return e.name === m ? M : null;
        if (e.t !== "bin" || e.op !== "^" || !hasVariable(e.b)) return null;
        const p = toPoly(e.b, x);
        if (!p) return null;
        const a = evaluate(e.a, {});
        return stretch(repeat(X, Math.round(((Math.log(a) / Math.log(base)) * p[1]) / unit), Rg.constant(1)), a ** p[0]);
      });
      if (read) {
        const c = coefficients(read);
        if (c.length <= 3) {
          const name: Expr = Math.abs(base - Math.E) < 1e-12 ? { t: "const", name: "e" } : written(base).expr;
          const expr = bin("^", name, fromPoly([0, unit], x));
          return { c, inside: { t, expr, count: (v) => (v > 1e-9 ? 1 : 0), why: `$t=${tex(expr)}$ הוא תמיד חיובי. כל $t$ חיובי נותן פתרון אחד`, positive: "yes", falls: base < 1, back: logOf(name, unit) } };
        }
      }
    }
  }
  const find = (fn: string) => {
    const same = (e: Expr) => e.t === "call" && e.fn === fn && e.args[0].t === "var" && e.args[0].name === x;
    const read = toRing(D, 2, (e) => (same(e) ? X : e.t === "var" ? (e.name === m ? M : fn === "sqrt" ? times(X, X) : null) : fn === "abs" && e.t === "bin" && e.op === "^" && e.a.t === "var" && e.a.name === x && evaluate(e.b, {}) === 2 ? times(X, X) : null));
    const c = read && coefficients(read);
    return c && c.length <= 3 ? c : null;
  };
  const root = find("sqrt");
  if (root) return { c: root, inside: { t, expr: parseExpr(`sqrt(${x})`), count: (v) => (v > -1e-9 ? 1 : 0), why: `$t=\\sqrt{${x}}$ לא יכול להיות שלילי. כל $t\\ge 0$ נותן פתרון אחד`, positive: "zero", start: "closed", back: (e) => bin("^", e, num(2)) } };
  const abs = find("abs");
  if (abs) return { c: abs, inside: { t, expr: parseExpr(`abs(${x})`), count: (v) => (v > 1e-9 ? 2 : v > -1e-9 ? 1 : 0), why: `$t=|${x}|$ לא יכול להיות שלילי. כל $t$ חיובי נותן שני פתרונות, ו-$t=0$ נותן אחד`, positive: "zero", both: true, back: (e) => e } };
  const log = find("ln");
  if (log) return { c: log, inside: { t, expr: parseExpr(`ln(${x})`), count: () => 1, why: `$t=\\ln ${x}$ יכול להיות כל מספר, וכל $t$ נותן פתרון אחד`, positive: "no", start: "open", back: (e) => bin("^", { t: "const", name: "e" }, e) } };
  throw new NoWay("הכלי חוקר משוואות ממעלה ראשונה ושנייה, ומשוואות שמגיעות אליהן בהצבה כמו $t=x^2$ או $t=2^x$. אם יש מכנה, צריך לכפול בו קודם".replace(/\$/g, ""));
}
const repeat = (a: Ring, n: number, one: Ring) => Array.from({ length: n }).reduce<Ring>((s) => times(s, a), one);

/** The coefficients of 1, x, x²…, each one a polynomial of the parameter. */
function coefficients(r: Ring): Poly[] {
  const out: Poly[] = [];
  for (const { powers: [i, j], c } of termsOfRing(r)) {
    while (out.length <= i) out.push([]);
    while (out[i].length <= j) out[i].push(0);
    out[i][j] += c;
  }
  if (!out.length) throw new NoWay("שני האגפים שווים לכל ערך");
  return out.map((p) => { const t = trim(p); return t.length ? t : [0]; });
}

/** (m − 1)x² − 2mx + m + 3 */
export function writeIn(c: readonly Poly[], m: string, x: string): string {
  let out = "";
  for (let i = c.length - 1; i >= 0; i--) {
    const p = c[i];
    const count = p.filter(Boolean).length;
    if (!count) continue;
    const tail = i === 0 ? "" : i === 1 ? x : `${x}^{${i}}`;
    const minus = p[p.length - 1] < 0;
    const q = minus ? p.map((k) => -k) : p;
    const body = count > 1 ? (i === 0 ? writePoly(p, m) : `\\left(${writePoly(q, m)}\\right)`) : writePoly(q, m) === "1" && i ? "" : writePoly(q, m);
    if (count > 1 && i === 0) out += /^-/.test(body) || !out ? body : `+${body}`;
    else out += `${minus ? "-" : out ? "+" : ""}${body}${tail && body && !/\)$/.test(body) ? " " : ""}${tail}`;
  }
  return out || "0";
}
