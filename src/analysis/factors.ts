import { bin, call, derive, evaluate, isConstant, num, toNotebook as toLatex, variable, type Expr } from "../investigate/expr";
import { constant, degree, fromPoly, hasVariable, lnAbs, powerOf, scaled, termsOf, toPoly, total } from "./poly";

/** Products as lists of factors, and the small checks that the integration methods share. */

/** An antiderivative found the way it is taught, with every step in words. */
export interface IntegralStep {
  rule: "table" | "linear" | "substitution" | "parts" | "fractions" | "trig" | "root";
  title: string;
  /** Paragraph source. */
  text: string;
  /** The right triangle of a trigonometric substitution. */
  triangle?: Triangle;
  /** A round of integration by parts, and the letters it is written with. */
  letters?: readonly [string, string];
  variable?: string;
}
/** The sides, as plain text, seen from the angle. */
export interface Triangle {
  angle: string;
  opposite: string;
  adjacent: string;
  hypotenuse: string;
}

export const TITLES = { table: "אינטגרל מיידי", linear: "לינאריות", substitution: "הצבה", parts: "אינטגרציה בחלקים", fractions: "שברים חלקיים", trig: "זהות טריגונומטרית", root: "הצבה טריגונומטרית" } as const;

/** What a method needs from the solver: to write a step and to go on with a simpler integral. */
export interface Work {
  add(rule: IntegralStep["rule"], text: string, title?: string, more?: Partial<IntegralStep>): void;
  solve(e: Expr, v: string): Expr | null;
  /** An antiderivative for a side calculation, without writing its steps. */
  quietly(e: Expr, v: string): Expr | null;
}

export const SAMPLES = [0.31, 0.72, 1.33, 1.94, 2.65, 3.46, 5.2, 7.1, -0.43, -1.24, -2.35, -4.3, -8.6, 0.05, 0.11];
export const valueAt = (e: Expr, v: string, x: number) => evaluate(e, { [v]: x });

/** Is the derivative of F really f? Checked with numbers, wherever both are defined. */
export function verifies(F: Expr, f: Expr, v: string): boolean {
  const d = derive(F, v);
  const pairs = SAMPLES.map((x) => [valueAt(d, v, x), valueAt(f, v, x)]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  return pairs.length >= 3 && pairs.every(([a, b]) => Math.abs(a - b) < 1e-7 * (1 + Math.abs(b)));
}

/** Does the derivative of F differ from f somewhere? */
export function contradicts(F: Expr, f: Expr, v: string): boolean {
  const d = derive(F, v);
  return SAMPLES.some((x) => {
    const [a, b] = [valueAt(d, v, x), valueAt(f, v, x)];
    return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) > 1e-7 * (1 + Math.abs(b));
  });
}

/** The constant that e equals everywhere, or null. */
export function asConstant(e: Expr, v: string): number | null {
  const ys = SAMPLES.map((x) => valueAt(e, v, x)).filter(Number.isFinite);
  return ys.length >= 3 && ys.every((y) => Math.abs(y - ys[0]) < 1e-9 * (1 + Math.abs(ys[0]))) ? ys[0] : null;
}

export const linear = (e: Expr, v: string): [number, number] | null => {
  const p = toPoly(e, v);
  return p && degree(p) === 1 ? [p[1], p[0]] : null;
};
export const key = (e: Expr) => JSON.stringify(e);
export const isExp = (e: Expr): Expr | null => (e.t === "call" && e.fn === "exp" ? e.args[0] : e.t === "bin" && e.op === "^" && e.a.t === "const" && e.a.name === "e" ? e.b : null);
export const expOf = (x: Expr) => bin("^", { t: "const", name: "e" }, x);
export const sqrt = (x: Expr) => call("sqrt", x);

