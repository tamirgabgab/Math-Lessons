import { limitOf } from "../analysis/asymptotic";
import { asConstant, build, factorsOf, itemExpr, show, tidy, type Item } from "../analysis/factors";
import { inTerms } from "../analysis/integrate";
import { degree, fromPoly, hasVariable, scaled, toRational, total } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { normal } from "../analysis/settle";
import { cancel, expand, inverses, simplify } from "../analysis/simplify";
import { tex } from "../both/tidy";
import { lettersIn, map, readTyped } from "../calc/read";
import { bin, call, derive, evaluate, isConstant, num, parseExpr, substitute, variable, type Expr } from "../investigate/expr";
import { integralParts, latexToGgb } from "../solve/latexToGgb";
import { close, fraction, isSum } from "../steps/common";
import { greek } from "../steps/formula";
import { rootAt, valueAt } from "../study/base";
import { continued, lastOf, GENERAL } from "./last";

/** A substitution in an integral, up to the new integral: u = x²+1, or x = 2 sin t. Pure. */

export interface Changed { lines: string[]; notes: string[] }
export interface Integral { before: string; f: Expr; v: string; from?: string; to?: string }

const r = String.raw;
/** Points that the two integrals are compared at. The distant ones are for √(x−7). */
export const SAMPLES = [0.31, 0.52, 0.83, 1.21, 1.72, 2.65, 4.3, -0.43, -1.24, -2.35];
export const DISTANT = [5.9, 7.4, 11.3, 26.2, 103.7, -4.6, -7.4, -11.3, -26.2, -103.7];
/** Every letter has a value of its own, and the variable is x. */
export const known = (e: Expr, v = "", x = 0) => ({ ...Object.fromEntries(lettersIn(e).map((l) => [l, 1.13 + (l.charCodeAt(0) % 23) * 0.0371])), [v]: x });
const parse = (latex: string) => parseExpr(latexToGgb(latex).ggb);

/** The integral at the end of a line, with what is written before it: "I=" or "x e^x-". */
export function integralIn(latex: string): Integral | null {
  const last = lastOf(latex, "\\int");
  // an integral of an integral
  if (!last || /\\int(?![\s\S]*d\s*[a-zA-Z])/.test(last.head.replace(/\\(?!int)[a-zA-Z]+/g, " "))) return null;
  // \int \frac{dx}{x}
  const text = last.own.replace(/^(\\int(?:[_^](?:\{(?:[^{}]|\{[^{}]*\})*\}|\\?\w+))*\s*)\\[dt]?frac\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*?)(?:\\[,:;! ]|\s)*d([a-zA-Z])\}(\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\})\s*$/, (_, int: string, top: string, v: string, below: string) => `${int}\\frac{${top.trim() || "1"}}${below}\\,d${v}`);
  const parts = integralParts(text);
  if (!parts || /\\i*int/.test(parts.body) || (parts.from === undefined) !== (parts.to === undefined)) return null;
  if (GENERAL.test(parts.body)) return null;
  try {
    return { before: last.head, f: parse(parts.body), v: parts.variable, from: parts.from, to: parts.to };
  } catch {
    return null;
  }
}
export const holdsIntegral = (latex: string) => integralIn(latex) !== null;

