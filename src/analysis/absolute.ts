import type { Answer } from "../draw/answers";
import { bin, call, derive, evaluate, neg, num, toNotebook, type Expr } from "../investigate/expr";
import { findRoots } from "../investigate/numeric";
import { NoWay, parts } from "../steps/common";
import { rootsOf } from "../steps/equation";
import { sortRoots, type Root } from "../steps/sets";
import { equalsTo, exact } from "./exact";
import { collect } from "./factors";
import { integrate } from "./integrate";
import { constant, fromPoly, hasVariable, termsOf, toPoly, total } from "./poly";
import { quad } from "./quadrature";

/** Integrals of functions with an absolute value: the line is cut where the inside changes its sign. */

const isBar = (x: Expr) => x.t === "call" && x.fn === "abs" && hasVariable(x);
export const hasBars = (e: Expr) => parts(e, isBar).length > 0;
const r = String.raw;

/** e without bars, as it is near the point x. */
export function opened(e: Expr, v: string, x: number): Expr {
  const go = (t: Expr): Expr => {
    if (t.t === "neg") return tidy(neg(go(t.a)), v);
    if (t.t === "bin") return bin(t.op, go(t.a), go(t.b));
    if (t.t !== "call") return t;
    if (!isBar(t)) return call(t.fn, ...t.args.map(go));
    const inside = go(t.args[0]);
    return evaluate(inside, { [v]: x }) >= 0 ? inside : tidy(neg(inside), v);
  };
  return tidy(go(e), v);
}
const tidy = (e: Expr, v: string): Expr => {
  const p = toPoly(e, v);
  return p ? fromPoly(p, v) : e;
};
const integral = (f: Expr, v: string) => `${termsOf(f).length > 1 ? `\\left(${toNotebook(f)}\\right)` : toNotebook(f)}\\,d${v}`;
/** x − x²/2 term by term, and not −(1 − x)²/2. */
function primitive(f: Expr, v: string): Expr | null {
  const p = toPoly(f, v);
  if (p) return fromPoly([0, ...p.map((c, k) => c / (k + 1))], v);
  const F = integrate(f, v);
  return F && collect(F.F);
}

/** Where the inside of one of the bars is zero, by algebra. */
export function barZeros(e: Expr, v: string): Root[] | null {
  const out: Root[] = [];
  for (const b of parts(e, isBar)) {
    let found: Root[] | null;
    try {
      found = rootsOf((b as Extract<Expr, { t: "call" }>).args[0], v);
    } catch (error) {
      if (error instanceof NoWay) return null;
      throw error;
    }
    if (found?.some((x) => x.approx)) return null;
    out.push(...(found ?? []));
  }
  return sortRoots(out);
}

/** ∫|x − 1|dx, as one continuous function by cases. null when there are no bars, or a part has no antiderivative. */
export function barsAnswers(e: Expr, v: string): Answer[] | null {
  if (!hasBars(e)) return null;
  const cuts = barZeros(e, v);
  if (!cuts) throw new NoWay("כשבתוך הערך המוחלט יש אינסוף נקודות אפס, או שאין להן ביטוי פשוט, עוברים ל\"עם גבולות\"");
  // ln x is only on the right of 0, so the sample has to be close enough
  const near = (x: number, side: number) => [1.3, 0.4, 0.1, 0.01].map((h) => x + side * h).find((t) => Number.isFinite(evaluate(e, { [v]: t }))) ?? x + side;
  const inside = cuts.length ? [near(cuts[0].value, -1), ...cuts.slice(1).map((c, i) => (c.value + cuts[i].value) / 2), near(cuts[cuts.length - 1].value, 1)] : [0.7];
  const pieces = inside.map((x) => opened(e, v, x));
  const found = pieces.flatMap((f) => primitive(f, v) ?? []);
  if (found.length < pieces.length) return null;
  const range = (i: number) => `${i ? `${toNotebook(cuts[i - 1].expr)}\\le ` : ""}${v}${i < cuts.length ? `<${toNotebook(cuts[i].expr)}` : ""}`.replace(/^(.+)\\le ([a-z])$/, "$2\\ge $1");
  const cases = (list: readonly string[]) => (list.length === 1 ? list[0] : `\\begin{cases} ${list.map((t, i) => `${t} & ${range(i)}`).join(r` \\ `)} \\end{cases}`);
  // the pieces have to meet
  let shift = 0;
  const F = found.map((own, i) => {
    if (i) shift += evaluate(found[i - 1], { [v]: cuts[i - 1].value }) - evaluate(own, { [v]: cuts[i - 1].value });
    return total([own, constant(shift)]);
  });
  const f = toNotebook(e);
  const answers: Answer[] = [
    { id: "cases", title: "בלי ערך מוחלט", question: `כתוב את $${f}$ בלי ערך מוחלט.`, answer: `${cuts.length ? `מה שבתוך הערך המוחלט מתאפס ב-$${v}=${cuts.map((c) => toNotebook(c.expr)).join(",\\ ")}$. בודקים את הסימן בכל תחום:` : "מה שבתוך הערך המוחלט לא מחליף סימן:"}\n$$${f}=${cases(pieces.map(toNotebook))}$$` },
    { id: "pieces", title: "אינטגרל בכל תחום", answer: found.map((x, i) => `${cuts.length ? `$${range(i)}$: ` : ""}$\\int ${integral(pieces[i], v)}=${toNotebook(x)}+C${cuts.length ? `_{${i + 1}}` : ""}$`).join("\n") },
  ];
  if (cuts.length) answers.push({ id: "meet", title: "חיבור הקבועים", answer: "פונקציה קדומה היא רציפה, ולכן בוחרים את הקבועים כך שהחלקים ייפגשו בנקודות המעבר. נשאר קבוע אחד, $C$." });
  return [...answers, { id: "result", title: "התוצאה", question: `חשב את $\\int ${integral(e, v)}$.`, answer: `$$\\int ${integral(e, v)}=${cases(F.map(toNotebook))}+C$$` }];
}

