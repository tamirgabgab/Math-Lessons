import { quad } from "../analysis/quadrature";
import { hasVariable } from "../analysis/poly";
import { bin, derive, evaluate, neg, substitute, type Expr } from "../investigate/expr";
import { isSum, Notes, NoWay, tex, type Solved } from "./common";
import { tidyDerivative } from "./derivative";

/** F(v) = ∫ from a(v) to b(v) of f(t) dt. */
export interface Accumulated { f: Expr; t: string; a: Expr; b: Expr; v: string; name: string }

/** F'(v) = f(b)·b' − f(a)·a'. */
export function solveLeibniz({ f, t, a, b, v, name }: Accumulated): Solved {
  if (!hasVariable(a) && !hasVariable(b)) throw new NoWay("גבולות האינטגרל הם מספרים, ולכן הוא מספר והנגזרת שלו 0. לחישוב שלו יש את הכלי \"אינטגרלים\"");
  const notes = new Notes();
  const head = `${name}'(${v})`;
  const body = `${isSum(f) ? `\\left(${tex(f)}\\right)` : tex(f)}\\,d${t}`;
  notes.say("הפונקציה", `${name}(${v})=\\int_{${tex(a)}}^{${tex(b)}}${body}`);
  const one = (e: Expr) => e.t === "num" && e.v === 1;
  const end = (g: Expr, which: string) => {
    if (!hasVariable(g)) return null;
    const [dg, at] = [tidyDerivative(derive(g, v), v), substitute(f, t, g)];
    if (!one(dg)) notes.aside(`הגבול ה${which} והנגזרת שלו`, `${tex(g)}\\ \\Rightarrow\\ \\left(${tex(g)}\\right)'=${tex(dg)}`);
    const wrap = (e: Expr) => (isSum(e) || e.t === "neg" || (e.t === "num" && e.v < 0) ? `\\left(${tex(e)}\\right)` : tex(e));
    return { value: bin("*", at, dg), line: one(dg) ? wrap(at) : `${wrap(at)}\\cdot ${wrap(dg)}` };
  };
  notes.aside(hasVariable(a) ? "המשפט היסודי: מציבים כל גבול בפונקציה, כופלים בנגזרת שלו, ומחסרים" : "המשפט היסודי: מציבים את הגבול העליון בפונקציה, וכופלים בנגזרת שלו (כלל השרשרת)",
    hasVariable(a) ? `\\left(\\int_{a(${v})}^{b(${v})}f(t)\\,dt\\right)'=f\\left(b(${v})\\right)b'(${v})-f\\left(a(${v})\\right)a'(${v})` : `\\left(\\int_{c}^{b(${v})}f(t)\\,dt\\right)'=f\\left(b(${v})\\right)\\cdot b'(${v})`);
  const [low, high] = [end(a, "תחתון"), end(b, "עליון")];
  if (!high) notes.aside("הגבול העליון הוא מספר, ולכן הנגזרת שלו 0", `\\left(${tex(b)}\\right)'=0`);
  notes.say("מציבים", `${head}=${high?.line ?? ""}${low ? `-${low.line}` : ""}`);
  const raw = high && low ? bin("-", high.value, low.value) : high ? high.value : neg(low!.value);
  const out = tidyDerivative(raw, v);
  notes.say("מפשטים", `${head}=${tex(out)}`);

  // the derivative against the integral itself, calculated with numbers
  const F = (x: number) => quad((s) => evaluate(f, { [t]: s }), evaluate(a, { [v]: x }), evaluate(b, { [v]: x }));
  const checks = [0.4, 0.9, 1.3, 1.8, -0.6].flatMap((x) => {
    const h = 1e-3;
    const slope = (F(x - 2 * h) - 8 * F(x - h) + 8 * F(x + h) - F(x + 2 * h)) / (12 * h);
    const y = evaluate(out, { [v]: x });
    return Number.isFinite(slope) && Number.isFinite(y) ? [Math.abs(slope - y) < 1e-5 * (1 + Math.abs(y))] : [];
  });
  return { steps: notes.steps, answer: `${head}=${tex(out)}`, verified: checks.length > 0 && checks.every(Boolean) };
}

