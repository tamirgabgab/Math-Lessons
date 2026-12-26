import type { Expr } from "../investigate/expr";
import { at, Notes, NoWay, tex, type Solved } from "../steps/common";
import { derivativeOf, tidyDerivative } from "../steps/derivative";
import { definedNear } from "../analysis/points";
import { conditions, edges } from "../steps/equation";
import { solveLimit } from "../steps/limit";
import { sortRoots, type Root } from "../steps/sets";
import { rootAt, valueAt } from "../study/base";
import { working } from "../tangent/common";
import { conditionTex, given, holesOf, quotient, ruleAt, ruleBeside, sideLimit, write, type Piecewise } from "./read";

/** Whether the pieces meet at a seam, and whether they meet smoothly. */
export type Kind = "continuous" | "removable" | "jump" | "essential" | "unknown";
export type Side = 1 | -1;
export type Amount = number | "none" | null;
export interface Answer extends Solved { question: string }

export const near = (a: Amount, b: Amount) => typeof a === "number" && typeof b === "number" && (a === b || Math.abs(a - b) < 1e-6 * (1 + Math.abs(a)));
const finite = (a: Amount): a is number => typeof a === "number" && Number.isFinite(a);
export const amountTex = (a: Amount) => (typeof a !== "number" ? "?" : a === Infinity ? "\\infty" : a === -Infinity ? "-\\infty" : tex(rootAt(a).expr));
/** x → 1⁻; without a side, x → 1. */
export const to = (m: Piecewise, c: Root, side: Side | 0) => `${m.v}\\to ${tex(c.expr)}${side ? `^{${side < 0 ? "-" : "+"}}` : ""}`;
export const place = (m: Piecewise, c: Root) => `$${m.v}=${tex(c.expr)}$`;
const SIDE = { "-1": "משמאל", "1": "מימין" } as const;
const sideName = (s: Side) => SIDE[String(s) as "1" | "-1"];
export const slopes = (m: Piecewise): Expr[] => m.rules.map((r) => tidyDerivative(derivativeOf(r.f, m.v), m.v));
export const prime = (m: Piecewise, n = 1) => (m.name === "y" ? `y${"'".repeat(n)}` : `${m.name}${"'".repeat(n)}(${m.v})`);
const f_ = (m: Piecewise, x: string) => (m.name === "y" ? `y\\left(${x}\\right)` : `${m.name}\\left(${x}\\right)`);

/** Writes the limit of an expression: by substitution when it can be, or with the steps of the limit. `lead` is what stands before the first "=". Side 0 is for a limit that is known to be the same from both sides. */
function limitSteps(m: Piecewise, lead: string, e: Expr, c: Root, side: Side | 0, why: string, notes: Notes): { n: Amount; ok: boolean } {
  const n = sideLimit(e, m.v, c.value, side || 1);
  const from = side ? sideName(side) : "";
  const own = at(e, m.v, c.value);
  if (finite(n) && near(own, n)) {
    const y = valueAt(e, m.v, c);
    notes.aside(why, `${lead}=${working(e, m.v, c, y)}`);
    return { n, ok: true };
  }
  try {
    const s = solveLimit({ f: e, v: m.v, to: c.expr, side: side || null });
    // "the limit doesn't exist" is a sentence there, and the other answers end with =
    const [first, ...rest] = s.steps;
    notes.aside(why, `${lead}=${first?.latex ?? ""}`);
    notes.steps.push(...rest);
    return { n, ok: s.verified && n !== null };
  } catch (error) {
    if (!(error instanceof NoWay)) throw error;
    if (n === null) notes.tell(`הגבול ${from} לא הוכרע.`);
    else if (n === "none") notes.tell(`ל-$${tex(e)}$ אין גבול ${from}: הערכים מתנדנדים ולא מתקרבים למספר אחד.`);
    else notes.aside(why, `${lead}=\\lim_{${to(m, c, side)}}${tex(e)}=${amountTex(n)}`);
    return { n, ok: false };
  }
}

export interface Seam { c: Root; left: Amount; right: Amount; value: Root | null; kind: Kind; ok: boolean; /** Only one side of the point is in the domain. */ edge: boolean }

/** f at a point, by the rule that holds there. */
export const ownValue = (m: Piecewise, c: Root): Root | null => {
  const i = ruleAt(m, c.value);
  if (i < 0) return null;
  const y = valueAt(m.rules[i].f, m.v, c);
  return Number.isFinite(y.value) ? y : null;
};

