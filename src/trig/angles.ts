import { call, evaluate, parseExpr, variable, type Expr } from "../investigate/expr";
import { latexToGgb, LatexConvertError } from "../solve/latexToGgb";
import { constant, hasVariable } from "../analysis/poly";
import { fraction, NoWay, rounded, tex } from "../steps/common";

export type Unit = "deg" | "rad";
export type WaveName = "sin" | "cos" | "tan" | "cot";
/** 2x + 30°: how many times each letter appears, and a constant angle. */
export interface Arg { of: Readonly<Record<string, number>>; shift: number }

export interface Range { lo: number; hi: number; open: [boolean, boolean] }
const DEGREE = /\^\s*(\{\s*\\circ\s*\}|\\circ)|°/g;

export const near = (a: number, b = 0) => Math.abs(a - b) < 1e-9 * (1 + Math.abs(a) + Math.abs(b));
const GREEK: Record<string, string> = { α: "\\alpha", β: "\\beta", γ: "\\gamma", θ: "\\theta", φ: "\\varphi", δ: "\\delta" };
export const letterTex = (v: string) => GREEK[v] ?? v;

/** The unit of an exercise: a degree sign or π decide, otherwise what was chosen. */
export const unitOf = (latex: string, chosen: Unit): Unit => (/\\circ|°/.test(latex) ? "deg" : /\\pi|π/.test(latex) ? "rad" : chosen);

/** Everything that depends on the unit, and the arguments that were already written. */
export class Angles {
  private known = new Map<string, Arg>();
  readonly turn: number;
  /** Only an equation can hold |sin x|: it's divided into two. */
  absolute = false;
  constructor(readonly unit: Unit) {
    this.turn = unit === "deg" ? 360 : 2 * Math.PI;
  }
  toRadians = (v: number) => (v * 2 * Math.PI) / this.turn;
  fromRadians = (v: number) => { const x = (v * this.turn) / (2 * Math.PI); return this.unit === "deg" && near(x, Math.round(x)) ? Math.round(x) : x; };

  /** Is this angle a simple one, or only a rounded number? */
  exact(v: number): boolean {
    return this.unit === "deg" ? !!fraction(v, 12) : near(v) || !!fraction(v / Math.PI, 36);
  }
  /** 30°, or π/6. */
  tex(v: number): string {
    if (this.unit === "deg") {
      const f = fraction(v, 12);
      const size = !f ? String(Number(Math.abs(v).toFixed(2))) : [1, 2, 4, 5, 10].includes(f[1]) ? String(Math.abs(v)) : `\\frac{${Math.abs(f[0])}}{${f[1]}}`;
      return `${v < 0 ? "-" : ""}${size}^{\\circ}`;
    }
    const f = fraction(v / Math.PI, 36);
    if (near(v)) return "0";
    if (!f) return rounded(tex(constant(v)));
    const top = `${Math.abs(f[0]) === 1 ? "" : Math.abs(f[0])}\\pi`;
    return `${v < 0 ? "-" : ""}${f[1] === 1 ? top : `\\frac{${top}}{${f[1]}}`}`;
  }

  argTex(a: Arg): string {
    const parts = Object.entries(a.of).filter(([, c]) => !near(c)).map(([v, c]) => {
      const f = fraction(c, 24);
      const name = letterTex(v);
      const sign = c < 0 ? "-" : "+";
      if (!f) return `${sign}${rounded(tex(constant(Math.abs(c))))}${name}`;
      const top = `${Math.abs(f[0]) === 1 ? "" : Math.abs(f[0])}${name}`;
      return `${sign}${f[1] === 1 ? top : `\\frac{${top}}{${f[1]}}`}`;
    });
    const shift = near(a.shift) ? "" : this.tex(a.shift);
    // 90° − x, and not −x + 90°
    if (shift && !shift.startsWith("-") && parts[0]?.startsWith("-")) return shift + parts.join("");
    const all = [...parts, ...(shift ? [shift.startsWith("-") ? shift : `+${shift}`] : [])].join("");
    return all.replace(/^\+/, "") || "0";
  }
  /** sin(2x + 30°). The argument is kept as one name, which `arg` reads back. */
  wave(fn: WaveName, a: Arg): Expr {
    const t = this.argTex(a);
    const name = /^(\d*\.?\d*(\\?[a-zα-ω]+)|\\frac\{[^{}]*\}\{\d+\})$/i.test(t) ? t : `\\left(${t}\\right)`;
    this.known.set(name, a);
    return call(fn, variable(name));
  }
  arg(w: Expr): Arg {
    const x = (w as Extract<Expr, { t: "call" }>).args[0];
    return this.known.get((x as Extract<Expr, { t: "var" }>).name)!;
  }
  /** The value of an expression, for angles in this unit. */
  at(e: Expr, env: Readonly<Record<string, number>>): number {
    const all: Record<string, number> = {};
    for (const [name, a] of this.known) all[name] = this.toRadians(this.angle(a, env));
    return evaluate(e, all);
  }
  angle = (a: Arg, env: Readonly<Record<string, number>>) => Object.entries(a.of).reduce((s, [v, c]) => s + c * (env[v] ?? NaN), a.shift);

