import { num, type Expr } from "../investigate/expr";
import { evaluate, polyAdd, Q, rat, rootsOf, toNumber, type Rat } from "../linalg/field";
import type { Step } from "../linalg/answers";
import { tex } from "../steps/common";
import { exprOf, multiply, polyExpr, split, type Terms } from "./terms";

type P = readonly Rat[];
/** p(from + t) as a polynomial in t. */
export function moved(p: P, from: number): Rat[] {
  let out: P = [];
  for (const c of [...p].reverse()) out = polyAdd(Q, multiply(out, [rat(BigInt(from)), Q.one]), [c]);
  return [...out];
}

type Why = { kind: "number" } | { kind: "factors" } | { kind: "shift"; from: number; q: Rat[] };
/** Why p ≥ 0 (or p > 0) for every whole k ≥ from. null when none of the simple reasons works. */
function reason(p: P, from: number, strict: boolean): Why | null {
  const good = (x: Rat) => (strict ? x.n > 0n : x.n >= 0n);
  if (p.length === 1) return good(p[0]) ? { kind: "number" } : null;
  const { roots, rest } = rootsOf(Q, p);
  if (rest.length === 1 && p[p.length - 1].n > 0n && roots.every((x) => (strict ? toNumber(x) < from : toNumber(x) <= from))) return { kind: "factors" };
  // the first few are checked one at a time
  for (let start = from; start < from + 9; start++) {
    const q = moved(p, start);
    if (q.every((c) => c.n >= 0n) && (!strict || q[0].n > 0n)) return { kind: "shift", from: start, q };
    if (!good(evaluate(Q, p, rat(BigInt(start))))) return null;
  }
  return null;
}

/** Shows that an expression isn't negative for k ≥ from, or null when it can't be shown simply. */
export function notNegative(terms: Terms, from: number, strict = false): Step[] | null {
  const steps: Step[] = [];
  let sure = !strict;
  for (const t of terms) {
    const { a, N, D } = split(t.c);
    if (a < 0n || t.base.n < 0n) return null;
    const below = reason(D, from, true);
    if (!below) return null;
    const why = reason(N, from, true) ?? reason(N, from, false);
    if (!why) return null;
    if (reason(N, from, true)) sure = true;
    const one = terms.length > 1;
    const e: Expr = exprOf([t], true);
    const rel = reason(N, from, true) ? ">" : "\\ge ";
    if (why.kind === "shift") {
      const top = polyExpr(N, false);
      const s = polyExpr(why.q, false, "t");
      if (why.from > from) steps.push({ why: `עבור $k=${Array.from({ length: why.from - from }, (_, i) => from + i).join(",")}$ בודקים בהצבה`, latex: Array.from({ length: why.from - from }, (_, i) => `k=${from + i}:\\ ${tex(num(toNumber(evaluate(Q, N, rat(BigInt(from + i))))))}`).join(",\\quad ") });
      steps.push({ why: `${D.length > 1 ? "המכנה חיובי. למונה מציבים" : "מציבים"} $k=${why.from}+t$, כאשר $t\\ge 0$. אין מקדמים שליליים, ולכן הביטוי ${rel === ">" ? "חיובי" : "לא שלילי"}`, latex: `${tex(top)}=${tex(s)}${rel}0` });
    } else steps.push({ why: why.kind === "number" ? (one ? "האיבר הזה חיובי" : "הביטוי חיובי") : `כל הגורמים ${rel === ">" ? "חיוביים" : "לא שליליים"}, כי $k\\ge ${from}$`, latex: `${tex(e)}${rel}0` });
  }
  return sure ? steps : null;
}

