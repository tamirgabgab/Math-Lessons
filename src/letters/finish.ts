import type { Env } from "../investigate/expr";
import { Notes, NoWay } from "../steps/common";
import { niceSamples } from "./cases";
import { eliminate, valuesOf, type Equation, type Found } from "./system";
import type { World } from "./world";

export interface Good { found: Found; env: Env; /** a = 2, b = 3 */ latex: string }

/**
 * Finds letters from equations, and drops the solutions that don't belong to the question.
 * `refuse` says why a choice of values isn't allowed, or null.
 */
export function findLetters(W: World, equations: readonly Equation[], wanted: readonly string[], notes: Notes, refuse: (env: Env) => string | null, all: readonly string[] = W.letters): Good[] {
  const live = equations.filter((e) => !W.isZero(e.value));
  if (!live.length) throw new NoWay("הנתונים מתקיימים תמיד, ולכן אי אפשר למצוא מהם את האותיות");
  const found = eliminate(W, live, wanted.map((l) => W.slot(l)), notes);
  const good: Good[] = [];
  let last = "";
  for (const s of found) {
    const known = wanted.filter((l) => s.has(W.slot(l)));
    const latex = known.map((l) => `${l}=${W.tex(s.get(W.slot(l))!)}`).join(",\\ ");
    const free = all.filter((l) => !s.has(W.slot(l)));
    let why = "";
    const env = niceSamples(free).slice(0, 400).map((start) => valuesOf(W, s, [...all], start)).find((e) => {
      const no = Object.values(e).every(Number.isFinite) ? refuse(e) : "הערכים לא קיימים";
      if (no) why ||= no;
      return !no;
    });
    if (!env) { last = `הפתרון $${latex}$ נפסל: ${why || "הוא לא מתאים לנתונים"}.`; notes.tell(last); continue; }
    if (!good.some((g) => g.latex === latex)) good.push({ found: s, env, latex });
  }
  if (!good.length) throw new NoWay(`אין ערכים של האותיות שמתאימים לכל הנתונים. ${last}`.trim());
  return good;
}
