import { constant, degree, factorise, fromPoly, hasVariable, polyAdd, polyAt, polyDivide, polyMul, solveLinear, toRational, trim, type Poly } from "../analysis/poly";
import { evaluate, num, substitute, type Expr } from "../investigate/expr";
import { readIn } from "../stats/read";
import { close, Notes, NoWay, polyGcd, whole } from "../steps/common";
import { assemble } from "../steps/derivative";
import type { Item } from "../analysis/factors";
import type { Answer } from "./transform";
import { back, joined, over, plus, quotient, S, shift, termExpr, tex, timeExpr, transformAt, transformParts, type Term } from "./terms";

/** f(t) from F(s): partial fractions, completing the square and the table. */

const power = (p: Poly, n: number) => Array.from({ length: n }).reduce<Poly>((s) => polyMul(s, p), [1]);
/** p(s) written by the powers of s − a. */
const around = (p: Poly, a: number): Poly => p.reduceRight<Poly>((s, c) => polyAdd(polyMul(s, [a, 1]), [c]), [0]);
/** p(u) with u = s − a, as a polynomial in s. */
const opened = (p: Poly, a: number) => around(p, -a);

/** One place in the decomposition: a factor of the denominator to some power. */
interface Slot { poly: Poly; a: number; b: number; n: number }
const LETTERS = ["A", "B", "C", "D", "E", "G", "H", "K", "M", "P"];

/** A sum of terms as one fraction N/D. */
export function fractionOf(terms: readonly Term[]): { N: Poly; D: Poly } {
  const dens: { a: number; b: number; n: number }[] = [];
  const alike = (p: { a: number; b: number }, q: { a: number; b: number }) => close(p.a, q.a) && close(p.b, q.b);
  for (const t of terms) {
    const old = dens.find((d) => alike(d, t));
    if (old) old.n = Math.max(old.n, t.k + 1);
    else dens.push({ a: t.a, b: t.b, n: t.k + 1 });
  }
  const own = (a: number, b: number): Poly => (b ? [a * a + b * b, -2 * a, 1] : [-a, 1]);
  let N: Poly = [0];
  for (const t of terms) {
    const { top, power: n } = transformParts(t);
    const p = dens.reduce((s, d) => polyMul(s, power(own(d.a, d.b), alike(d, t) ? d.n - n : d.n)), opened(top.map((c) => c * t.c), t.a));
    N = polyAdd(N, p);
  }
  return { N, D: dens.reduce((s, d) => polyMul(s, power(own(d.a, d.b), d.n)), [1] as Poly) };
}

/** The lowest terms of N/D, with a denominator that starts with 1. */
export function lowest(N: Poly, D: Poly): { N: Poly; D: Poly } {
  const g = polyGcd(D, N);
  const [n, d] = degree(g) > 0 ? [polyDivide(N, g).quotient, polyDivide(D, g).quotient] : [trim(N), trim(D)];
  const lead = d[d.length - 1];
  return { N: trim(n.map((c) => c / lead)), D: trim(d.map((c) => c / lead)) };
}
const items = (slots: readonly Slot[]): Item[] => slots.map((q) => ({ base: fromPoly(q.poly, "s"), power: -q.n }));
/** c·N over a product of factors, with whole numbers. */
export function fraction(N: Poly, down: readonly Item[]): Expr {
  if (degree(N) < 0) return num(0);
  const w = whole(N);
  const c = N[N.length - 1] / w[w.length - 1];
  return degree(w) < 1 ? quotient(c * w[0], down) : quotient(c, [w.filter((x) => x).length === 1 ? { base: S, power: degree(w) } : { base: fromPoly(w, "s"), power: 1 }, ...down]);
}
/** The factors of a denominator with leading coefficient 1. */
export function factorsOf(D: Poly): Slot[] {
  // the different factors first, and then how many times each one divides
  const slope = trim(D.slice(1).map((c, i) => c * (i + 1)));
  const twice = degree(D) > 1 ? polyGcd(D, slope) : [1];
  const f = factorise(degree(twice) > 0 ? polyDivide(D, twice).quotient : D);
  if (!f) throw new NoWay("אי אפשר לפרק את המכנה לגורמים פשוטים, ולכן אין כאן התמרה הפוכה בכלים של הקורס");
  const times = (poly: Poly) => {
    let [n, rest] = [0, D];
    for (let q = polyDivide(rest, poly); degree(rest) >= degree(poly) && Math.max(...q.rest.map(Math.abs)) < 1e-7; q = polyDivide(rest, poly)) [n, rest] = [n + 1, q.quotient];
    return Math.max(1, n);
  };
  return f.factors.map(({ poly }) => ({ poly, power: times(poly) })).map(({ poly, power: n }) => (poly.length === 2 ? { poly, a: -poly[0] || 0, b: 0, n } : { poly, a: -poly[1] / 2 || 0, b: Math.sqrt(poly[0] - poly[1] ** 2 / 4), n }));
}
export const factored = (N: Poly, D: Poly) => fraction(N, items(factorsOf(D)));

