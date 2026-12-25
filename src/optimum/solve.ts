import { fromPoly, toPoly } from "../analysis/poly";
import { exact } from "../analysis/exact";
import { evaluate, num, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { at, close, Notes, NoWay, tex, writePoly } from "../steps/common";
import { derivativeOf, solveDerivative, tidyDerivative } from "../steps/derivative";
import { ALL, solveIt } from "../steps/equation";
import { sortRoots, type Root } from "../steps/sets";
import { equalsWritten, written } from "../steps/radical";
import type { Built } from "./situations";

export interface Optimum {
  steps: Step[];
  /** Where it is, and the value there. */
  x: number;
  value: number;
  verified: boolean;
}
export type Goal = "max" | "min";
const WORD: Record<Goal, string> = { max: "מקסימום", min: "מינימום" };
/** "= 5/2" or "≈ 1.618" */
export const show = (v: number) => {
  const e = exact(v);
  // 96√3·π
  const pi = e.exact ? null : exact(v / Math.PI);
  return pi?.exact ? `=${pi.latex} \\pi` : e.exact ? `=${e.latex}` : equalsWritten(v);
};
/** An end of the interval, as a root. */
const end = (v: number): Root => ({ expr: written(v).expr, value: v });

/** x, the sign of f′ and what f does, between the ends of the interval. */
function table(v: string, d: Expr, name: string, prime: string, from: number, to: number, points: readonly Root[]): string {
  const ends = [Number.isFinite(from) ? tex(end(from).expr) : "-\\infty", Number.isFinite(to) ? tex(end(to).expr) : "\\infty"];
  const lo = Number.isFinite(from) ? from : (points[0]?.value ?? to) - 2;
  const hi = Number.isFinite(to) ? to : (points[points.length - 1]?.value ?? lo) + 2;
  const xs = [lo, ...points.map((p) => p.value), hi];
  const signs = xs.slice(1).map((x, i) => at(d, v, (x + xs[i]) / 2) > 0);
  const top = [ends[0]];
  const row = [""];
  const way = [""];
  signs.forEach((up, i) => {
    const point = points[i];
    top.push("\\quad\\quad", point ? tex(point.expr) : ends[1]);
    row.push(up ? "+" : "-", point ? "0" : "");
    way.push(up ? "\\nearrow" : "\\searrow", !point || up === signs[i + 1] ? "" : up ? "\\max" : "\\min");
  });
  return `\\begin{array}{|c|${"c|".repeat(top.length)}} \\hline ${[[v, ...top], [prime, ...row], [name, ...way]].map((r) => r.join(" & ")).join(" \\\\ \\hline ")} \\\\ \\hline \\end{array}`;
}

/** Differentiate, set to zero, check and answer. `closed`: the ends belong to the interval, and are compared too. */
export function findOptimum(f: Expr, v: string, name: string, from: number, to: number, goal: Goal, closed = false): Optimum {
  const notes = new Notes();
  const prime = name.includes("^") ? `\\left(${name}\\right)'` : `${name}'`;
  const poly = toPoly(f, v);
  let d: Expr;
  if (poly) {
    if (poly.length < 2) throw new NoWay("הפונקציה קבועה, ולכן אין לה מקסימום או מינימום");
    if (tex(f).includes("\\left(")) notes.say("פותחים סוגריים, כדי שיהיה קל לגזור", `${name}=${writePoly(poly, v)}`);
    d = fromPoly(poly.slice(1).map((c, i) => c * (i + 1)), v);
    notes.say("גוזרים", `${prime}=${tex(d)}`);
  } else {
    d = tidyDerivative(derivativeOf(f, v), v);
    // the solver writes f(x) and f′(x); here the function has its own name
    const own = (s: string) => s.split(`f'(${v})`).join(prime).split(`f(${v})`).join(name);
    for (const s of solveDerivative(f, v, "f").steps.slice(1)) if (s.latex) notes.say(s.why ?? "", own(s.latex));
  }
  notes.say("משווים לאפס", `${tex(d)}=0`);
  const found = solveIt(d, num(0), v, notes);
  if (found === ALL) throw new NoWay("הפונקציה קבועה, ולכן אין לה מקסימום או מינימום");
  const y = (x: number) => at(f, v, x);
  const inside = (x: number) => x > from + 1e-9 && x < to - 1e-9;
  const all = sortRoots(found.filter((r) => Math.abs(at(d, v, r.value)) < 1e-6 * (1 + Math.abs(y(r.value)))));
  const good = all.filter((r) => inside(r.value) && Number.isFinite(y(r.value)));
  const sign = closed ? "\\le " : "<";
  const range = `${Number.isFinite(from) ? `${tex(end(from).expr)}${sign}` : ""}${v}${Number.isFinite(to) ? `${sign}${tex(end(to).expr)}` : ""}`;
  for (const r of all) if (!good.includes(r)) notes.aside(`פוסלים, כי הנקודה לא בתוך התחום $${range}$`, `${v}=${tex(r.expr)}\\ \\times`);
  if (good.length) notes.say("הנקודות החשודות שבתוך התחום", good.map((r) => `${v}=${tex(r.expr)}`).join(",\\quad "));
  notes.aside(good.length ? "בודקים את הסימן של הנגזרת משני הצדדים" : "אין נקודה חשודה בתוך התחום. בודקים את הסימן של הנגזרת", table(v, d, name, prime, from, to, good));

  const better = (a: number, b: number) => (goal === "max" ? a > b : a < b);
  const candidates = [...good, ...(closed ? [from, to].filter(Number.isFinite).map(end) : [])].filter((r) => Number.isFinite(y(r.value)));
  if (!candidates.length) throw new NoWay(`לפונקציה אין ${WORD[goal]} בתחום הזה: הנגזרת לא מתאפסת בתוך התחום`);
  if (closed) notes.aside("משווים את הערכים בנקודות החשודות ובקצוות", candidates.map((r) => `${name}\\left(${tex(r.expr)}\\right)${show(y(r.value))}`).join(",\\quad "));
  const best = candidates.reduce((a, b) => (better(y(b.value), y(a.value)) ? b : a));
  const value = y(best.value);
  // nothing in the interval may be better, also far away and near the ends
  const reach = 50 * (1 + Math.abs(best.value));
  const [lo, hi] = [Number.isFinite(from) ? from : best.value - reach, Number.isFinite(to) ? to : best.value + reach];
  const N = 4000;
  for (let i = 0; i < N; i++) {
    const other = y(lo + ((hi - lo) * (i + 0.5)) / N);
    if (Number.isFinite(other) && better(other, value) && !close(other, value)) throw new NoWay(`לפונקציה אין ${WORD[goal]} מוחלט בתחום הזה: יש בו ערכים ${goal === "max" ? "גדולים" : "קטנים"} יותר מהערך בנקודה החשודה`);
  }
  notes.aside(`ה${WORD[goal]} מתקבל כאשר`, `${v}=${tex(best.expr)}`);
  return { steps: notes.steps, x: best.value, value, verified: Number.isFinite(value) };
}

/** The whole solution of a situation. */
export function solveSituation(b: Built, goal: Goal, what: string): Optimum {
  const range = `${tex(end(b.from).expr)}<x${Number.isFinite(b.to) ? `<${tex(end(b.to).expr)}` : ""}`;
  const steps: Step[] = [{ text: `**משתנה.** נסמן ב-$x$ את ${b.x}. התחום: $${range}$.` }, ...b.links];
  steps.push({ why: "**הפונקציה** שמחפשים את הקיצון שלה", latex: `${b.name}=${tex(b.f)}` });
  if (b.instead) steps.push({ why: b.instead.why, latex: `${b.instead.name}=${tex(b.instead.f)}` });
  const target = b.instead ?? b;
  const o = findOptimum(target.f, "x", target.name, b.from, b.to, goal);
  steps.push(...o.steps);
  const y = evaluate(b.f, { x: o.x });
  steps.push({ why: "מציבים ומוצאים את שאר הגדלים", latex: b.sizes(o.x).map((s) => `${s.symbol}${show(s.value)}`).join(",\\qquad ") });
  if (b.instead) steps.push({ why: b.instead.backWhy, latex: `${b.name}=\\sqrt{${exact(o.value).latex}}${show(y)}` });
  steps.push({ text: `**תשובה.** ${what} ${goal === "max" ? "הגדול" : "הקטן"} ביותר: $${b.name}${show(y)}$. הוא מתקבל כאשר $x${show(o.x)}$.` });
  return { steps, x: o.x, value: y, verified: o.verified && (!b.instead || close(b.instead.back(o.value), y)) };
}
