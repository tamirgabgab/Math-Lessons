import { constant, hasVariable, scaled, termsOf, total } from "../analysis/poly";
import { bin, evaluate, num, variable, type Env, type Expr } from "../investigate/expr";
import { isLong, Notes, NoWay, rounded } from "../steps/common";
import { flat, partial, tex } from "./common";
import { checks, type Solution } from "./surface";

/** The linear approximation and Taylor's polynomial of order 2, for two or three variables. */

export interface Approximation extends Solution {
  /** The polynomial, for the graph. */
  polynomial: Expr;
  /** What it gives at the target, and the real value. */
  value: number | null;
  real: number | null;
  /** The bound of the error of the linear approximation. */
  bound: number | null;
}
/** 3.02 − 3 is 0.02 and not 0.0200000000000002. */
const clean = (v: number) => Number(v.toPrecision(12)) + 0;
const val = (v: number) => rounded(tex(constant(clean(v))));
/** A number as it is typed: 0.02 and not 1/50. */
const plain = (v: number, digits = 7) => { const [m, e] = String(Number(v.toPrecision(digits))).split("e"); return e ? `${m}\\cdot 10^{${Number(e)}}` : m; };
const equals = (v: number, digits = 7) => (Math.abs(Number(v.toPrecision(digits)) - v) < 1e-11 * Math.max(1, Math.abs(v)) ? `=${plain(v, digits)}` : `\\approx ${plain(v, digits)}`);
const inBrackets = (s: string) => (s.startsWith("-") ? `\\left(${s}\\right)` : s);
/** Rounded up, so that a bound stays a bound. */
const upwards = (v: number) => { if (!(v > 1e-14)) return 0; const k = 10 ** (1 - Math.floor(Math.log10(v))); return clean(Math.ceil(v * k - 1e-9) / k); };
const numberLast = (e: Expr) => total([...termsOf(e).filter(hasVariable), ...termsOf(e).filter((t) => !hasVariable(t))]);