/** The terms whose transform is (p·u + q)/(u² + b²)ⁿ, u = s − a, and q/uⁿ when b = 0. */
function table(q: number, p: number, { a, b, n }: Slot): Term[] {
  if (!b) {
    let f = 1;
    for (let i = 2; i < n; i++) f *= i;
    return [{ c: q / f, k: n - 1, a, b: 0, w: "" }];
  }
  if (n === 1) return joined([{ c: p, k: 0, a, b, w: "cos" }, { c: q / b, k: 0, a, b, w: "sin" }]);
  return joined([{ c: p / (2 * b), k: 1, a, b, w: "sin" }, { c: q / (2 * b ** 3), k: 0, a, b, w: "sin" }, { c: -q / (2 * b * b), k: 1, a, b, w: "cos" }]);
}
/** The part of one slot: (p·s + q)/polyⁿ. */
const partExpr = (q: number, p: number, slot: Slot) => fraction(trim([q, p]), items([slot]));

/** All the steps from N/D to the terms of f(t). `name` and `out` are how the two functions are called. */
export function invertInto(N0: Poly, D0: Poly, notes: Notes, name = "F(s)", out = "f(t)", shown = ""): Term[] {
  const { N, D } = lowest(N0, D0);
  if (degree(N) < 0) {
    notes.say("ההתמרה היא אפס", `${out}=0`);
    return [];
  }
  if (degree(N) >= degree(D)) throw new NoWay("מעלת המונה צריכה להיות קטנה ממעלת המכנה. אחרת אין פונקציה רגילה שזו ההתמרה שלה");
  const factors = factorsOf(D);
  if (factors.some((f) => f.b && f.n > 2)) throw new NoWay("במכנה יש גורם ריבועי בחזקה שלישית ומעלה. הכלי מטפל עד חזקה שנייה");
  const F = fraction(N, items(factors));
  if (tex(F) !== shown && (shown || factors.length > 1 || factors[0].n > 1)) notes.say(shown && degree(D0) > degree(D) ? "מצמצמים" : "מפרקים את המכנה לגורמים", `${name}=${tex(F)}`);
  const slots = factors.flatMap((f) => Array.from({ length: f.n }, (_, i) => ({ ...f, n: i + 1 })));
  const single = factors.length === 1 && (factors[0].n === 1 || degree(N) < 1);
  let parts: { q: number; p: number; slot: Slot }[];
  if (single) parts = [{ q: N[0], p: N[1] ?? 0, slot: { ...factors[0] } }];
  else {
    // the unknown numbers: q for every slot, and p·s for a quadratic one
    const unknowns = slots.flatMap((slot) => (slot.b ? [{ slot, up: 1 }, { slot, up: 0 }] : [{ slot, up: 0 }]));
    if (unknowns.length > LETTERS.length) throw new NoWay("יש כאן יותר מדי שברים חלקיים");
    const rest = (slot: Slot) => factors.reduce<Poly>((s, f) => polyMul(s, power(f.poly, f.poly === slot.poly ? f.n - slot.n : f.n)), [1]);
    const columns = unknowns.map(({ slot, up }) => polyMul(rest(slot), up ? [0, 1] : [1]));
    const m = Array.from({ length: unknowns.length }, (_, i) => columns.map((c) => c[i] ?? 0));
    const found = solveLinear(m, m.map((_, i) => N[i] ?? 0));
    if (!found) throw new NoWay("לא הצלחתי למצוא את השברים החלקיים");
    const letter = (slot: Slot, up: number) => LETTERS[unknowns.findIndex((u) => u.slot === slot && u.up === up)];
    const top = (slot: Slot) => (slot.b ? `${letter(slot, 1)}s+${letter(slot, 0)}` : letter(slot, 0));
    const below = (slot: Slot) => tex(assemble(1, items([slot]).map((i) => ({ ...i, power: -i.power }))));
    notes.say("שברים חלקיים", `${tex(F)}=${slots.map((q) => `\\frac{${top(q)}}{${below(q)}}`).join("+")}`);
    // with a common denominator
    const product = (slot: Slot) => {
      const r = rest(slot);
      if (degree(r) < 1) return "";
      const others = factors.map((f) => ({ base: fromPoly(f.poly, "s"), power: f.poly === slot.poly ? f.n - slot.n : f.n })).filter((i) => i.power);
      const s = tex(assemble(1, others));
      return others.length === 1 && others[0].power === 1 && others[0].base.t !== "var" ? `\\left(${s}\\right)` : s;
    };
    notes.say("מכנה משותף, ומשווים את המונים", `${tex(fromPoly(N, "s"))}=${slots.map((q) => `${slot2(top(q), !!q.b && product(q) !== "")}${product(q)}`).join("+")}`);
    // a root of the denominator leaves only one letter
    const known = new Set<number>();
    for (const f of factors.filter((x) => !x.b)) {
      const slot = slots.find((q) => q.poly === f.poly && q.n === f.n)!;
      const i = unknowns.findIndex((u) => u.slot === slot);
      const k = polyAt(rest(slot), f.a);
      known.add(i);
      const left = `${tex(constant(polyAt(N, f.a)))}=${k === 1 ? "" : k === -1 ? "-" : `${tex(constant(k))} `}${LETTERS[i]}`;
      notes.aside(`מציבים $s=${tex(constant(f.a))}$, וכל המחוברים האחרים מתאפסים`, `${left}${Math.abs(k - 1) < 1e-12 ? "" : `\\ \\Rightarrow\\ ${LETTERS[i]}=${tex(constant(found[i]))}`}`);
    }
    const others = found.map((v, i) => [LETTERS[i], v] as const).filter((_, i) => !known.has(i));
    if (others.length) notes.aside(known.size ? "השאר מהשוואת המקדמים של חזקות $s$" : "משווים את המקדמים של כל חזקה של $s$", others.map(([l, v]) => `${l}=${tex(constant(Math.abs(v) < 1e-11 ? 0 : v))}`).join(",\\quad "));
    const value = (slot: Slot, up: number) => {
      const i = unknowns.findIndex((u) => u.slot === slot && u.up === up);
      return i < 0 || Math.abs(found[i]) < 1e-11 ? 0 : found[i];
    };
    parts = slots.map((slot) => ({ slot, q: value(slot, 0), p: value(slot, 1) })).filter((x) => x.p || x.q);
    notes.say("מציבים את המספרים", `${name}=${plus(parts.map((x) => tex(partExpr(x.q, x.p, x.slot))))}`);
  }
  // every part from the table
  const terms = parts.flatMap(({ q, p, slot }) => {
    const at = q + p * slot.a; // p·s + q = p·(s − a) + at
    const list = table(at, p, slot);
    const whole = tex(partExpr(q, p, slot));
    let from = whole;
    if (slot.b && (slot.a || (p && at) || slot.n > 1)) {
      const split = [p ? over(p, [0, 1], slot.a, slot.b, slot.n) : null, at ? over(at, [1], slot.a, slot.b, slot.n) : null].filter((e) => e !== null).map(tex);
      const text = plus(split);
      if (text !== whole) notes.aside(slot.a ? `משלימים לריבוע: $${tex(fromPoly(slot.poly, "s"))}=${tex(square(slot))}$, ומפצלים את המונה` : "מפצלים את המונה", `${whole}=${text}`);
      from = text;
    }
    const why = slot.b && slot.n === 2 ? "מהטבלה: מכנה ריבועי בחזקה שנייה" : slot.a && (slot.b || slot.n > 1) ? `מהטבלה, עם ההזזה: $${tex(shift(slot.a))}$ במקום $s$ נותן את $${tex(termExpr({ c: 1, k: 0, a: slot.a, b: 0, w: "" }))}$` : "מהטבלה";
    notes.aside(why, `${back(from)}=${tex(timeExpr(list))}`);
    return list;
  });
  const all = joined(terms);
  notes.say(parts.length > 1 ? "מחברים את כל החלקים" : "התוצאה", `${out}=${tex(timeExpr(all))}`);
  return all;
}
const slot2 = (s: string, brackets: boolean) => (brackets ? `\\left(${s}\\right)` : s);
const square = (slot: Slot) => substitute(fromPoly([slot.b ** 2, 0, 1], "u"), "u", shift(slot.a));