/** ∫ from a to b, cut where the inside changes its sign. null when there is nothing to cut or a part isn't solved. */
export function barsBetween(e: Expr, v: string, a: number, b: number): Answer[] | null {
  if (!hasBars(e) || ![a, b].every(Number.isFinite) || !(a < b)) return null;
  const n = 4000;
  const xs = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * (i + 0.0137)) / (n + 0.03));
  const zeros = parts(e, isBar).flatMap((x) => {
    const g = (x as Extract<Expr, { t: "call" }>).args[0];
    if (hasBars(g)) return barZeros(g, v)?.map((c) => c.value) ?? [];
    let d: Expr;
    try { d = derive(g, v); } catch { d = num(NaN); }
    return findRoots((t) => evaluate(g, { [v]: t }), (t) => evaluate(d, { [v]: t }), xs);
  });
  const nested = parts(e, isBar).some((x) => hasBars((x as Extract<Expr, { t: "call" }>).args[0]));
  const more = nested ? (barZeros(e, v) ?? []).map((c) => c.value) : [];
  const small = 1e-7 * (1 + Math.abs(a) + Math.abs(b));
  const cuts = [...zeros, ...more].filter((x) => x > a + small && x < b - small).sort((x, y) => x - y).filter((x, i, all) => !i || x - all[i - 1] > small);
  if (cuts.length > 12) throw new NoWay("בתחום הזה הביטוי שבערך המוחלט מחליף סימן יותר מ-12 פעמים. צריך תחום קטן יותר");
  const ends = [a, ...cuts, b];
  const T = (x: number) => exact(x).latex;
  const pieces = ends.slice(1).map((to, i) => ({ from: ends[i], to, f: opened(e, v, (ends[i] + to) / 2) }));
  const solved = pieces.flatMap((p) => primitive(p.f, v) ?? []);
  if (solved.length < pieces.length) return null;
  const f = toNotebook(e);
  const values = pieces.map((p, i) => evaluate(solved[i], { [v]: p.to }) - evaluate(solved[i], { [v]: p.from }));
  const sum = values.reduce((s, x) => s + x, 0);
  const check = pieces.reduce((s, p) => s + quad((x) => evaluate(e, { [v]: x }), p.from, p.to), 0);
  if (!Number.isFinite(sum) || Math.abs(sum - check) > 1e-7 * (1 + Math.abs(sum))) return null;
  const tidyValue = (x: number) => (Math.abs(x) < 1e-12 ? 0 : x);
  const line = pieces.map((p) => `\\int_{${T(p.from)}}^{${T(p.to)}}${integral(p.f, v)}`).join("+");
  return [
    { id: "zeros", title: "איפה הסימן מתחלף", question: `איפה הביטוי שבתוך הערך המוחלט מחליף סימן בין $${T(a)}$ ל-$${T(b)}$?`, answer: cuts.length ? `הוא מתאפס ב-$${v}=${cuts.map(T).join(",\\ ")}$, ולכן מפצלים שם את האינטגרל.` : `הוא לא מתאפס בתוך הקטע, ולכן הסימן קבוע ואין צורך לפצל: $${f}=${toNotebook(pieces[0].f)}$.` },
    { id: "split", title: "הפיצול", answer: `$$\\int_{${T(a)}}^{${T(b)}}${integral(e, v)}=${line}$$` },
    { id: "parts", title: "כל חלק בנפרד", answer: pieces.map((p, i) => `$\\int_{${T(p.from)}}^{${T(p.to)}}${integral(p.f, v)}=\\left[${toNotebook(solved[i])}\\right]_{${T(p.from)}}^{${T(p.to)}}${equalsTo(tidyValue(values[i]))}$`).join("\n") },
    { id: "result", title: "התוצאה", question: `חשב את $\\int_{${T(a)}}^{${T(b)}}${integral(e, v)}$.`, answer: `$$\\int_{${T(a)}}^{${T(b)}}${integral(e, v)}${pieces.length > 1 && values.every((x) => exact(tidyValue(x)).exact) ? `=${values.map((x, i) => { const t = exact(tidyValue(x)).latex; return i && !t.startsWith("-") ? `+${t}` : t; }).join("")}` : ""}${equalsTo(tidyValue(sum))}$$\nנבדק בחישוב מספרי.` },
  ];
}