export interface Item {
  base: Expr;
  power: number;
}
/** A product as a constant and factors with constant powers: x/√(x²+1) → x¹ · (x²+1)^(−1/2). Letters are kept as factors. */
export function factorsOf(e: Expr): { c: number; items: Item[] } {
  let c = 1;
  const items: Item[] = [];
  const go = (x: Expr, power: number) => {
    // √(−x) isn't √(−1)·√x
    const minus = (y: Expr) => y.t === "neg" || (!hasVariable(y) && evaluate(y, {}) < 0);
    const whole = !Number.isInteger(power) && hasVariable(x) && (x.t === "neg" || (x.t === "bin" && /[*/]/.test(x.op) && (minus(x.a) || minus(x.b))));
    if (!hasVariable(x)) c *= evaluate(x, {}) ** power;
    else if (x.t === "neg" && !whole) {
      c *= (-1) ** power;
      go(x.a, power);
    } else if (x.t === "bin" && x.op === "*" && !whole) {
      go(x.a, power);
      go(x.b, power);
    } else if (x.t === "bin" && x.op === "/" && !whole) {
      go(x.a, power);
      go(x.b, -power);
    } else if (x.t === "bin" && x.op === "^" && !hasVariable(x.b)) {
      const inner = evaluate(x.b, {});
      // √(x²) is |x|
      go(inner % 2 === 0 && !Number.isInteger(power) ? call("abs", x.a) : x.a, power * inner);
    }
    else if (x.t === "call" && x.fn === "sqrt") go(x.args[0], power / 2);
    else {
      const same = items.find((i) => key(i.base) === key(x));
      if (same) same.power += power;
      else items.push({ base: x, power });
    }
  };
  go(e, 1);
  return { c, items: items.filter((i) => i.power !== 0) };
}
export const itemExpr = ({ base, power }: Item): Expr => {
  const inner = isExp(base);
  if (inner) return expOf(scaled(power, inner));
  if (power === 0.5) return sqrt(base);
  if (power === -0.5) return bin("/", num(1), sqrt(base));
  return power < 0 ? bin("/", num(1), powerOf(base, -power)) : Number.isInteger(power) ? powerOf(base, power) : bin("^", base, constant(power));
};
const waves = (e: Expr): boolean => (e.t === "call" ? e.fn !== "sqrt" : e.t === "bin" ? waves(e.a) || waves(e.b) : e.t === "neg" && waves(e.a));
/** The order factors are written in: λ x² (x + 1) e^x ln x sin x. */
export const rank = (e: Expr) => (e.t === "var" ? (/^[a-rCα-ω]/.test(e.name) ? -1 : 0) : isExp(e) ? 2 : e.t === "bin" && (e.op === "+" || e.op === "-") && waves(e) ? 5 : e.t === "call" && /^(ln|asin|acos|atan)$/.test(e.fn) ? 3 : e.t === "call" ? 4 : 1);
/** Rebuilds a product, with the negative powers in one denominator. */
export function build(c: number, all: readonly Item[]): Expr {
  const items = [...all].sort((a, b) => rank(a.base) - rank(b.base));
  const up = items.filter((i) => i.power > 0).map(itemExpr);
  const down = items.filter((i) => i.power < 0).map((i) => itemExpr({ ...i, power: -i.power }));
  const top = up.length ? up.reduce((a, b) => bin("*", a, b)) : num(1);
  const body = down.length ? bin("/", top, down.reduce((a, b) => bin("*", a, b))) : top;
  return scaled(c, body);
}

export const show = (e: Expr, v: string) => e.t === "num" && e.v === 1 ? `\\int d${v}` : `\\int ${e.t === "bin" && (e.op === "+" || e.op === "-") ? `\\left(${toLatex(e)}\\right)` : toLatex(e)}\\,d${v}`;

/** Collects constants and equal factors of a product, and cancels a polynomial fraction. */
export function tidy(e: Expr, v: string): Expr {
  const p = toPoly(e, v);
  if (p) return fromPoly(p, v);
  if (e.t === "bin" && (e.op === "+" || e.op === "-")) {
    const [a, b] = [tidy(e.a, v), tidy(e.b, v)];
    return total([a, e.op === "-" ? scaled(-1, b) : b]);
  }
  const { c, items } = factorsOf(e);
  return build(c, items);
}
export const product = (e: Expr) => {
  const { c, items } = factorsOf(e);
  return build(c, items);
};