  /** Reads one side: every sin, cos, tan and cot with a linear argument. A letter outside them is not allowed. */
  read(e: Expr): Expr {
    if (e.t === "var") throw new NoWay(`האות ${e.name} מופיעה מחוץ לפונקציה הטריגונומטרית. משוואה כזאת לא נפתרת בצעדים`);
    if (e.t === "neg") return { t: "neg", a: this.read(e.a) };
    if (e.t === "bin") return { ...e, a: this.read(e.a), b: this.read(e.b) };
    if (e.t === "call" && e.fn === "abs" && this.absolute && hasVariable(e)) return call("abs", this.read(e.args[0]));
    if (e.t !== "call" || !hasVariable(e)) return !hasVariable(e) && e.t === "call" && /^(sin|cos|tan|cot)$/.test(e.fn) ? this.number(e) : e;
    if (!/^(sin|cos|tan|cot)$/.test(e.fn)) throw new NoWay("הכלי עובד עם סינוס, קוסינוס, טנגנס וקוטנגנס בלבד");
    const a = linear(e.args[0]);
    if (!a) throw new NoWay("בתוך הפונקציה הטריגונומטרית צריכה להיות זווית לינארית, כמו 2x+30");
    return this.wave(e.fn as WaveName, a);
  }
  /** sin 30° as a number */
  private number(e: Extract<Expr, { t: "call" }>): Expr {
    return constant(evaluate(call(e.fn, constant(this.toRadians(evaluate(e.args[0], {})))), {}));
  }
}

export const plusArg = (a: Arg, b: Arg, k = 1): Arg => {
  const of: Record<string, number> = { ...a.of };
  for (const [v, c] of Object.entries(b.of)) of[v] = (of[v] ?? 0) + k * c;
  return { of: Object.fromEntries(Object.entries(of).filter(([, c]) => !near(c))), shift: a.shift + k * b.shift };
};
export const timesArg = (a: Arg, k: number): Arg => ({ of: Object.fromEntries(Object.entries(a.of).map(([v, c]) => [v, c * k])), shift: a.shift * k });
export const sameArg = (a: Arg, b: Arg) => { const d = plusArg(a, b, -1); return near(d.shift) && !Object.keys(d.of).length; };

function linear(e: Expr): Arg | null {
  if (!hasVariable(e)) return { of: {}, shift: evaluate(e, {}) };
  if (e.t === "var") return { of: { [e.name]: 1 }, shift: 0 };
  if (e.t === "neg") { const a = linear(e.a); return a && timesArg(a, -1); }
  if (e.t !== "bin") return null;
  if (e.op === "+" || e.op === "-") {
    const [a, b] = [linear(e.a), linear(e.b)];
    return a && b && plusArg(a, b, e.op === "-" ? -1 : 1);
  }
  const [k, x] = hasVariable(e.a) ? [e.b, e.a] : [e.a, e.b];
  if (hasVariable(k) || (e.op === "/" && hasVariable(e.b)) || e.op === "^") return null;
  const a = linear(x);
  return a && timesArg(a, e.op === "/" ? 1 / evaluate(k, {}) : evaluate(k, {}));
}