/** The limits, the value, and what follows. */
export function meet(m: Piecewise, c: Root, notes: Notes, kinds = true): Seam {
  const [i, j] = [ruleBeside(m, c.value, -1), ruleBeside(m, c.value, 1)];
  const own = ruleAt(m, c.value);
  const value = ownValue(m, c);
  let ok = true;
  let [left, right]: Amount[] = [null, null];
  // the same rule on both sides, such as sin x / x beside 0: one limit is enough
  const both = i === j && i >= 0 && near(sideLimit(m.rules[i].f, m.v, c.value, -1), sideLimit(m.rules[i].f, m.v, c.value, 1));
  if (both) {
    const one = limitSteps(m, `\\lim_{${to(m, c, 0)}}${m.head}`, m.rules[i].f, c, 0, `הגבול. משני הצדדים $${m.head}=${tex(m.rules[i].f)}$`, notes);
    ok &&= one.ok;
    left = right = one.n;
  } else for (const [r, side] of [[i, -1], [j, 1]] as [number, Side][]) {
    if (r < 0) continue;
    const one = limitSteps(m, `\\lim_{${to(m, c, side)}}${m.head}`, m.rules[r].f, c, side, `הגבול ${sideName(side)}. שם $${m.head}=${tex(m.rules[r].f)}$`, notes);
    ok &&= one.ok;
    if (side < 0) left = one.n;
    else right = one.n;
  }
  if (value) notes.aside(`הערך בנקודה, לפי הכלל של $${m.rules[own].condition}$`, `${f_(m, tex(c.expr))}=${working(m.rules[own].f, m.v, c, value)}`);
  else notes.tell(`הפונקציה לא מוגדרת ב-${place(m, c)}.`);
  const seen = [...(i >= 0 ? [left] : []), ...(j >= 0 ? [right] : [])];
  const edge = seen.length === 1;
  const same = seen.every((x) => near(x, seen[0]));
  const kind: Kind = seen.some((x) => x === null) ? "unknown" : !seen.every(finite) ? "essential" : !same ? "jump" : value && near(value.value, seen[0]) ? "continuous" : "removable";
  notes.tell(verdict(m, c, kind, value, seen[0], edge || both, kinds));
  return { c, left, right, value, kind, ok: ok && kind !== "unknown", edge };
}
function verdict(m: Piecewise, c: Root, kind: Kind, value: Root | null, limit: Amount, single: boolean, kinds: boolean): string {
  const [x, f] = [place(m, c), m.name === "y" ? "הפונקציה" : `$${m.name}$`];
  if (kind === "continuous") return `${single ? "הגבול שווה" : "הגבולות משני הצדדים שווים"} לערך בנקודה, ולכן ${f} **רציפה** ב-${x}.`;
  if (kind === "removable") return `${value ? "הגבול קיים, אבל הוא שונה מהערך בנקודה" : "הגבול קיים, אבל אין ערך בנקודה"}. לכן ${f} **לא רציפה** ב-${x}. ${kinds ? "זו אי־רציפות **סליקה**: אם" : "אם"} נגדיר $${f_(m, tex(c.expr))}=${amountTex(limit)}$, הפונקציה תהיה רציפה שם.`;
  if (kind === "jump") return `הגבולות משני הצדדים שונים זה מזה, ולכן אין גבול ב-${x} ו-${f} **לא רציפה** שם.${kinds ? " זו אי־רציפות מסוג **קפיצה** (מין ראשון)." : ""}`;
  if (kind === "essential") return `אחד הגבולות החד־צדדיים לא קיים כמספר, ולכן ${f} **לא רציפה** ב-${x}.${kinds ? " זו אי־רציפות **עיקרית** (מין שני)." : ""}`;
  return `הרציפות ב-${x} לא הוכרעה. בדוק ידנית.`;
}

/** The seams that need a check: an end of the domain that belongs to the rule beside it doesn't. */
export const open = (m: Piecewise): Root[] => m.seams.filter((c, k) => {
  const [i, j] = [m.on[k], m.on[k + 1]];
  return (i >= 0 && j >= 0) || ((i >= 0 || j >= 0) && m.at[k] >= 0 && m.at[k] !== Math.max(i, j) && Number.isFinite(c.value));
});

const joinPlaces = (m: Piecewise, list: readonly Root[]) => list.map((c) => place(m, c)).join(", ");

