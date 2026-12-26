import { constant, total } from "../analysis/poly";
import { rule } from "../fields/common";
import { evaluate, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { readIn } from "../stats/read";
import { Notes } from "../steps/common";
import { at, lap, plus, readTerms, shift, termExpr, tex, transformAt, transformOf, type Term } from "./terms";

/** F(s) from f(t), by the table and its rules. */
export interface Answer { question: string; steps: Step[]; verified: boolean; note?: string }

export const readTime = (latex: string) => readIn(latex.replace(/^\s*[a-z]\s*(?:\\left)?\(\s*t\s*(?:\\right)?\)\s*=/, ""), ["t"], "none").e;
/** k·L{f}, without a 1. */
const times = (c: number, what: string) => (c === 1 ? what : c === -1 ? `-${what}` : `${tex(constant(c))}\\,${what}`);

/** The steps for one function of the table, without its number. */
function one(t: Term, notes: Notes) {
  const f = { ...t, c: 1 };
  const [name, F] = [lap(tex(termExpr(f))), tex(transformOf(f))];
  const simple = { ...f, a: 0 };
  const poly = f.k > 0;
  if (f.w && poly) {
    // the power of t: a derivative in s
    const wave = { ...simple, k: 0 };
    notes.aside("קודם בלי החזקה של $t$, מהטבלה", `G(s)=${lap(tex(termExpr(wave)))}=${tex(transformOf(wave))}`);
        if (f.k <= 2) notes.aside(f.k === 1 ? "כפל ב-$t$: גוזרים לפי $s$ ומחליפים סימן" : "כפל ב-$t^2$: גוזרים פעמיים לפי $s$", `${lap(tex(termExpr(simple)))}=${f.k === 1 ? "-G'(s)" : "G''(s)"}=${tex(transformOf(simple))}`);
    else notes.aside(`כפל ב-$t^{${f.k}}$: גוזרים ${f.k} פעמים לפי $s$`, `${lap(tex(termExpr(simple)))}=${f.k % 2 ? "-" : ""}G^{(${f.k})}(s)=${tex(transformOf(simple))}`);
  } else if (f.a && (f.w || poly)) notes.aside("קודם בלי האקספוננט, מהטבלה", `${lap(tex(termExpr(simple)))}=${tex(transformOf(simple))}`);
  if (f.a && (f.w || poly)) notes.aside(`משפט ההזזה: כפל ב-$${tex(termExpr({ c: 1, k: 0, a: f.a, b: 0, w: "" }))}$ מחליף את $s$ ב-$${tex(shift(f.a))}$`, `${name}=${F}`);
  else if (!(f.w && poly)) notes.aside("מהטבלה", `${name}=${F}`);
}

/** The transform of f with all the steps. Returns the terms, for whoever continues from here. */
export function transformInto(f: Expr, notes: Notes, name = "f", big = "F"): { terms: Term[]; F: Expr } {
  const { terms, rewritten } = readTerms(f);
  if (rewritten) notes.say("כותבים כסכום, בעזרת זהויות", `${name}(t)=${tex(rewritten)}`);
  if (!terms.length) return { terms, F: constant(0) };
  if (terms.length > 1 || Math.abs(terms[0].c - 1) > 1e-12) notes.say("לינאריות: כל מחובר לחוד, והמספרים יוצאים החוצה", `${big}(s)=${plus(terms.map((t) => times(t.c, lap(tex(termExpr({ ...t, c: 1 }))))))}`);
  for (const t of terms) one(t, notes);
  const F = total(terms.map(transformOf));
  notes.say(terms.length > 1 ? "מחברים" : "התוצאה", `${big}(s)=${tex(F)}`);
  return { terms, F };
}
/** The definition, by numbers: ∫₀^∞ e^{−st} f(t) dt. */
export function byDefinition(f: Expr, s: number, a: number): number {
  const end = 46 / (s - a);
  return rule((t) => Math.exp(-s * t) * evaluate(f, { t }), 0, end, 60);
}
export function transform(latex: string): Answer & { F: Expr } {
  const f = readTime(latex);
  const notes = new Notes();
  const { terms, F } = transformInto(f, notes);
  const a = Math.max(0, ...terms.map((t) => t.a));
  const verified = [1.2, 2.5].every((d) => {
    const [l, m, n] = [at(F, a + d), byDefinition(f, a + d, a), transformAt(terms, a + d)];
    return Math.abs(l - m) < 1e-6 * (1 + Math.abs(l)) && Math.abs(l - n) < 1e-9 * (1 + Math.abs(l));
  });
  const where = Math.max(...terms.map((t) => t.a), terms.length ? -Infinity : 0);
  return { question: `חשבו את התמרת לפלס של $f(t)=${tex(f)}$.`, steps: notes.steps, verified, F, note: `ההתמרה קיימת עבור s > ${Number(where.toFixed(3))}.` };
}