export function approximate(f: Expr, vars: readonly string[], at: readonly number[], target: readonly number[] | null, order: 1 | 2): Approximation {
  const notes = new Notes();
  const env: Env = Object.fromEntries(vars.map((v, i) => [v, at[i]]));
  const args = vars.join(",");
  const P = `(${at.map((v) => val(v)).join(",")})`;
  const f0 = evaluate(f, env);
  if (!Number.isFinite(f0)) throw new NoWay("הפונקציה לא מוגדרת בנקודה הזאת");
  const first = vars.map((v) => partial(f, v));
  const g = first.map((d) => evaluate(d, env));
  if (!g.every(Number.isFinite)) throw new NoWay("הנגזרות החלקיות לא קיימות בנקודה הזאת, ולכן אין קירוב לינארי");
  const second = vars.map((_, i) => vars.map((w, j) => (j < i ? null : partial(first[i], w))));
  const h = second.map((row) => row.map((d) => (d ? evaluate(d, env) : 0)));
  if (order === 2 && !h.flat().every(Number.isFinite)) throw new NoWay("הנגזרות השניות לא קיימות בנקודה הזאת");
  /** Small numbers are what this question is about, so they aren't rounded to four digits. */
  const small = (why: string, latex: string) => void notes.steps.push({ why, latex });
  const steps = target ? target.map((t, i) => clean(t - at[i])) : null;
  const real = target ? evaluate(f, Object.fromEntries(vars.map((v, i) => [v, target[i]]))) : null;
  if (target && !Number.isFinite(real)) throw new NoWay("הפונקציה לא מוגדרת בנקודה שבה מחשבים");

  notes.say("הפונקציה", `f(${args})=${tex(f)}`);
  if (target && steps) small(`בוחרים נקודה קרובה שבה קל לחשב: $${P}$. ההפרשים ממנה`, vars.map((v, i) => `\\Delta ${v}=${plain(target[i], 12)}-${inBrackets(val(at[i]))}=${plain(steps[i])}`).join(",\\quad "));
  notes.say("הערך בנקודה", `f${P}=${val(f0)}`);
  vars.forEach((v, i) => notes.say(`הנגזרת לפי $${v}$, ומציבים את הנקודה`, `f_${v}=${tex(first[i])}\\ \\Rightarrow\\ f_${v}${P}=${val(g[i])}`));

  const shift = vars.map((v, i) => (at[i] ? `\\left(${rounded(tex(bin(at[i] < 0 ? "+" : "-", variable(v), constant(Math.abs(at[i])))))}\\right)` : v));
  const moved = vars.map((v, i): Expr => (at[i] ? bin("-", variable(v), constant(at[i])) : variable(v)));
  /** "+ 3/5 (x − 3)", nothing for a zero and no 1 in front. */
  const piece = (c: number, what: string) => (Math.abs(c) < 1e-12 ? "" : `${c < 0 ? "-" : "+"}${Math.abs(Math.abs(c) - 1) < 1e-12 ? "" : val(Math.abs(c))}${what}`);
  const joined = (list: readonly string[]) => list.join("").replace(/^\+/, "") || "0";
  const zero = Math.abs(f0) < 1e-12 ? "" : val(f0);
  const lines = g.map((c, i) => piece(c, shift[i]));
  const linear = total([constant(f0), ...g.map((c, i) => scaled(c, moved[i]))]);
  notes.say(`הקירוב הלינארי${vars.length === 2 ? ", שהוא המישור המשיק" : ""}: $L=f+${vars.map((v, i) => `f_${v}\\cdot(${v}-${"abc"[i]})`).join("+")}$`, `L(${args})=${joined([zero, ...lines])}`);

  /** The numbers of a polynomial, term by term. */
  const put = (pieces: readonly { c: number; of: string }[]) => joined([zero, ...pieces.filter((p) => Math.abs(p.c) > 1e-12).map((p) => `${p.c < 0 ? "-" : "+"}${Math.abs(Math.abs(p.c) - 1) < 1e-12 ? "" : `${val(Math.abs(p.c))}\\cdot `}${p.of}`)]);
  const L = steps ? f0 + g.reduce((s, c, i) => s + c * steps[i], 0) : null;
  const flatOnes = steps ? g.map((c, i) => ({ c, of: inBrackets(plain(steps[i])) })) : [];
  if (steps) small("מציבים את ההפרשים", `L(${target!.map((t) => plain(t, 12)).join(",")})=${put(flatOnes)}${equals(L!, 8)}`);

  let good = vars.every((v, i) => checks(f, v, first[i])) && second.every((row, i) => row.every((d, j) => !d || checks(first[i], vars[j], d)));
  let polynomial = linear;
  let value = L;
  let bound: number | null = null;
  const pairs = vars.flatMap((v, i) => vars.slice(i).map((w, k) => ({ i, j: i + k, name: `f_{${v}${w}}`, d: second[i][i + k]!, at: h[i][i + k], times: k ? 2 : 1 })));
  if (order === 2 || steps) for (const p of pairs) notes.say(p.times === 1 ? `הנגזרת השנייה לפי $${vars[p.i]}$` : "הנגזרת המעורבת", `${p.name}=${tex(p.d)}${order === 2 ? `\\ \\Rightarrow\\ ${p.name}${P}=${val(p.at)}` : ""}`);

  if (order === 2) {
    const formula = pairs.map((p) => `${p.times === 2 ? "2" : ""}${p.name}\\,\\Delta ${vars[p.i]}${p.times === 2 ? `\\,\\Delta ${vars[p.j]}` : "^2"}`).join("+");
    const squares = pairs.map((p) => ({ c: (p.at * p.times) / 2, what: p.times === 2 ? `${shift[p.i]}${shift[p.j]}` : `${shift[p.i]}^{2}`, e: p.times === 2 ? bin("*", moved[p.i], moved[p.j]) : bin("^", moved[p.i], num(2)) }));
    notes.say(`פולינום טיילור מסדר 2 מוסיף את החלק הריבועי: $T_2=L+\\frac{1}{2}\\left(${formula}\\right)$`, `T_2(${args})=${joined([zero, ...lines, ...squares.map((q) => piece(q.c, q.what))])}`);
    polynomial = total([linear, ...squares.filter((q) => Math.abs(q.c) > 1e-12).map((q) => scaled(q.c, q.e))]);
    if (at.some(Boolean)) {
      const open = numberLast(flat(polynomial));
      if (!isLong(tex(open))) notes.say("פותחים סוגריים", `T_2(${args})=${tex(open)}`);
    }
    if (steps) {
      const of = pairs.map((p, k) => ({ c: squares[k].c, of: p.times === 2 ? `${inBrackets(plain(steps[p.i]))}\\cdot ${inBrackets(plain(steps[p.j]))}` : `${inBrackets(plain(steps[p.i]))}^{2}` }));
      value = L! + pairs.reduce((s, p, k) => s + squares[k].c * steps[p.i] * steps[p.j], 0);
      small("מציבים את ההפרשים", `T_2(${target!.map((t) => plain(t, 12)).join(",")})=${put([...flatOnes, ...of])}${equals(value, 9)}`);
    }
  }
  if (steps && real !== null) {
    if (order === 1) {
      // the greatest value of every second derivative on the box between the two points
      const most = pairs.map((p) => {
        let m = 0;
        const n = vars.length === 2 ? 24 : 9;
        const go = (k: number, e: Env) => { if (k === vars.length) { const y = Math.abs(evaluate(p.d, e)); if (Number.isFinite(y)) m = Math.max(m, y); else m = NaN; return; } for (let i = 0; i <= n; i++) go(k + 1, { ...e, [vars[k]]: at[k] + (steps[k] * i) / n }); };
        go(0, {});
        return upwards(m);
      });
      if (most.every(Number.isFinite)) {
        const names = pairs.map((p) => `\\left|${p.name}\\right|\\le ${plain(most[pairs.indexOf(p)])}`);
        small(`כמה טועים? השארית תלויה בנגזרות השניות. חוסמים אותן בין $${P}$ לבין הנקודה שמחשבים`, names.join(",\\quad "));
        const raw = pairs.reduce((s, p, k) => s + (most[k] * p.times * Math.abs(steps[p.i] * steps[p.j])) / 2, 0);
        bound = upwards(raw);
        small("חסם לשגיאה", `\\left|f-L\\right|\\le \\frac{1}{2}\\left(${pairs.map((p, k) => (!most[k] ? "" : `${p.times === 2 ? "2\\cdot " : ""}${plain(most[k])}\\cdot ${p.times === 2 ? `${plain(Math.abs(steps[p.i]))}\\cdot ${plain(Math.abs(steps[p.j]))}` : `${plain(Math.abs(steps[p.i]))}^{2}`}`)).filter(Boolean).join("+") || "0"}\\right)\\le ${plain(bound)}`);
        good &&= Math.abs(real - L!) <= bound + 1e-12;
      }
    }
    const miss = Math.abs(real - value!);
    small("להשוואה, הערך במחשבון", `f(${target!.map((t) => plain(t, 12)).join(",")})${equals(real, order === 1 ? 7 : 9)}`);
    small("השגיאה בפועל", `\\left|f-${order === 1 ? "L" : "T_2"}\\right|${miss < 1e-13 ? "=0" : `\\approx ${plain(miss, 2)}`}${order === 2 ? `,\\qquad \\left|f-L\\right|${Math.abs(real - L!) < 1e-13 ? "=0" : `\\approx ${plain(Math.abs(real - L!), 2)}`}` : ""}`);
  }
  return { steps: notes.steps, verified: good, polynomial, value, real, bound };
}