/** Does N/D have the terms as its inverse? */
export const inverts = (N: Poly, D: Poly, terms: readonly Term[]) => {
  const from = Math.max(0, ...terms.map((t) => t.a));
  return [0.8, 1.9, 4.3].every((d) => Math.abs(polyAt(N, from + d) / polyAt(D, from + d) - transformAt(terms, from + d)) < 1e-7);
};
export function inverse(latex: string): Answer & { f: Expr } {
  const { e } = readIn(latex.replace(/^\s*[A-Z]\s*(?:\\left)?\(\s*s\s*(?:\\right)?\)\s*=/, ""), ["s"], "none");
  if (!hasVariable(e)) throw new NoWay("קבוע הוא לא התמרה של פונקציה רגילה. צריך כאן פונקציה של s");
  const r = toRational(e, "s");
  if (!r) throw new NoWay("הכלי מוצא התמרה הפוכה של שבר של פולינומים ב-s");
  const notes = new Notes();
  const terms = invertInto(r[0], r[1], notes, "F(s)", "f(t)", tex(e));
  const f = timeExpr(terms);
  const verified = inverts(r[0], r[1], terms) && [0.3, 1.1].every((t) => Number.isFinite(evaluate(f, { t })));
  return { question: `מצאו את ההתמרה ההפוכה של $F(s)=${tex(e)}$.`, steps: notes.steps, verified, f };
}