/** x^n · x⁻¹ → x^{n−1}: powers of v that have a letter in them, in a product. */
export function joinLetter(e: Expr, v: string): Expr {
  const { c, items } = factorsOf(e);
  const x = variable(v);
  const power = items.map(({ base, power }) => (key(base) === key(x) ? num(power) : power === 1 && base.t === "bin" && base.op === "^" && key(base.a) === key(x) ? base.b : null));
  const all = power.filter((p) => p !== null);
  if (all.length < 2) return build(c, items);
  return build(c, [{ base: bin("^", x, collect(all.reduce((a, b) => bin("+", a, b)), true)), power: 1 }, ...items.filter((_, i) => !power[i])]);
}

/** Joins equal terms: x/4 + x/8 → 3x/8. */
export function collect(F: Expr, keepConstants = false): Expr {
  const out: { c: number; items: Item[] }[] = [];
  for (const t of termsOf(F)) {
    const f = factorsOf(t);
    const same = out.find((x) => key(build(1, x.items)) === key(build(1, f.items)));
    if (same) same.c += f.c;
    else if (f.items.length || keepConstants) out.push(f); // otherwise a constant belongs to C
  }
  return total(out.filter((x) => Math.abs(x.c) > 1e-12).map((x) => build(x.c, x.items)));
}

/** Integrals known by heart, with a linear inside: the result is divided by the inner derivative. */
export function table(e: Expr, v: string): Expr | null {
  const { c, items } = factorsOf(e);
  if (!items.length) return scaled(c, variable(v));
  if (items.length !== 1) return null;
  const { base, power } = items[0];
  const inner = isExp(base);
  if (inner) {
    const l = linear(inner, v);
    return l && scaled(c / (l[0] * power), expOf(scaled(power, inner)));
  }
  const l = linear(base, v);
  if (l) return power === -1 ? scaled(c / l[0], lnAbs(base)) : scaled(c / (l[0] * (power + 1)), itemExpr({ base, power: power + 1 }));
  if (base.t === "bin" && base.op === "^" && isConstant(base.a, v) && power === 1) {
    const k = linear(base.b, v);
    const a = evaluate(base.a, {});
    return k && a > 0 ? bin("/", scaled(c / k[0], base), call("ln", base.a)) : null;
  }
  if (base.t === "call") {
    const k = linear(base.args[0], v);
    if (k) {
      const x = base.args[0];
      const d = c / k[0];
      if (power === 1 && base.fn === "sin") return scaled(-d, call("cos", x));
      if (power === 1 && base.fn === "cos") return scaled(d, call("sin", x));
      if (power === 1 && base.fn === "sinh") return scaled(d, call("cosh", x));
      if (power === 1 && base.fn === "cosh") return scaled(d, call("sinh", x));
      if (power === -2 && base.fn === "cos") return scaled(d, call("tan", x));
      if (power === -2 && base.fn === "sin") return scaled(-d, call("cot", x));
    }
  }
  const q = toPoly(base, v);
  if (q && degree(q) === 2) {
    const [q0, q1, q2] = q;
    if (power === -1 && q1 === 0 && q0 * q2 > 0) {
      const w = Math.sqrt(q0 * q2);
      return scaled(c / w, call("atan", scaled(q2 / w, variable(v))));
    }
    if (power === -0.5 && q2 < 0 && q1 === 0 && q0 > 0) return scaled(c / Math.sqrt(-q2), call("asin", scaled(Math.sqrt(-q2 / q0), variable(v))));
    if (power === -0.5 && q2 > 0 && q1 === 0) return scaled(c / Math.sqrt(q2), lnAbs(bin("+", scaled(Math.sqrt(q2), variable(v)), sqrt(base))));
  }
  return null;
}
