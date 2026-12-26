import { add, frac, mul, parseProb, toNumber, type Fraction } from "../probability/fraction";
import type { Skeleton } from "../probability/shapes";
import { NoWay, type Solved } from "../steps/common";

/** The numbers of an exercise: fractions when they were typed as fractions, decimals otherwise. */
export type Style = "fraction" | "decimal";
export interface Chance extends Solved {
  question: string;
  /** What goes to the board, and what covers the answer. */
  sketch: Skeleton[];
}

export const minus = (a: Fraction, b: Fraction) => add(a, frac(-b.n, b.d));
export const over = (a: Fraction, b: Fraction) => {
  if (!b.n) throw new NoWay("אי אפשר להתנות במאורע שההסתברות שלו 0");
  return mul(a, frac(b.d, b.n));
};
export const one = frac(1);
export const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;

export function probability(raw: string, name: string): { value: Fraction; style: Style } {
  const p = parseProb(raw);
  if (p.kind !== "number") throw new NoWay(raw.trim() ? `לא הצלחתי לקרוא את "${raw}" בשדה ${name}. אפשר לכתוב 0.3, ‏1/4 או 25%` : `חסר ערך בשדה ${name}`);
  if (toNumber(p.value) < 0 || toNumber(p.value) > 1) throw new NoWay(`${name}: הסתברות צריכה להיות בין 0 ל-1`);
  return p;
}

const short = (v: number) => Number(v.toFixed(4));
/** 0.35, or 7/20 */
export function write(a: Fraction, style: Style): string {
  if (a.d === 1) return String(a.n);
  if (style === "fraction") return `${a.n < 0 ? "-" : ""}\\frac{${Math.abs(a.n)}}{${a.d}}`;
  return String(short(toNumber(a)));
}
const rounded = (a: Fraction, style: Style) => style === "decimal" && !same(short(toNumber(a)), toNumber(a));
/** "=0.35", "≈0.3333" */
export const equal = (a: Fraction, style: Style) => `${rounded(a, style) ? "\\approx " : "="}${write(a, style)}`;
export const factor = (a: Fraction, style: Style) => (a.n < 0 ? `\\left(${write(a, style)}\\right)` : write(a, style));

/** Decimals that aren't fractions any more, such as 0.3¹⁰. */
export const equalNumber = (v: number) => {
  const s = Math.abs(v) >= 1e-3 || v === 0 ? String(short(v)) : v.toExponential(2).replace(/e([+-])0*(\d+)/, (_, sign: string, n: string) => `\\cdot 10^{${sign === "-" ? "-" : ""}${n}}`);
  return `${same(short(v), v) ? "=" : "\\approx "}${s}`;
};
/** A name in Hebrew or in letters, inside P(…). */
export const event = (s: string) => (/[א-ת]/.test(s) ? `\\text{${s}}` : s);
