import { latexToGgb } from "../solve/latexToGgb";
import { evaluate, parseExpr } from "../investigate/expr";
import { nice } from "./nice";

export type SequenceKind = "arithmetic" | "geometric" | "formula" | "recursion";
export interface SequenceInput {
  kind: SequenceKind;
  first: number;
  /** Difference or ratio. */
  step: number;
  /** aₙ in terms of n, or aₙ₊₁ in terms of a and n. */
  formula: string;
  count: number;
}

export interface Term {
  n: number;
  a: number;
  sum: number;
}

export function terms({ kind, first, step, formula, count }: SequenceInput): Term[] {
  const custom = kind === "formula" || kind === "recursion" ? parseExpr(/\\/.test(formula) ? latexToGgb(formula).ggb : formula) : null;
  const out: Term[] = [];
  let sum = 0;
  for (let n = 1; n <= count; n++) {
    const a =
      kind === "arithmetic" ? first + (n - 1) * step
      : kind === "geometric" ? first * step ** (n - 1)
      : kind === "formula" ? evaluate(custom!, { n })
      : n === 1 ? first
      : evaluate(custom!, { a: out[n - 2].a, n: n - 1 });
    if (!Number.isFinite(a)) throw new Error(`אי אפשר לחשב את האיבר במקום ${n}. בנוסחה משתמשים ב-n, ובכלל נסיגה גם ב-a לאיבר הקודם`);
    sum += a;
    out.push({ n, a, sum });
  }
  return out;
}

export const sequenceRows = (list: Term[], { sums = true, values = true } = {}): string[][] => [
  ["n", "aₙ", ...(sums ? ["Sₙ"] : [])],
  ...list.map((t) => [String(t.n), values ? nice(t.a).text : "", ...(sums ? [values ? nice(t.sum).text : ""] : [])]),
];

/** The general formulas, when the kind of sequence has them. */
export function sequenceFormulas({ kind, first, step }: SequenceInput): string[] {
  const signed = (v: number) => {
    const s = nice(v).latex;
    return s.startsWith("-") ? `\\left(${s}\\right)` : s;
  };
  const a = nice(first).latex;
  if (kind === "arithmetic") return [`a_n = ${a} + (n-1) \\cdot ${signed(step)}`, `S_n = \\frac{n \\left(2 \\cdot ${signed(first)} + (n-1) \\cdot ${signed(step)}\\right)}{2}`];
  if (kind === "geometric") {
    const q = /frac|-|sqrt/.test(nice(step).latex) ? `\\left(${nice(step).latex}\\right)` : nice(step).latex;
    if (step === 1) return [`a_n = ${a}`, `S_n = ${signed(first)} \\cdot n`];
    const out = [`a_n = ${signed(first)} \\cdot ${q}^{n-1}`, `S_n = \\frac{${signed(first)} \\left(${q}^{n} - 1\\right)}{${nice(step - 1).latex}}`];
    if (Math.abs(step) < 1 && step !== 0) out.push(`S = \\frac{a_1}{1-q} = ${nice(first / (1 - step)).latex}`);
    return out;
  }
  return [];
}
