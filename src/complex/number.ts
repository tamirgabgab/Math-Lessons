import { paren as realParen, W } from "../analytic/curve";
import { abs, arg, cx, polar, type Complex } from "../draw/complex";
import type { Expr } from "../investigate/expr";
import { latexToGgb, LatexConvertError } from "../solve/latexToGgb";
import { parseExpr } from "../investigate/expr";
import { fraction, NoWay } from "../steps/common";
import { written } from "../steps/radical";

/** Complex numbers: the operations, the way they are written, and reading an expression with z, \overline z, |z| and cis. */

export { abs, arg, cx, polar, W, type Complex };
const r = String.raw;
export const zero = (v: number) => Math.abs(v) < 1e-9;
export const add = (a: Complex, b: Complex): Complex => cx(a.re + b.re, a.im + b.im);
export const minus = (a: Complex, b: Complex): Complex => cx(a.re - b.re, a.im - b.im);
export const mul = (a: Complex, b: Complex): Complex => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const conj = (a: Complex): Complex => cx(a.re, -a.im + 0);
export const div = (a: Complex, b: Complex): Complex => {
  const d = b.re ** 2 + b.im ** 2;
  if (d < 1e-18) throw new NoWay("יש כאן חלוקה באפס");
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
export const isNone = (z: Complex) => abs(z) < 1e-9;
export const near = (a: Complex, b: Complex) => abs(minus(a, b)) < 1e-7 * (1 + abs(a) + abs(b));
export const power = (z: Complex, n: number): Complex => {
  let out = cx(1);
  for (let i = 0; i < Math.abs(n); i++) out = mul(out, z);
  return n < 0 ? div(cx(1), out) : out;
};
export const isReal = (z: Complex) => zero(z.im);
export const exact = (z: Complex) => written(z.re).exact && written(z.im).exact;

const long = (s: string) => /[+-]/.test(s.replace(/\{[^{}]*\}/g, "").slice(1));
/** 3 − 2i, i√2, ½ + (√3/2)i */
export function C(z: Complex): string {
  const [a, b] = [zero(z.re) ? 0 : z.re, zero(z.im) ? 0 : z.im];
  if (b === 0) return W(a);
  const size = W(Math.abs(b));
  const im = size === "1" ? "i" : long(size) ? r`\left(${size}\right)i` : /\\sqrt\{\d+\}$/.test(size) && !size.includes("frac") ? size.replace(/ ?(\\sqrt\{\d+\})$/, "$1\\,i") : `${size}i`;
  return a === 0 ? `${b < 0 ? "-" : ""}${im}` : `${W(a)}${b < 0 ? "-" : "+"}${im}`;
}
/** In brackets when it's a sum or starts with a minus. */
export const paren = (z: Complex) => { const s = C(z); return s.startsWith("-") || long(s) || (!zero(z.im) && !zero(z.re)) ? r`\left(${s}\right)` : s; };
export { realParen };
export const eq = (z: Complex) => `${exact(z) ? "=" : r`\approx `}${C(z)}`;
/** k·name: 2z, −z, (1+i)z */
export const times = (k: Complex, name: string) => (near(k, cx(1)) ? name : near(k, cx(-1)) ? `-${name}` : `${!zero(k.re) && !zero(k.im) ? r`\left(${C(k)}\right)` : C(k)}${name}`);
/** Σ terms, where a term that starts with a minus isn't added with a plus. */
export const joined = (terms: readonly string[]) => terms.filter((t) => t !== "0").map((t, i) => (i && !t.startsWith("-") ? `+${t}` : t)).join("") || "0";
/** A polynomial in z, the coefficients from the lowest power. */
export const polyTex = (p: readonly Complex[], v = "z") =>
  joined(p.map((c, i) => [c, i] as const).reverse().filter(([c]) => !isNone(c)).map(([c, i]) => (i === 0 ? (zero(c.re) || zero(c.im) ? C(c) : C(c)) : times(c, i === 1 ? v : `${v}^{${i}}`))));

export const degreesTex = (d: number) => r`${Number(d.toFixed(2))}^{\circ}`;
/** A number in the second power: 3², (−2)², (√3)² */
const power2 = (s: string) => `${/^(\d+(\.\d+)?|i)$/.test(s) ? s : r`\left(${s}\right)`}^2`;
export const sq = (v: number) => power2(W(v));
export const sqC = (z: Complex) => power2(C(z));
const niceAngle = (d: number) => Math.abs(d - Number(d.toFixed(2))) < 1e-7;
export const cis = (radius: number, d: number) => r`${zero(radius - 1) ? "" : W(radius)}\operatorname{cis}\left(${degreesTex(d)}\right)`;
export const eqCis = (z: Complex) => `${niceAngle(arg(z)) && written(abs(z)).exact ? "=" : r`\approx `}${cis(abs(z), arg(z))}`;
export const eqDegrees = (d: number) => `${niceAngle(d) ? "=" : r`\approx `}${degreesTex(d)}`;
export const eqReal = (v: number) => `${written(v).exact ? "=" : r`\approx `}${W(v)}`;
/** 1/2, for an exponent. */
export const isFraction = (v: number) => fraction(v, 60) !== null;

// ---------- reading ----------

/** The functions of this tool travel through the reader under the names of functions that it doesn't use. */
const STAND_IN: Record<string, string> = { sinh: "conj", cosh: "Re", tanh: "Im", exp: "cis" };
function rename(e: Expr): Expr {
  if (e.t === "neg") return { ...e, a: rename(e.a) };
  if (e.t === "bin") {
    const [a, b] = [rename(e.a), rename(e.b)];
    // 2cis40 · 3cis110: the 3 belongs to what comes after it
    if (e.op === "*" && b.t === "call" && b.fn === "cis" && a.t === "bin" && a.op === "*" && holds(a.a, "cis") && literal(a.b)) return { ...e, a: a.a, b: { ...e, a: a.b, b } };
    return { ...e, a, b };
  }
  if (e.t === "call") return { ...e, fn: STAND_IN[e.fn] ?? e.fn, args: e.args.map(rename) };
  return e;
}
/** \overline{z+1} with nested braces */
function overlines(s: string): string {
  const m = /\\(?:overline|bar|widebar|conj)\s*/.exec(s);
  if (!m) return s;
  const from = m.index + m[0].length;
  let end = from + 1;
  if (s[from] === "{") for (let depth = 1; end < s.length && depth; end++) depth += s[end] === "{" ? 1 : s[end] === "}" ? -1 : 0;
  const inside = s[from] === "{" ? s.slice(from + 1, end - 1) : s.slice(from, end);
  return `${s.slice(0, m.index)}\\sinh\\left(${overlines(inside)}\\right)${overlines(s.slice(end))}`;
}
/** `letters`: real coefficients that may appear beside z. */
export function readComplex(latex: string, letters: readonly string[] = []): Expr {
  const s = overlines(latex)
    .replace(/\\(?:operatorname|mathrm|text|mathit)\s*\{\s*(cis|Re|Im)\s*\}/g, "$1")
    .replace(/\\(?:Re|real|mathfrak\{R\})(?![a-z])/g, "Re").replace(/\\(?:Im|imaginary|mathfrak\{I\})(?![a-z])/g, "Im")
    .replace(/Re\s*z(?![a-z])/g, "Re(z)").replace(/Im\s*z(?![a-z])/g, "Im(z)")
    .replace(/(\d+(?:\.\d+)?)\s*(?:\^\s*\{?\s*\\circ\s*\}?|°|\\degree)/g, "{\\frac{$1\\pi}{180}}")
    .replace(/(?<![a-zA-Z\\])cis/g, "\\exp ").replace(/(?<![a-zA-Z\\])Re/g, "\\cosh ").replace(/(?<![a-zA-Z\\])Im/g, "\\tanh ");
  if (!s.trim()) throw new LatexConvertError("מקלידים כאן ביטוי");
  let e: Expr;
  try {
    e = rename(parseExpr(latexToGgb(s).ggb));
  } catch (x) {
    if (x instanceof LatexConvertError) throw x;
    throw new NoWay("לא הצלחתי לקרוא את הביטוי. אפשר לכתוב למשל (3+2i)/(1-i)");
  }
  const strange = lettersOf(e).filter((n) => n !== "i" && n !== "z" && !letters.includes(n));
  if (strange.length) throw new NoWay(`הנעלם כאן הוא z, ואין מה לעשות עם האות ${strange[0]}`);
  return e;
}
export function lettersOf(e: Expr, out: string[] = []): string[] {
  if (e.t === "var") { if (!out.includes(e.name)) out.push(e.name); } else if (e.t === "neg") lettersOf(e.a, out);
  else if (e.t === "bin") { lettersOf(e.a, out); lettersOf(e.b, out); } else if (e.t === "call") e.args.forEach((x) => lettersOf(x, out));
  return out;
}
export const hasZ = (e: Expr) => lettersOf(e).includes("z");
const hasPi = (e: Expr): boolean => e.t === "const" ? e.name === "pi" : e.t === "neg" ? hasPi(e.a) : e.t === "bin" ? hasPi(e.a) || hasPi(e.b) : e.t === "call" && e.args.some(hasPi);
/** The angle of cis in degrees: cis 60 and cis(60°) are the same, and cis(π/3) is in radians. */
export const cisAngle = (e: Expr) => { const v = value(e).re; return hasPi(e) ? (v * 180) / Math.PI : v; };

/** The value with numbers, for a given z. */
/** i and −i: their powers go around, so any whole power is short. */
export const unit = (e: Expr): boolean => (e.t === "neg" ? unit(e.a) : e.t === "var" && e.name === "i");

export function value(e: Expr, z: Complex = cx(NaN)): Complex {
  switch (e.t) {
    case "num": return cx(e.v);
    case "const": return cx(e.name === "pi" ? Math.PI : Math.E);
    case "var": return e.name === "i" ? cx(0, 1) : z;
    case "neg": return cx(-value(e.a, z).re + 0, -value(e.a, z).im + 0);
    case "bin": {
      const [a, b] = [value(e.a, z), value(e.b, z)];
      if (e.op === "+") return add(a, b);
      if (e.op === "-") return minus(a, b);
      if (e.op === "*") return mul(a, b);
      if (e.op === "/") return div(a, b);
      if (!zero(b.im) || !Number.isInteger(b.re) || (Math.abs(b.re) > 200 && !unit(e.a))) throw new NoWay("אפשר להעלות כאן רק בחזקה שלמה");
      return power(a, b.re);
    }
    case "call": {
      if (e.fn === "cis") return polar(1, cisAngle(e.args[0]));
      const a = value(e.args[0], z);
      if (e.fn === "conj") return conj(a);
      if (e.fn === "Re") return cx(a.re);
      if (e.fn === "Im") return cx(a.im);
      if (e.fn === "abs") return cx(abs(a));
      if (!isReal(a)) throw new NoWay("הפונקציה פועלת כאן רק על מספר ממשי");
      if (e.fn === "sqrt") return a.re < 0 ? cx(0, Math.sqrt(-a.re)) : cx(Math.sqrt(a.re));
      if (e.fn === "sin" || e.fn === "cos") return cx(Math[e.fn](a.re));
      throw new NoWay(`הכלי לא מכיר כאן את הפונקציה ${e.fn}`);
    }
  }
}

/** Writes the tree: z − 2i, |z + 1|, \overline z. */
export function show(e: Expr): string {
  const sum = (x: Expr) => x.t === "neg" || (x.t === "bin" && (x.op === "+" || x.op === "-"));
  const wrap = (x: Expr) => (sum(x) ? r`\left(${show(x)}\right)` : show(x));
  if (!hasZ(e) && !holds(e, "cis")) { const v = value(e); if (literal(e)) return C(v); }
  switch (e.t) {
    case "num": return W(e.v);
    case "const": return e.name === "pi" ? r`\pi` : "e";
    case "var": return e.name;
    case "neg": return `-${wrap(e.a)}`;
    case "bin":
      if (e.op === "+") return joined([show(e.a), show(e.b)]);
      if (e.op === "-") return `${show(e.a)}-${wrap(e.b)}`;
      if (e.op === "/") return r`\frac{${show(e.a)}}{${show(e.b)}}`;
      if (e.op === "^") return `${e.a.t === "var" || e.a.t === "num" || (e.a.t === "call" && e.a.fn === "abs") ? show(e.a) : r`\left(${show(e.a)}\right)`}^{${show(e.b)}}`;
      return `${wrap(e.a)}${/^\d|^\\frac/.test(wrap(e.b)) ? r`\cdot ` : ""}${wrap(e.b)}`;
    case "call":
      if (e.fn === "conj") return r`\overline{${show(e.args[0])}}`;
      if (e.fn === "abs") return r`\left|${show(e.args[0])}\right|`;
      if (e.fn === "sqrt") return r`\sqrt{${show(e.args[0])}}`;
      if (e.fn === "cis") return r`\operatorname{cis}\left(${degreesTex(cisAngle(e.args[0]))}\right)`;
      if (e.fn === "sin" || e.fn === "cos") return `\\${e.fn} ${degreesTex((value(e.args[0]).re * 180) / Math.PI)}`;
      return r`\operatorname{${e.fn}}\left(${show(e.args[0])}\right)`;
  }
}
const holds = (e: Expr, fn: string): boolean => (e.t === "call" ? e.fn === fn || e.args.some((x) => holds(x, fn)) : e.t === "neg" ? holds(e.a, fn) : e.t === "bin" && (holds(e.a, fn) || holds(e.b, fn)));
/** A number that is written as it is: 3, 2i, −½ + √3 i. There is nothing to calculate in it. */
export function literal(e: Expr): boolean {
  if (e.t === "num" || e.t === "const" || (e.t === "var" && e.name === "i")) return true;
  if (e.t === "neg") return literal(e.a);
  if (e.t === "call") return e.fn === "sqrt" && literal(e.args[0]) && isReal(value(e.args[0])) && value(e.args[0]).re >= 0;
  if (e.t !== "bin") return false;
  if (e.op === "+" || e.op === "-") return literal(e.a) && literal(e.b) && [e.a, e.b].filter((x) => !isReal(value(x))).length <= 1 && [e.a, e.b].filter((x) => isReal(value(x))).length <= 1;
  if (e.op === "*") return literal(e.a) && literal(e.b) && [e.a, e.b].some((x) => isReal(value(x))) && [e.a, e.b].every((x) => { const v = value(x); return zero(v.re) || zero(v.im); });
  if (e.op === "/") return literal(e.a) && literal(e.b) && isReal(value(e.b)) && !isNone(value(e.b)) && (zero(value(e.a).re) || zero(value(e.a).im));
  return false;
}