/** "sin x = 1/2, 0 ≤ x ≤ 2π" or "…, x ∈ [0, 2π)": the equation, and the part of the line after the comma. */
export function splitRange(latex: string): { rest: string; range: Range | null } {
  const less = String.raw`(\\leqslant|\\leq|\\le(?!ft)|\\lt|<|≤)`;
  const gap = String.raw`(?:,|;|\\qquad|\\quad)(?:\s|\\qquad|\\quad|\\,|\\;|\\ )*`;
  const letter = String.raw`\s*(\\?[a-zA-Z]+)\s*`;
  const relation = String.raw`(?:=|<|>|≤|≥|\\(?:le|ge|lt|gt)(?!ft))`;
  const double = new RegExp(`^(.*?${relation}.*?)${gap}([^=,]*?)${less}${letter}${less}([^=,]*)$`, "s").exec(latex);
  const set = double ? null : new RegExp(String.raw`^(.*?${relation}.*?)${gap}${letter}\\in\s*(?:\\left)?\s*([[(])(.*?),(.*?)(?:\\right)?\s*([\])])\s*$`, "s").exec(latex);
  if (!double && !set) return { rest: latex, range: null };
  const strict = (s: string) => !/le|≤/.test(s);
  const [rest, lo, hi, a, b] = double ? [double[1], double[2], double[6], strict(double[3]), strict(double[5])] : [set![1], set![4], set![5], set![3] === "(", set![6] === ")"];
  const end = (s: string) => {
    const v = evaluate(parseExpr(latexToGgb(s.replace(DEGREE, " ").trim()).ggb), {});
    if (!Number.isFinite(v)) throw new NoWay("הקצוות של התחום צריכים להיות מספרים, כמו 0≤x≤2π");
    return v;
  };
  const range: Range = { lo: end(lo), hi: end(hi), open: [a, b] };
  if (range.lo >= range.hi) throw new NoWay("הקצה השמאלי של התחום צריך להיות קטן מהימני");
  return { rest: rest.replace(/(?:\\qquad|\\quad|\\,|\\;|\\ |\s)+$/, ""), range };
}

export type Relation = "=" | "<" | ">" | "\\le " | "\\ge ";
const RELATIONS: Record<string, Relation> = { "=": "=", "<": "<", ">": ">", "<=": "\\le ", "≤": "\\le ", ">=": "\\ge ", "≥": "\\ge " };
/** An equation or an inequality, as expressions of letters. A range after a comma is left out. */
export function readRelation(latex: string): { L: Expr; rel: Relation; R: Expr } {
  const clean = splitRange(latex.trim().replace(/[.,;]\s*$/, "")).rest.replace(DEGREE, " ").replace(/\\equiv/g, "=");
  if (!clean) throw new LatexConvertError("מקלידים כאן שוויון");
  const { ggb } = latexToGgb(clean);
  const signs = ggb.match(/<=|>=|[<>≤≥=≠]/g) ?? [];
  const sides = ggb.split(/<=|>=|[<>≤≥=≠]/);
  if (signs.length !== 1 || !RELATIONS[signs[0]] || !sides[0].trim() || !sides[1].trim()) throw new NoWay("צריך להיות כאן שוויון אחד או אי־שוויון אחד, עם ביטוי בכל אגף");
  return { L: parseExpr(sides[0]), rel: RELATIONS[signs[0]], R: parseExpr(sides[1]) };
}
/** The two sides of an equation. */
export function readSides(latex: string): [Expr, Expr] {
  const { L, rel, R } = readRelation(latex);
  if (rel !== "=") throw new NoWay("צריך להיות כאן שוויון אחד, עם ביטוי בכל אגף");
  return [L, R];
}
export function lettersOf(e: Expr, out = new Set<string>()): Set<string> {
  if (e.t === "var") out.add(e.name);
  else if (e.t === "neg") lettersOf(e.a, out);
  else if (e.t === "bin") { lettersOf(e.a, out); lettersOf(e.b, out); }
  else if (e.t === "call") e.args.forEach((x) => lettersOf(x, out));
  return out;
}
export type Wave = Extract<Expr, { t: "call" }>;
export const isWave = (e: Expr): boolean => e.t === "call" && /^(sin|cos|tan|cot)$/.test(e.fn) && hasVariable(e);
export const hasWave = (e: Expr): boolean => isWave(e) || (e.t === "neg" ? hasWave(e.a) : e.t === "bin" ? hasWave(e.a) || hasWave(e.b) : e.t === "call" && e.args.some(hasWave));

/** LaTeX, with a dot where "sin x (…)" could be read as the sine of a product. */
export const trigTex = (e: Expr) => tex(e).replace(/(\\(?:sin|cos|tan|cot)(?:\^\{\d+\})? (?:\\frac\{[^{}]*\}\{[^{}]*\}|\\?[\da-z.]+|\\left\([^()]*\\right\))) (?=\\left\()/g, "$1 \\cdot ");