/** `kinds`: also what kind of discontinuity it is, as in calculus 1. */
export function continuity(m: Piecewise, kinds = true): Answer & { seams: Seam[]; holes: Root[] } {
  refuse(m);
  const notes = new Notes();
  const seams = open(m);
  notes.tell(`בתוך כל תחום יש כלל אחד, של פונקציות רגילות, ולכן $${m.head}$ רציפה שם בכל נקודה שהיא מוגדרת בה. נשאר לבדוק את ${seams.length === 1 ? "נקודת התפר" : "נקודות התפר"} ${joinPlaces(m, seams)}.`);
  const holes = sortRoots(m.rules.flatMap((_, i) => holesOf(m, i)));
  for (const h of holes) {
    const i = ruleAt(m, h.value);
    if (!Number.isFinite(at(m.rules[i].f, m.v, h.value))) notes.tell(`הכלל $${tex(m.rules[i].f)}$ לא מוגדר ב-${place(m, h)}, ולכן הפונקציה לא רציפה גם שם.`);
  }
  const bad = holes.filter((h) => !Number.isFinite(at(m.rules[ruleAt(m, h.value)].f, m.v, h.value)));
  const found = seams.map((c) => {
    if (seams.length > 1) notes.tell(`**הנקודה ${place(m, c)}**`);
    return meet(m, c, notes, kinds);
  });
  const broken = sortRoots([...bad, ...found.filter((s) => s.kind !== "continuous").map((s) => s.c)]);
  const answer = broken.length ? `הפונקציה רציפה בכל נקודה בתחום שלה, חוץ מ-${joinPlaces(m, broken)}` : "הפונקציה רציפה בכל תחום ההגדרה שלה";
  notes.tell(`**${answer.replace(/(\$[^$]*\$)/g, "**$1**").replace(/\*\*\*\*/g, "")}.**`.replace(/\*\*\.\*\*$/, "."));
  return { question: `${given(m)}\nבדוק אם הפונקציה רציפה בכל נקודה. אם לא, מצא את נקודות אי־הרציפות${kinds ? " ואת סוגן" : ""}.`, steps: notes.steps, answer, verified: found.every((s) => s.ok), seams: found, holes: bad };
}
export function refuse(m: Piecewise) {
  if (m.letters.length) throw new NoWay(`יש בפונקציה אותיות (${m.letters.join(", ")}). קודם מוצאים אותן ב"מציאת a ו-b", או מציבים במקומן מספר`);
}

export type How = "sides" | "definition";
export interface Slope { c: Root; left: Amount; right: Amount; smooth: boolean; ok: boolean }

/** The derivative at a point where the function is continuous. */
export function slopeAt(m: Piecewise, c: Root, how: How, notes: Notes, ds: readonly Expr[] = slopes(m)): Slope {
  const rules = ([[ruleBeside(m, c.value, -1), -1], [ruleBeside(m, c.value, 1), 1]] as [number, Side][]).filter(([r]) => r >= 0);
  const value = ownValue(m, c)!;
  const real = rules.map(([r, side]) => sideLimit(quotient(m.rules[r].f, value.expr, m.v, c), m.v, c.value, side));
  const byRule = rules.map(([r, side]) => sideLimit(ds[r], m.v, c.value, side));
  let ok = true;
  // the derivative may have no limit where the function is still differentiable: x² sin(1/x)
  const sides = how === "sides" && byRule.every((x) => typeof x === "number");
  if (how === "sides" && !sides) notes.tell("לנגזרת אין כאן גבול, ולכן ההשוואה בין הנגזרות לא עוזרת. הולכים לפי ההגדרה.");
  const T = tex(c.expr);
  const single = rules.length === 2 && rules[0][0] === rules[1][0] && near(real[0], real[1]);
  (single ? [[rules[0][0], 0] as [number, 0]] : rules).forEach(([r, side], i) => {
    const from = side ? ` ${sideName(side)}` : "";
    const sign = side ? `_{${side < 0 ? "-" : "+"}}` : "";
    if (sides) {
      ok = limitSteps(m, `\\lim_{${to(m, c, side)}}${prime(m)}`, ds[r], c, side, `הנגזרת${from}, לפי $${prime(m)}=${tex(ds[r])}$`, notes).ok && near(real[i], byRule[i]) && ok;
      return;
    }
    const lead = `${m.name}'${sign}\\left(${T}\\right)=\\lim_{${to(m, c, side)}}\\frac{${m.head}-${f_(m, T)}}{${m.v}-${/^-/.test(T) ? `\\left(${T}\\right)` : T}}`;
    ok = limitSteps(m, lead, quotient(m.rules[r].f, value.expr, m.v, c), c, side, `הנגזרת${from} לפי ההגדרה`, notes).ok && ok;
  });
  const [left, right] = rules.length === 2 ? real : [null, null];
  const smooth = rules.length === 2 && finite(left) && finite(right) && near(left, right);
  const f = m.name === "y" ? "הפונקציה" : `$${m.name}$`;
  if (real.some((x) => x === null)) { notes.tell(`הגזירות ב-${place(m, c)} לא הוכרעה. בדוק ידנית.`); ok = false; }
  else if (rules.length < 2) notes.tell(`${place(m, c)} היא קצה של התחום, ולכן אין שם נגזרת דו־צדדית.`);
  else if (smooth) notes.tell(`${f} רציפה ${single ? "והגבול קיים" : "והנגזרות משני הצדדים שוות"}, ולכן היא **גזירה** ב-${place(m, c)}, ו-$${m.name}'\\left(${T}\\right)=${amountTex(left)}$.`);
  else if (real.some((x) => x === "none")) notes.tell(`הגבול של מנת ההפרשים לא קיים, ולכן ${f} **לא גזירה** ב-${place(m, c)}.`);
  else if (real.some((x) => !finite(x))) notes.tell(`${near(left, right) ? "השיפוע שואף לאינסוף ויש שם משיק אנכי" : "אחת הנגזרות היא אינסופית"}, ולכן ${f} **לא גזירה** ב-${place(m, c)}.`);
  else notes.tell(`הנגזרות משני הצדדים שונות. יש שם **פינה**, ולכן ${f} **לא גזירה** ב-${place(m, c)}.`);
  return { c, left, right, smooth, ok };
}

