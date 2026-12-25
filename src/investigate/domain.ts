import { bin, call, evaluate, isConstant, num, type Expr } from "./expr";
import { isRoot } from "./numeric";

/** A condition the structure of the expression puts on x: `arg` compared with 0. */
export interface Condition {
  arg: Expr;
  rel: "!=" | ">" | ">=";
}

/** Denominator ≠ 0, even root ≥ 0, logarithm > 0, and so on, in the order they appear. */
export function conditionsOf(e: Expr, v: string): Condition[] {
  const out: Condition[] = [];
  const add = (arg: Expr, rel: Condition["rel"]) => {
    if (!isConstant(arg, v)) out.push({ arg, rel });
  };
  const walk = (x: Expr) => {
    if (x.t === "neg") walk(x.a);
    if (x.t === "bin") {
      walk(x.a);
      walk(x.b);
      if (x.op === "/") add(x.b, "!=");
      if (x.op === "^") {
        const p = isConstant(x.b, v) ? evaluate(x.b, {}) : null;
        if (p === null) add(x.a, ">");
        else if (!Number.isInteger(p)) add(x.a, p > 0 ? ">=" : ">");
        else if (p < 0) add(x.a, "!=");
      }
    }
    if (x.t === "call") {
      x.args.forEach(walk);
      const [a, b] = x.args;
      if (x.fn === "ln" || x.fn === "lg") add(a, ">");
      if (x.fn === "log") {
        add(b ?? a, ">");
        if (b) {
          add(a, ">");
          add(bin("-", a, num(1)), "!=");
        }
      }
      if (x.fn === "sqrt") add(a, ">=");
      if (x.fn === "nroot" && evaluate(b, {}) % 2 === 0) add(a, ">=");
      if (x.fn === "tan") add(call("cos", a), "!=");
      if (x.fn === "cot") add(call("sin", a), "!=");
      if (x.fn === "asin" || x.fn === "acos") add(bin("-", num(1), bin("^", a, num(2))), ">=");
    }
  };
  walk(e);
  return out;
}

/** Is x allowed? `x` may be a zero of a condition's argument, where rounding can't be trusted. */
export function allowed(conditions: readonly Condition[], v: string, x: number): boolean {
  return conditions.every(({ arg, rel }) => {
    const g = (t: number) => evaluate(arg, { [v]: t });
    const y = g(x);
    if (isRoot(g, x)) return rel === ">=";
    return Number.isFinite(y) && (rel === "!=" ? y !== 0 : y > 0);
  });
}

