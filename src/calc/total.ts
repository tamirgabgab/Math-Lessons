import { termsOf } from "../analysis/poly";
import { envs, Engine, sameValue, tex } from "../both/tidy";
import { BEYOND, readSide } from "../both/read";
import { bin, evaluate, type Expr } from "../investigate/expr";
import { isBreak, readParts, withoutColors, write } from "../math/parts";
import { parts } from "../steps/common";
import { lettersIn } from "./read";
import { lineOf, resultOf, shorter } from "./calc";
import { mixed } from "./decimals";

/** The sum or the product of expressions that are on the board, each in a line of its own. Pure. */
export type Total = "sum" | "product";
export interface Values {
  list: Expr[];
  /** All of them are angles in degrees, which are added and never multiplied. */
  degrees: boolean;
  /** One of them is known only by ≈. */
  about: boolean;
}

/** x, S_1, \alpha, AB, ∠ABC, \bar{x}, or a function of a letter or a number: f(2), P(A), x(t). Not x(x+1), √x and ln(x), which are a part of an equation. */
const NAME = /^(?:\\angle\s*)?(?:[A-Z]{2,4}|[a-zA-Z]|\\(?:bar|overline|hat|widehat|vec|mathrm)\{\w+\}|\\(?!sqrt|[dt]?frac|ln|log|lg|exp|arc|a?sin|a?cos|a?tan|cot|sec|csc)[a-zA-Z]+)'*\s*(?:_\{[^{}]*\}|_\w)?\s*$/;
const CALLED = /^(?:(?:[fghFGH]|[A-Z](?:_\{?\w+\}?)?)'*\s*(?:\\left)?\([^()]*\)|([a-z])\s*(?:\\left)?\(\s*(?!\1)[a-z]\s*(?:\\right)?\))$/;
const isName = (side: string) => NAME.test(side) || CALLED.test(side);
const DEGREES = /\s*\^\s*\{?\s*\\circ\s*\}?/g;
/** 30° or 180° − 30°, and not sin 30°. */
const isAngle = (side: string) => /\\circ\s*\}?$/.test(side) && !/\\(?:sin|cos|tan|cot)/.test(side);

interface Value { e: Expr; degrees: boolean; about: boolean }
/** What a line says: 3, 2x+1, or the last value of x=√2/3≈0.47. null for an equation, which has no value of its own. */
function valueOf(latex: string): Value | null {
  const row = readParts(withoutColors(latex));
  if (row.some(isBreak)) return null;
  const sides: { text: string; about: boolean }[] = [];
  let [from, about] = [0, false];
  for (let i = 0; i <= row.length; i++) {
    const sign = row[i]?.kind === "relation" ? row[i].pieces[0].trim() : i === row.length ? "=" : null;
    if (!sign) continue;
    if (sign !== "=" && sign !== "\\approx") return null;
    sides.push({ text: write(row.slice(from, i)).trim(), about });
    from = i + 1;
    about ||= sign === "\\approx";
  }
  const own = sides.length > 1 && isName(sides[0].text) ? sides.slice(1) : sides;
  // what is after ≈ counts only when there is nothing exact
  const exact = own.filter((s) => !s.about);
  const values = (exact.length ? exact : own.slice(0, 1)).map((s) => s.text);
  const degrees = values.every(isAngle);
  // degrees beside a number without a sign would be read as radians, which nobody means
  if (values.some((side) => BEYOND.test(side) || (!degrees && side.includes("\\circ") && !/\\(?:sin|cos|tan|cot)/.test(side)))) return null;
  const read = values.map((side) => readSide(mixed(degrees ? side.replace(DEGREES, "") : side)));
  const last = read[read.length - 1];
  return read.every((v) => !v.pm && sameValue(v.e, last.e)) ? { e: last.e, degrees, about: !exact.length } : null;
}

/** The values of the lines, or null when one of them has none. */
export function valuesIn(lines: readonly string[]): Values | null {
  if (lines.length < 2) return null;
  try {
    const all: Value[] = [];
    for (const line of lines) {
      const v = valueOf(line);
      if (!v || v.degrees !== (all[0] ?? v).degrees) return null;
      all.push(v);
    }
    return { list: all.map((v) => v.e), degrees: all[0].degrees, about: all.some((v) => v.about) };
  } catch {
    return null;
  }
}

/** More lines with letters than this aren't multiplied out or put over one denominator, which would take a very long time. */
const MOST = 6;
const hasSymbols = (e: Expr) => parts(e, (x) => x.t === "const" || x.t === "call").length > 0;
/** 5x + 3/2 and not (10x + 3)/2, but x/(x + 1) + 1/(x + 1) is 1. null: no short form that is really equal. */
function shortest(list: readonly Expr[], all: Expr, how: Total): string | null {
  const few = list.filter((e) => lettersIn(e).length).length <= MOST;
  if (how === "product" && (!few || list.reduce((n, e) => n * termsOf(e).length, 1) > 2 ** MOST)) return null;
  const engine = new Engine([all]);
  // a number comes after the letters
  const terms = list.flatMap((e) => termsOf(e)).sort((a, b) => Number(!lettersIn(a).length) - Number(!lettersIn(b).length));
  // the engine takes a very small number for 0
  const equal = (e: Expr) => envs(lettersIn(all)).every((env) => {
    const [a, b] = [evaluate(e, env), evaluate(all, env)];
    const noise = how === "sum" ? 1e-12 * list.reduce((s, x) => s + Math.abs(evaluate(x, env)), 0) : 0;
    return !Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) <= 1e-9 * Math.abs(b) + noise;
  });
  const forms = [...(how === "sum" ? [engine.sum(terms)] : []), ...(few ? [engine.tidy(all)] : [])].filter(equal).map(tex).filter((s) => !/\de[+-]/.test(s));
  return forms.length ? forms.reduce((a, b) => (b.length < a.length ? b : a)) : null;
}
/** The value of numbers: a fraction or a root when they are short, and otherwise a decimal. */
function numberOf(list: readonly Expr[], all: Expr, how: Total): string {
  const full = resultOf(all);
  const r = shorter(full);
  // 0.1 and 0.2 are 0.3, and not 3/10
  if (r.ends && r.decimal && JSON.stringify(list).includes(".")) return r.decimal;
  if (r.exact !== null || r.ends) return lineOf(r, false);
  // 2π² isn't written by the calculator
  if (hasSymbols(all)) return shortest(list, all, how) ?? `\\approx ${r.decimal}`;
  // 6·10⁻¹⁰ is all of it
  const [v, said] = [evaluate(all, {}), Number(full.decimal!.replace(/\\cdot 10\^\{(.*)\}/, "e$1"))];
  return Math.abs(v - said) <= 1e-13 * Math.abs(v) ? full.decimal! : `\\approx ${r.decimal}`;
}

/** Only the result, in its shortest form. */
export function totalOf({ list, degrees, about }: Values, how: Total): string {
  const all = list.reduce((a, b) => bin(how === "sum" ? "+" : "*", a, b));
  const text = lettersIn(all).length ? shortest(list, all, how) ?? tex(all) : numberOf(list, all, how);
  const whole = degrees ? `${/^-?[\d.]+$|^\\?[a-z]+$/.test(text) ? text : `\\left(${text}\\right)`}^{\\circ}` : text;
  return about && !whole.startsWith("\\approx") ? `\\approx ${whole}` : whole;
}