/** Points inside the part of one rule where the function has a value and the derivative doesn't: |x| at 0. */
export const kinks = (m: Piecewise, ds: readonly Expr[]): Root[] =>
  sortRoots(ds.flatMap((d, i) => (edges(conditions(d), m.v) ?? []).filter((c) => ruleAt(m, c.value) === i && !m.seams.some((s) => near(s.value, c.value)) && Number.isFinite(at(m.rules[i].f, m.v, c.value)) && !Number.isFinite(at(d, m.v, c.value))
    // the end of a root is an end of the domain, and not a corner
    && definedNear(m.rules[i].f, m.v, c.value, -1) && definedNear(m.rules[i].f, m.v, c.value, 1))));

/** f' with a rule for each part, where a smooth seam belongs to one of them. */
export function derived(m: Piecewise, ds: readonly Expr[], smooth: readonly Slope[]): Piecewise {
  const rules = ds.map((f) => ({ f, condition: "" }));
  const owner = m.seams.map((c, k) => {
    const s = smooth.find((x) => x.smooth && near(x.c.value, c.value));
    if (!s) return -1;
    const own = [m.on[k], m.on[k + 1]].find((r) => near(at(ds[r], m.v, c.value), s.left));
    if (own !== undefined) return own;
    rules.push({ f: rootAt(s.left as number).expr, condition: "" });
    return rules.length - 1;
  });
  const out: Piecewise = { ...m, rules, at: owner };
  rules.forEach((r, i) => { r.condition = conditionTex(out, i); });
  return out;
}
export const writeDerived = (d: Piecewise) => write({ ...d, rules: d.rules.filter((r) => r.condition) }, undefined, prime(d));

export function differentiability(m: Piecewise, how: How, kinds = true): Answer & { points: Slope[]; prime: Piecewise } {
  refuse(m);
  const notes = new Notes();
  const ds = slopes(m);
  const bare: Piecewise = { ...m, rules: ds.map((f) => ({ f, condition: "" })), at: m.at.map(() => -1) };
  bare.rules.forEach((r, i) => { r.condition = conditionTex(bare, i); });
  notes.aside("גוזרים כל כלל בתוך התחום שלו, בלי נקודות התפר", writeDerived(bare));
  const points: Slope[] = [];
  let ok = true;
  const seams = open(m);
  const corners = kinks(m, ds);
  for (const c of [...seams, ...corners]) {
    if (seams.length + corners.length > 1) notes.tell(`**הנקודה ${place(m, c)}**`);
    if (seams.includes(c)) {
      notes.tell("גזירה חייבת להיות רציפה, ולכן בודקים קודם רציפות.");
      const s = meet(m, c, notes, kinds);
      ok &&= s.ok;
      if (s.kind !== "continuous") {
        notes.tell(`הפונקציה לא רציפה ב-${place(m, c)}, ולכן היא גם **לא גזירה** שם.`);
        points.push({ c, left: null, right: null, smooth: false, ok: s.ok });
        continue;
      }
    } else notes.tell(`הפונקציה מוגדרת ב-${place(m, c)} והנגזרת לא, ולכן בודקים גם שם לפי ההגדרה.`);
    const s = slopeAt(m, c, seams.includes(c) ? how : "definition", notes, ds);
    ok &&= s.ok;
    points.push(s);
  }
  const d = derived(m, ds, points);
  notes.aside("הנגזרת", writeDerived(d));
  const bad = points.filter((p) => !p.smooth).map((p) => p.c);
  const answer = bad.length ? `הפונקציה גזירה בכל נקודה בפנים התחום שלה, חוץ מ-${joinPlaces(m, sortRoots(bad))}` : "הפונקציה גזירה בכל נקודה בפנים התחום שלה";
  notes.tell(`${answer}.`);
  return { question: `${given(m)}\nבדוק אם הפונקציה גזירה בכל נקודה, ומצא את הנגזרת שלה.`, steps: notes.steps, answer, verified: ok, points, prime: d };
}