const FUNCTIONS = "arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|cot|sqrt|exp|abs|ln";
const WORDS = new RegExp(`${FUNCTIONS}|pi|.`, "gi");
/** sin^2 x, and sin x */
const POWER = new RegExp(`(?<![a-z])(${FUNCTIONS})\\s*\\^\\s*(\\d+)\\s*(\\([^()]*\\)|\\d*\\s*[a-zα-ω](?![a-z(]))`, "gi");
const BARE = new RegExp(`(?<![a-z])(${FUNCTIONS})\\s+(\\d*\\s*[a-zα-ω])(?![a-z(])`, "gi");
/** One side of what was typed: 2sin t, ax^2, √x, e^x or LaTeX. */
export function side(typed: string): Expr {
  try {
    if (/[\\{]/.test(typed)) return parse(typed);
    const apart = typed.replace(/[a-zα-ω]+/gi, (word) => word.match(WORDS)!.join(" "));
    return readTyped(apart.replace(POWER, "($1($3))^$2").replace(BARE, "$1($2)").replace(/([a-zα-ω\d)])\s+(?=[a-zα-ω\d(])/gi, "$1*"), "any");
  } catch {
    throw new Error("לא הצלחתי לקרוא את ההצבה. דוגמאות: u=x^2+1, או x=2sin t");
  }
}
/** 1/(2√x), and not 1/2 · 1/√x. */
function joined(e: Expr): Expr {
  const { c, items } = factorsOf(e);
  const q = fraction(Math.abs(c), 60);
  const [up, down] = [items.filter((i) => i.power > 0), items.filter((i) => i.power < 0).map((i) => ({ ...i, power: -i.power }))];
  return q && q[1] > 1 && down.length ? scaled(Math.sign(c), bin("/", scaled(q[0], build(1, up)), scaled(q[1], build(1, down)))) : e;
}
const differential = (d: Expr, v: string) => { const e = joined(tidy(d, v)); return e.t === "num" && Math.abs(e.v) === 1 ? `${e.v < 0 ? "-" : ""}d${greek(v)}` : r`${isSum(e) ? r`\left(${tex(e)}\right)` : tex(e)}\,d${greek(v)}`; };
/** ∛x as a power, so that it joins with other powers. */
const powers = (e: Expr) => map(e, (x) => (x.t === "call" && (x.fn === "cbrt" || x.fn === "nroot") ? bin("^", x.args[0], bin("/", num(1), x.args[1] ?? num(3))) : x));
type Call = Extract<Expr, { t: "call" }>;
/** x is w, or twice w. */
const times = (k: 1 | 2, x: Expr, w: Expr, v: string) => close(asConstant(bin("/", x, w), v) ?? 0, k);
/** The other functions of the same angle, and of twice the angle, when u is sin, cos or tan of it. */
function sameAngle(e: Expr, wave: Call, v: string, U: Expr): Expr {
  const [w] = wave.args;
  const [sin, cos, square] = [call("sin", w), call("cos", w), bin("^", U, num(2))];
  const under = bin("+", num(1), square);
  const twice: Record<string, Expr> =
    wave.fn === "tan"
      ? { sin: bin("/", bin("*", num(2), U), under), cos: bin("/", bin("-", num(1), square), under), tan: bin("/", bin("*", num(2), U), bin("-", num(1), square)) }
      : { sin: bin("*", num(2), bin("*", sin, cos)), cos: wave.fn === "sin" ? bin("-", num(1), bin("*", num(2), square)) : bin("-", bin("*", num(2), square), num(1)) };
  const once: Record<string, Expr> = wave.fn === "tan" ? { cot: bin("/", num(1), U) } : { tan: bin("/", sin, cos), cot: bin("/", cos, sin) };
  return map(e, (x) => {
    if (x.t !== "call" || !/^(sin|cos|tan|cot)$/.test(x.fn)) return x;
    return (times(1, x.args[0], w, v) ? once[x.fn] : times(2, x.args[0], w, v) ? twice[x.fn] : null) ?? x;
  });
}

/** What 1 − sin² and its friends are the squares of, with a place where the square is 1. */
const SQUARES: readonly [string, 1 | -1, Expr][] = [
  ["cos", 1, num(0)], ["sin", 1, bin("/", { t: "const", name: "pi" }, num(2))], ["tan", 1, bin("/", { t: "const", name: "pi" }, num(4))], ["cos", -1, num(0)], ["sin", -1, bin("/", { t: "const", name: "pi" }, num(2))], ["cosh", 1, num(0)],
];
/** The product with 4 − 4sin²t written as 4cos²t, and √(y²) as y or −y, by its sign when v is `near`. */
function tidied(e: Expr, v: string, near = 0.7): Expr {
  const env = (x: number) => known(e, v, x);
  const f = factorsOf(powers(e));
  const items = f.items.flatMap((i): Item[] => {
    for (const [fn, power, one] of isSum(i.base) && !isConstant(i.base, v) ? SQUARES : []) {
      const h = call(fn, variable(v));
      const k = simplify(substitute(i.base, v, one), env(0.7));
      if (!SAMPLES.slice(0, 4).every((x) => { const y = evaluate(i.base, env(x)); return Math.abs(evaluate(k, env(x)) * evaluate(h, env(x)) ** (2 * power) - y) < 1e-9 * Math.abs(y); })) continue;
      return [{ base: k, power: i.power }, { base: h, power: 2 * power * i.power }];
    }
    // 1/t² − 1 = (1 − t²)/t²
    const q = isSum(i.base) ? toRational(i.base, v) : null;
    if (q && degree(q[1]) > 0) return q.map((p, k) => ({ base: normal(fromPoly(p, v), v), power: k ? -i.power : i.power }));
    return [{ base: normal(i.base, v), power: i.power }];
  });
  return simplify(build(f.c, items), env(near));
}

const closed = (h: Expr, u: string) => cancel(isSum(h) ? normal(h, u) : h, u);

/** e, which is multiplied by dx, as an expression in u = g(x). Throws the first part that still has x in it when there is no such expression. */
function inNew(e: Expr, g: Expr, v: string, u: string, near: number): Expr {
  const there = evaluate(g, known(g, v, near));
  const U = variable(u);
  const back = inverses(g, v, U);
  const wave = g.t === "call" && /^(sin|cos|tan)$/.test(g.fn) ? g : null;
  const one = (i: Item): Expr | null => {
    const plain = inTerms(itemExpr(i), g, v, u);
    if (plain) return plain;
    // cos²x with u = sin x, or with u = tan x
    if (wave && i.power % 2 === 0) {
      const square = bin("^", U, num(2));
      const is = (fn: string) => i.base.t === "call" && i.base.fn === fn && times(1, i.base.args[0], wave.args[0], v);
      const as = wave.fn === "tan" ? (is("cos") ? bin("/", num(1), bin("+", num(1), square)) : is("sin") ? bin("/", square, bin("+", num(1), square)) : null) : is("sin") || is("cos") ? bin("-", num(1), square) : null;
      if (as) return bin("^", as, num(i.power / 2));
    }
    // x itself, from the other direction. Two values of x for one u are good only when both give the same
    const ways = back.map((b) => tidied(substitute(itemExpr(i), v, b), u, there));
    const at = (w: Expr, x: number) => evaluate(w, known(w, u, x));
    const agree = SAMPLES.every((x) => { const all = ways.map((w) => at(w, x)).filter(Number.isFinite); return all.every((y) => Math.abs(y - all[0]) < 1e-9 * (1 + Math.abs(y))); });
    return ways.length && agree && !(Number.isNaN(there) ? /arc/ : /arc|\\left\|/).test(tex(ways[0])) ? ways[0] : null;
  };
  let left: Expr | null = null;
  const product = (x: Expr): Expr | null => {
    // tidied first: 2x+1 of the derivative and of the integral are one factor
    const { c, items } = factorsOf(tidied(wave ? sameAngle(x, wave, v, U) : x, v, near));
    const all = items.map((i) => { const h = one(i); if (!h) left ??= itemExpr(i); return h; });
    return all.every((h) => h !== null) ? tidied(all.reduce<Expr>((p, h) => bin("*", p, h!), num(c)), u, there) : null;
  };
  const whole = product(e);
  if (whole) return closed(whole, u);
  const first = left!;
  // (x + x³)/(2x): each term by itself
  const terms: Expr[] = [];
  const all = expand(e);
  if (all.length < 2 || !all.every((t) => { const h = product(t); if (h) terms.push(h); return h; })) throw new Error(`אחרי ההצבה נשאר $${tex(first)}$ שאי אפשר לכתוב בעזרת $${greek(u)}$. כדאי לבחור הצבה אחרת.`);
  return closed(normal(total(terms), u), u);
}

/** `letters`: it depends on a letter, and the value is only for the checks. */
interface End { tex: string; value: number; letters?: boolean }
const FAR = /^\s*([+-]?)\s*\\infty\s*$/;
export function endOf(latex: string): End & { e: Expr | null } {
  const far = FAR.exec(latex);
  if (far) return { tex: latex.trim(), value: far[1] === "-" ? -Infinity : Infinity, e: null };
  const e = parse(latex);
  return { tex: latex.trim(), value: evaluate(e, known(e)), e, letters: hasVariable(e) };
}
/** g at an end of the integral, also when it's only a limit. A letter stays a letter. */
function endIn(g: Expr, v: string, end: ReturnType<typeof endOf>, from: 1 | -1): End {
  const wrong = new Error(`הביטוי לא מוגדר בגבול $${v}=${end.tex}$, ולכן אין גבול חדש. כדאי לבחור הצבה אחרת.`);
  const others = lettersIn(g).filter((l) => l !== v);
  if (end.letters || others.length) {
    const G = others.reduce((e, l) => substitute(e, l, num(known(g)[l])), g);
    const e = end.e && tidied(substitute(g, v, end.e), lettersIn(end.e)[0] ?? others[0]);
    const value = e ? evaluate(e, known(e)) : limitOf(G, v, { at: end.value, side: from });
    if (typeof value !== "number" || Number.isNaN(value) || (e ? !Number.isFinite(value) : value && Number.isFinite(value))) throw wrong;
    return e && hasVariable(e) ? { tex: tex(e), value, letters: true } : { tex: Number.isFinite(value) ? tex(rootAt(value).expr) : value > 0 ? r`\infty` : r`-\infty`, value };
  }
  const direct = Number.isFinite(end.value) ? evaluate(g, { [v]: end.value }) : NaN;
  const value = Number.isFinite(direct) ? direct : limitOf(g, v, { at: end.value, side: from });
  if (typeof value !== "number" || Number.isNaN(value)) throw wrong;
  if (!Number.isFinite(value)) return { tex: value > 0 ? r`\infty` : r`-\infty`, value };
  const root = Number.isFinite(direct) && end.e ? valueAt(g, v, { expr: end.e, value: end.value }) : rootAt(value);
  return { tex: tex(root.expr), value };
}

/** The lines after the substitution. Throws a message for the teacher. */
export function changeIntegral(latex: string, typed: string): Changed {
  const I = integralIn(latex);
  if (!I) throw new Error("לא מצאתי כאן אינטגרל שמסתיים ב-dx.");
  const { f, v } = I;
  const before = continued(I.before);
  const sides = typed.split("=");
  if (sides.length !== 2 || !sides.every((s) => s.trim())) throw new Error("כותבים הצבה עם סימן שווה: u=x^2+1, או x=2sin t");
  let [a, b] = sides.map(side);
  // x²+1 = u
  if (a.t !== "var" && b.t === "var") [a, b] = [b, a];
  if (a.t !== "var") throw new Error("בצד אחד של ההצבה כותבים רק אות, למשל u=x^2+1");
  const others = lettersIn(f).filter((x) => x !== v);
  const back = a.name === v;
  const fresh = lettersIn(b).filter((x) => x !== v && !others.includes(x));
  if (back ? !isConstant(b, v) || fresh.length !== 1 : isConstant(b, v) || fresh.length) throw new Error(back ? `אחרי $${v}=$ כותבים ביטוי עם אות חדשה אחת, למשל $t$.` : `אחרי $${tex(a)}=$ כותבים ביטוי עם $${v}$, המשתנה של האינטגרל.`);
  const u = back ? fresh[0] : a.name;
  if (others.includes(u)) throw new Error(`האות $${greek(u)}$ כבר מופיעה באינטגרל. כדאי לבחור אות אחרת.`);

  const g = b;
  const ends = I.from === undefined ? null : [endOf(I.from), endOf(I.to!)];
  const facing = (i: number): 1 | -1 => (ends && (ends[0].value < ends[1].value) === (i === 0) ? 1 : -1);
  const ways = back && ends ? inverses(g, u, variable(v)) : [];
  if (back && ends && !ways.length) throw new Error(`לא הצלחתי למצוא את הגבולות של $${greek(u)}$ בהצבה הזאת.`);
  const news = ends && ends.map((end, i) => {
    if (!back) return endIn(g, v, end, facing(i));
    const found = ways.flatMap((w) => { try { return [endIn(w, v, end, facing(i))]; } catch { return []; } });
    if (!found.length) throw new Error(`אין ערך של $${greek(u)}$ שמתאים לגבול $${v}=${end.tex}$. כדאי לבחור הצבה אחרת.`);
    return found[0];
  });

  const F = (x: number) => evaluate(f, known(f, v, x));
  const whole = (list: End[] | null) => (list?.every((e) => Number.isFinite(e.value)) ? list.map((e) => e.value) : null);
  const [range, turned] = [whole(ends), whole(news)];
  if (range && !Array.from({ length: 119 }, (_, k) => F(range[0] + ((k + 1) / 120) * (range[1] - range[0]))).every(Number.isFinite)) throw new Error("הפונקציה לא מוגדרת בכל התחום של האינטגרל, ולכן אי אפשר להציב בו פעם אחת. מחלקים קודם לשני אינטגרלים.");
  // places of the variable that the substitution is written in, x or t, where everything is defined
  const [own, made] = back ? [u, v] : [v, u];
  const slope = derive(g, own);
  const at = (e: Expr, x: number) => evaluate(e, known(e, own, x));
  const limited = back ? turned : range;
  const points = (limited ? [[0.2, 0.4, 0.6, 0.8].map((k) => limited[0] + k * (limited[1] - limited[0]))] : back ? [SAMPLES.slice(0, 4), SAMPLES, DISTANT] : [SAMPLES, DISTANT])
    .map((list) => list.filter((x) => Number.isFinite(back ? F(at(g, x)) : F(x)) && Number.isFinite(at(slope, x))))
    .find((list) => list.length) ?? [];
  /** The new function, where a root is opened by its sign at one place. */
  const written = (near: number): Expr => {
    const h = back ? closed(tidied(bin("*", substitute(f, v, g), slope), u, near), u) : inNew(bin("/", f, slope), g, v, u, near);
    const H = (x: number) => evaluate(h, known(h, u, x));
    const wrong = new Error("הבדיקה המספרית לא אישרה את ההצבה הזאת בתחום של האינטגרל. כדאי לבחור הצבה אחרת.");
    // the same integral, with numbers
    if (range && turned) {
      const [old, now] = [quad(F, range[0], range[1]), quad(H, turned[0], turned[1])];
      if (Number.isFinite(old) && Number.isFinite(now) && Math.abs(old - now) > 1e-4 * (1 + Math.abs(old))) throw wrong;
    }
    const pairs = points.map((x) => (back ? [F(at(g, x)) * at(slope, x), H(x)] : [F(x), H(at(g, x)) * at(slope, x)]));
    if (!pairs.length || pairs.some(([p, q]) => !(Math.abs(p - q) <= 1e-6 * (1 + Math.abs(p))))) throw wrong;
    return h;
  };
  let h: Expr | null = null;
  let error: unknown;
  // the last one keeps |…|, for a sign that changes on the way
  for (const near of [points[0] ?? 0.7, points[points.length - 1], NaN]) {
    try {
      h = written(near);
      break;
    } catch (e) {
      error ??= e;
    }
  }
  if (!h) throw error;

  const limits = ends && news ? ends.map((end, i) => r`${v}=${end.tex}\Rightarrow ${greek(u)}=${news[i].tex}`) : [];
  const line = greek(show(joined(h), u));
  return {
    lines: [
      [`${greek(made)}=${tex(g)}`, `d${greek(made)}=${differential(slope, own)}`, ...limits].join(r`,\quad `),
      `${before}${news ? line.replace(/^\\int/, () => r`\int_{${news[0].tex}}^{${news[1].tex}}`) : line}`,
    ],
    notes: [
      ...(back && /\\sqrt|\^\{\\frac/.test(tex(f)) && !/\\sqrt/.test(tex(h)) ? [`השורש יצא בלי ערך מוחלט, כי בוחרים תחום של $${greek(u)}$ שבו הוא חיובי${others.length ? ", ומניחים שגם האותיות האחרות חיוביות" : ""}.`] : []),
      ...(ends?.some((end) => !end.e) && lettersIn(g).some((l) => l !== own) ? ["הגבול באינסוף נכון כשהאותיות האחרות חיוביות."] : []),
    ],
  };
}
