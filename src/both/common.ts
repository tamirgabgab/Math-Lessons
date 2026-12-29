import { factorsOf } from "../analysis/factors";
import { constant, scaled, termsOf } from "../analysis/poly";
import { evaluate, num, variable, type Expr } from "../investigate/expr";
import { isSum } from "../steps/common";
import { rootsOf } from "../steps/equation";
import { namesOf } from "../steps/formula";
import type { Rel, Relation, Side } from "./read";
import { tex } from "./tidy";

/** What every operation on both sides uses: writing a line, signs, and where something is zero. */

/** The same operation on all the sides of an equation, as it is written on a board. */
export interface Outcome {
  /** What is written after a bar beside the original equation. Empty when a new equation came out of several. */
  mark: string;
  /** The line under it. */
  next: string;
  /** How it came out of numbered equations: (1)-2·(2). */
  from?: string;
  /** For the teacher only, beside the typing. */
  notes: string[];
}

export const r = String.raw;
export const FLIP: Record<Rel, Rel> = { "=": "=", "<": ">", ">": "<", "\\le ": "\\ge ", "\\ge ": "\\le ", "\\ne ": "\\ne " };
export const wrap = (e: Expr) => (isSum(e) || e.t === "neg" || (e.t === "num" && e.v < 0) ? r`\left(${tex(e)}\right)` : tex(e));
export const ZERO = num(0);
export const only = (name: string) => /^[a-zA-Zα-ω]$/.test(name);
export const isNil = (e: Expr) => !namesOf(e).length && Math.abs(evaluate(e, {})) < 1e-12;
export const numberIn = (e: Expr) => (namesOf(e).length ? null : evaluate(e, {}));

export function writeSide({ e, pm }: Side): string {
  if (!pm) return tex(e);
  const p = pm.t === "neg" ? pm.a : pm.t === "num" && pm.v < 0 ? num(-pm.v) : pm;
  if (e.t === "bin" && p.t === "bin" && e.op === "/" && p.op === "/" && tex(e.b) === tex(p.b)) return r`\frac{${writeSide({ e: e.a, pm: p.a })}}{${tex(e.b)}}`;
  return `${isNil(e) ? "" : tex(e)}\\pm ${wrap(p)}`;
}
export const writeRelation = ({ sides, rels }: Relation) => sides.map((s, i) => writeSide(s) + (rels[i] ?? "")).join("");

// ---------- signs ----------

/** The sign of an expression for every value of its letters, and whether it may also be zero. null: it changes. */
export function signOf(e: Expr): { s: 1 | -1; zero: boolean } | null {
  const c = numberIn(e);
  if (c !== null) return Number.isFinite(c) && Math.abs(c) > 1e-12 ? { s: c > 0 ? 1 : -1, zero: false } : null;
  if (e.t === "neg") {
    const a = signOf(e.a);
    return a && { s: -a.s as 1 | -1, zero: a.zero };
  }
  if (e.t === "call") return e.fn === "exp" || e.fn === "cosh" ? { s: 1, zero: false } : e.fn === "abs" || e.fn === "sqrt" ? { s: 1, zero: true } : null;
  if (e.t !== "bin") return null;
  if (e.op === "^") {
    const n = numberIn(e.b);
    const a = signOf(e.a);
    if (a && !a.zero && a.s === 1) return a;
    if (n !== null && Number.isInteger(n)) return n % 2 === 0 ? { s: 1, zero: !a || a.zero } : a;
    return a?.s === 1 ? a : null;
  }
  const [a, b] = [signOf(e.a), signOf(e.b)];
  if (e.op === "*" || e.op === "/") return a && b && { s: (a.s * b.s) as 1 | -1, zero: a.zero || b.zero };
  const right = b && e.op === "-" ? { s: -b.s as 1 | -1, zero: b.zero } : b;
  return a && right && a.s === right.s ? { s: a.s, zero: a.zero && right.zero } : null;
}

// ---------- where something is zero ----------

/** x = 0 or x = 1: the values where an expression is zero. null when they depend on other letters. */
export function zerosOf(by: Expr): { v: string; at: { latex: string; value: number }[] } | null {
  const names = namesOf(by);
  if (names.length !== 1 || !only(names[0])) return null;
  const v = names[0];
  try {
    const found = rootsOf(by, v);
    return found && { v, at: found.map((x) => ({ latex: tex(x.expr), value: x.value })) };
  } catch {
    return null;
  }
}
/** x ≠ 0, or nothing when it's never zero. */
export function notZero(by: Expr): string[] {
  if (!namesOf(by).length) return [];
  const sign = signOf(by);
  if (sign && !sign.zero) return [];
  const zeros = zerosOf(by);
  if (zeros) return zeros.at.map((z) => r`${tex(variable(zeros.v))}\ne ${z.latex}`);
  const { items } = factorsOf(by);
  return items
    .filter((i) => i.power > 0 && !(signOf(i.base) && !signOf(i.base)!.zero))
    .map(({ base }) => {
      // a − b ≠ 0 is a ≠ b
      const [a, b, ...more] = termsOf(base);
      if (b && !more.length && a.t === "var") return r`${tex(a)}\ne ${tex(scaled(-1, b))}`;
      return r`${tex(base)}\ne 0`;
    });
}
/** x + 1 > 0 is x > −1. */
export function above(e: Expr): string {
  const names = namesOf(e);
  if (names.length === 1) {
    const f = (x: number) => evaluate(e, { [names[0]]: x });
    const [b, a] = [f(0), f(1) - f(0)];
    if (a && Math.abs(f(2.7) - b - 2.7 * a) < 1e-9) return `${tex(variable(names[0]))}${a > 0 ? ">" : "<"}${tex(constant(-b / a))}`;
  }
  return `${tex(e)}>0`;
}
export const withConditions = (line: string, conditions: readonly string[]) => [line, ...new Set(conditions)].join(r`,\ \ `);
