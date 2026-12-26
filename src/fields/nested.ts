import { limitOf } from "../analysis/asymptotic";
import { equalsTo } from "../analysis/exact";
import { build, factorsOf } from "../analysis/factors";
import { constant, fromPoly, hasVariable, scaled, toPoly } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { bin, evaluate, num, substitute, variable, type Env, type Expr } from "../investigate/expr";
import { exactly } from "../multi/common";
import { writes } from "../multi/double";
import { primitive } from "../stats/region";
import { isLong, rounded, type Notes } from "../steps/common";
import { close, isNothing, neat, r, rule, tex } from "./common";

/** Integrals inside each other, each one with numbers or with the outer letters as bounds. */

export interface Level {
  v: string;
  lo: Expr;
  hi: Expr;
}
export interface Value {
  value: number;
  /** The exact value, when there is one. */
  form: Expr | null;
  verified: boolean;
  note?: string;
}
export const level = (v: string, lo: number | Expr, hi: number | Expr): Level => ({ v, lo: typeof lo === "number" ? constant(lo) : lo, hi: typeof hi === "number" ? constant(hi) : hi });
export const letter = (v: string) => tex(variable(v)).trim();
const body = (e: Expr) => (e.t === "bin" && (e.op === "+" || e.op === "-") ? r`\left(${tex(e)}\right)` : e.t === "num" && e.v === 1 ? "" : tex(e));
export const d = (v: string) => r`\,d${letter(v)}`;
const sign = (l: Level) => r`\int_{${rounded(tex(l.lo))}}^{${rounded(tex(l.hi))}}`;
/** \int_0^{2π}\int_0^1 f dr dθ. The first level is the outer one. */
export const nestedTex = (f: Expr, levels: readonly Level[]) => `${levels.map(sign).join("\\!")} ${body(f)}${[...levels].reverse().map((l) => d(l.v)).join("")}`;

/** The value with numbers only. */
export function numericNested(f: Expr, levels: readonly Level[]): number {
  const go = (k: number, env: Env): number => {
    if (k === levels.length) return evaluate(f, env);
    const l = levels[k];
    const [a, b] = [evaluate(l.lo, env), evaluate(l.hi, env)];
    const g = (x: number) => go(k + 1, { ...env, [l.v]: x });
    return levels.length === 1 ? quad(g, a, b) : rule(g, a, b, levels.length > 2 ? 1 : 3);
  };
  return go(0, {});
}

/** Writes the integrals from the inside out. `name` is what the whole integral equals, for the last line. A root that ends on the edge needs a larger `tolerance`: every level is also checked by itself. */
export function nested(f: Expr, levels: readonly Level[], notes: Notes, name = "", tolerance = 1e-6): Value {
  const check = numericNested(f, levels);
  if (!Number.isFinite(check)) throw new Error("האינטגרל לא התכנס, או שהפונקציה לא מוגדרת בחלק מהתחום");
  const start = notes.steps.length;
  let g = f;
  for (let k = levels.length - 1; k >= 0; k--) {
    const l = levels[k];
    const outer = levels.slice(0, k);
    const inside = (t: number): Env => outer.reduce<Env>((env, o) => ({ ...env, [o.v]: evaluate(o.lo, env) + t * (evaluate(o.hi, env) - evaluate(o.lo, env)) }), {});
    if (isNothing(g)) {
      if (k === levels.length - 1) notes.say("האינטגרנד הוא אפס", `${name || nestedTex(f, levels)}=0`);
      else notes.tell("האינטגרל הפנימי יצא $0$, ולכן כל האינטגרל הוא $0$.");
      return { value: 0, form: constant(0), verified: close(check, 0) };
    }
    const env = inside(0.41);
    const [lo, hi] = [evaluate(l.lo, env), evaluate(l.hi, env)];
    const point = { ...env, [l.v]: lo + 0.53 * (hi - lo) };
    const poly = !outer.length ? toPoly(g, l.v) : null;
    // a number such as √5 is kept as it is: 3√5·t and not 6.708t
    const F = !hasVariable(g) ? scaledBy(g, l.v) : poly ? fromPoly([0, ...poly.map((c, i) => c / (i + 1))], l.v) : held(g) ? times(held(g)!.front, primitive(held(g)!.rest, l.v, point)) : primitive(g, l.v, point);
    const value = F && place(F, l, outer.length > 0);
    const good = value && (outer.length ? [0.13, 0.58, 0.87] : [0.5]).every((t) => {
      const e = inside(t);
      const n = quad((x) => evaluate(g, { ...e, [l.v]: x }), evaluate(l.lo, e), evaluate(l.hi, e));
      return close(evaluate(value, e), n, 1e-7);
    });
    if (!F || !good) {
      notes.steps.length = start;
      notes.say("הערך המספרי", `${name || nestedTex(f, levels)}${equalsTo(check)}`);
      return { value: check, form: null, verified: false, note: "אין לכלי קדומה לאינטגרל הזה, ולכן הערך חושב מספרית." };
    }
    const bracket = r`\left[${tex(F)}\right]_{${rounded(tex(l.lo))}}^{${rounded(tex(l.hi))}}`;
    if (k > 0) {
      const next = constantOf(neat(value), value, outer.map((o) => o.v));
      notes.say(`האינטגרל לפי $${letter(l.v)}$`, `${sign(l)} ${body(g)}${d(l.v)}=${bracket}=${tex(shorter(next, value))}`);
      g = shorter(next, value);
    } else {
      const v = evaluate(value, {});
      notes.say(levels.length > 1 ? `האינטגרל החיצוני לפי $${letter(l.v)}$` : "מחשבים", `${levels.length === 1 && name && !name.includes("\\int") ? `${name}=` : ""}${sign(l)} ${body(g)}${d(l.v)}=${bracket}${writes(v, value)}`);
      return { value: v, form: exactly(value) ?? constant(v), verified: close(v, check, tolerance) };
    }
  }
  return { value: evaluate(g, {}), form: g, verified: close(evaluate(g, {}), check) };
}
const scaledBy = (g: Expr, v: string) => (g.t === "num" ? scaled(g.v, variable(v)) : g.t === "neg" ? ({ t: "neg", a: bin("*", g.a, variable(v)) } as Expr) : bin("*", g, variable(v)));
/** (e − 1)/3·sinφ and not 0.5728·sinφ: the number in front is read where the rest of the product is 1. */
function constantOf(next: Expr, value: Expr, outer: readonly string[]): Expr {
  if (!hasVariable(next) || !isLong(tex(next))) return next;
  const { c, items } = factorsOf(next);
  const rest = build(1, items);
  if (isLong(tex(rest))) return next;
  for (const at of [constant(1), constant(Math.PI / 2), num(0)]) {
    const put = (e: Expr) => outer.reduce((x, v) => substitute(x, v, at), e);
    if (!close(evaluate(put(rest), {}), 1)) continue;
    const front = exactly(put(value));
    if (front && close(evaluate(front, {}), c) && !isLong(tex(front))) return bin("*", front, rest);
  }
  return next;
}
/** A number that has no short decimal, in front of the rest: it stays as it is, and only the rest is integrated. */
const held = (g: Expr) => (g.t === "bin" && g.op === "*" && !hasVariable(g.a) && hasVariable(g.b) && isLong(tex(constant(evaluate(g.a, {})))) ? { front: g.a, rest: g.b } : null);
const times = (front: Expr, F: Expr | null) => F && (F.t === "neg" ? ({ t: "neg", a: bin("*", front, F.a) } as Expr) : bin("*", front, F));
/** π/4 and not 0.7854 */
const shorter = (a: Expr, b: Expr) => (!hasVariable(a) && isLong(tex(a)) ? exactly(b) ?? a : a);

function place(F: Expr, l: Level, open: boolean): Expr | null {
  const at = (x: Expr, side: 1 | -1): Expr | null => {
    const e = substitute(F, l.v, x);
    if (open || Number.isFinite(evaluate(e, {}))) return e;
    const v = limitOf(F, l.v, { at: evaluate(x, {}), side });
    return typeof v === "number" ? constant(v) : null;
  };
  const [hi, lo] = [at(l.hi, -1), at(l.lo, 1)];
  return hi && lo && bin("-", hi, lo);
}
