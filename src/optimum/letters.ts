import { evaluate, num, parseExpr, substitute, type Env, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { bestIn } from "../letters/best";
import { namesIn, readConditions, samplesOf, typed } from "../letters/cases";
import { findLetters } from "../letters/finish";
import { pretty, solveGiven } from "../letters/given";
import { World, type Frac } from "../letters/world";
import { Notes, NoWay, tex, type Solved } from "../steps/common";
import type { SituationId } from "./situations";
import type { Goal } from "./solve";

/**
 * Extremum problems whose sizes are letters, up to four. P and Q stand for the sizes of the situation. The answer is
 * written with the letters, and from a given extremum (its value, or its place) the letters themselves are found.
 */
interface Built {
  story: string;
  x: string;
  /** The end of the interval of x, or null when there is none. It begins at 0, or at `from`. */
  to: string | null;
  from?: string;
  links: readonly (readonly [why: string, left: string, right: string])[];
  name: string;
  f: string;
  instead?: { name: string; f: string; why: string };
  sizes: readonly (readonly [symbol: string, value: string])[];
}
export interface LetterSituation { id: Exclude<SituationId, "segment">; title: string; goal: Goal; what: string; params: readonly (readonly [label: string, start: string])[]; build: (p: string, q: string) => Built }

export const LETTER_SITUATIONS: readonly LetterSituation[] = [
  { id: "parabola", title: "מלבן מתחת לפרבולה", goal: "max", what: "השטח", params: [["גובה הפרבולה", "3a"]], build: (p) => ({
    story: `נתונה הפרבולה $y=${p}-x^2$. בין הפרבולה לציר ה-$x$ חסום מלבן, כך ששני קדקודים שלו על הציר ושניים על הפרבולה.`, x: "שיעור ה-x של הקדקוד הימני", to: "sqrt(P)",
    links: [["הפרבולה סימטרית, ולכן הבסיס הוא $2x$. הקדקוד העליון על הפרבולה, ולכן הגובה הוא", "y", "P-x^2"]], name: "S", f: "2*x*(P-x^2)", sizes: [["2x", "2*x"], ["y", "P-x^2"]] }) },
  { id: "box", title: "קופסה פתוחה מקרטון", goal: "max", what: "הנפח", params: [["אורך הקרטון", "a"], ["רוחב הקרטון", "a"]], build: (p, q) => ({
    story: `מדף קרטון במידות $${p}\\times ${q}$ גוזרים ריבועים שווים בארבע הפינות, ומקפלים את הדפנות כלפי מעלה לקופסה פתוחה.`, x: "צלע הריבוע שגוזרים", to: "min(P,Q)/2",
    links: [["מכל צד יורדים שני ריבועים. אורך הבסיס הוא", "\\ell", "P-2*x"], ["רוחב הבסיס הוא, והגובה הוא $x$", "w", "Q-2*x"]], name: "V", f: "x*(P-2*x)*(Q-2*x)", sizes: [["\\ell", "P-2*x"], ["w", "Q-2*x"]] }) },
  { id: "fence", title: "גדר ליד קיר", goal: "max", what: "השטח", params: [["אורך הגדר", "4a"]], build: (p) => ({
    story: `ברשותנו גדר באורך $${p}$. רוצים לתחום חצר מלבנית ליד קיר ישר, כך שלאורך הקיר לא צריך גדר.`, x: "אורך הצלע שמאונכת לקיר", to: "P/2",
    links: [["הגדר מכסה שתי צלעות שמאונכות לקיר וצלע אחת שמקבילה לו, ולכן", "y", "P-2*x"]], name: "S", f: "x*(P-2*x)", sizes: [["y", "P-2*x"]] }) },
  { id: "circle", title: "מלבן חסום במעגל", goal: "max", what: "השטח", params: [["רדיוס המעגל", "R"]], build: (p) => ({
    story: `במעגל שרדיוסו $${p}$ חסום מלבן.`, x: "אחת מצלעות המלבן", to: "2*P",
    links: [["האלכסון של מלבן חסום הוא קוטר, ולכן לפי פיתגורס הריבוע של הצלע השנייה הוא", "y^{2}", "4*P^2-x^2"]], name: "S", f: "x*sqrt(4*P^2-x^2)",
    instead: { name: "S^{2}", f: "4*P^2*x^2-x^4", why: "השטח חיובי, ולכן הוא הגדול ביותר כאשר הריבוע שלו הגדול ביותר. כך גוזרים בלי שורש" }, sizes: [["y", "sqrt(4*P^2-x^2)"]] }) },
  { id: "triangle", title: "מלבן במשולש ישר זווית", goal: "max", what: "השטח", params: [["ניצב אופקי", "a"], ["ניצב אנכי", "b"]], build: (p, q) => ({
    story: `במשולש ישר זווית שניצביו $${p}$ ו-$${q}$ חסום מלבן: קדקוד אחד בזווית הישרה, שתי צלעות על הניצבים, והקדקוד שמולן על היתר.`, x: "הצלע שעל הניצב האופקי", to: "P",
    links: [["המשולש הקטן שמעל היתר דומה למשולש הגדול, ולכן", "y", "Q*(P-x)/P"]], name: "S", f: "Q*x*(P-x)/P", sizes: [["y", "Q*(P-x)/P"]] }) },
  { id: "cone", title: "גליל בתוך חרוט", goal: "max", what: "הנפח", params: [["רדיוס החרוט", "R"], ["גובה החרוט", "h"]], build: (p, q) => ({
    story: `בחרוט שרדיוס בסיסו $${p}$ וגובהו $${q}$ חסום גליל, כך שבסיסו על בסיס החרוט.`, x: "רדיוס הגליל", to: "P",
    links: [["דמיון משולשים בחתך דרך הציר נותן את גובה הגליל", "y", "Q*(P-x)/P"]], name: "V", f: "pi*Q*x^2*(P-x)/P", sizes: [["y", "Q*(P-x)/P"]] }) },
  { id: "sphere", title: "גליל בתוך כדור", goal: "max", what: "הנפח", params: [["רדיוס הכדור", "R"]], build: (p) => ({
    story: `בכדור שרדיוסו $${p}$ חסום גליל.`, x: "חצי מגובה הגליל (המרחק ממרכז הכדור לבסיס)", to: "P",
    links: [["משולש ישר זווית בין מרכז הכדור, מרכז הבסיס ונקודה על שפת הבסיס נותן את ריבוע רדיוס הגליל. גובה הגליל הוא $2x$", "r^{2}", "P^2-x^2"]], name: "V", f: "2*pi*x*(P^2-x^2)", sizes: [["r^{2}", "P^2-x^2"], ["2x", "2*x"]] }) },
  { id: "can", title: "פחית עם מעט חומר", goal: "min", what: "שטח הפנים", params: [["הנפח חלקי π", "2a^3"]], build: (p) => ({
    story: `רוצים לייצר פחית גלילית סגורה שנפחה $\\pi\\cdot ${/[+-]/.test(p) ? `\\left(${p}\\right)` : p}$, כך ששטח הפנים שלה יהיה קטן ככל האפשר.`, x: "רדיוס הבסיס", to: null,
    links: [["הנפח נתון, ולכן הגובה הוא", "y", "P/x^2"], ["המעטפת", "2\\pi xy", "2*pi*P/x"]], name: "S", f: "2*pi*x^2+2*pi*P/x", sizes: [["y", "P/x^2"]] }) },
  { id: "distance", title: "מרחק מנקודה לגרף", goal: "min", what: "המרחק", params: [["הנקודה על ציר x", "a"]], build: (p) => ({
    story: `נתונה הפונקציה $y=\\sqrt{x}$ והנקודה $A(${p},0)$. מחפשים על הגרף את הנקודה הקרובה ביותר ל-$A$.`, x: "שיעור ה-x של הנקודה על הגרף", to: null,
    links: [["הנקודה על הגרף היא $\\left(x,\\sqrt{x}\\right)$, ולכן ריבוע המרחק הוא", "d^{2}", "(x-P)^2+x"]], name: "d", f: "sqrt((x-P)^2+x)",
    instead: { name: "d^{2}", f: "(x-P)^2+x", why: "המרחק הקטן ביותר מתקבל כאשר הריבוע שלו הקטן ביותר. כך גוזרים בלי שורש" }, sizes: [["y", "sqrt(x)"]] }) },
  { id: "axes", title: "ישר דרך נקודה והצירים", goal: "min", what: "השטח", params: [["שיעור x של הנקודה", "a"], ["שיעור y של הנקודה", "b"]], build: (p, q) => ({
    story: `דרך הנקודה $P(${p},${q})$ עובר ישר שחותך את החלק החיובי של שני הצירים, ויוצר איתם משולש.`, x: "החיתוך עם ציר ה-x", from: "P", to: null,
    links: [["דמיון משולשים נותן את החיתוך עם ציר ה-$y$", "y", "Q*x/(x-P)"]], name: "S", f: "Q*x^2/(2*(x-P))", sizes: [["y", "Q*x/(x-P)"]] }) },
];

export interface OwnAsk { f: string; from: string; to: string; goal: Goal }
export interface LetterFacts { known: string; /** The value of the extremum, when it's given. */ best: string; /** x there, when it's given. */ at: string }
export interface LetterOptimum extends Solved { question: string }

export function letterSituation(id: string, texts: readonly string[], facts: LetterFacts): LetterOptimum {
  const s = LETTER_SITUATIONS.find((x) => x.id === id);
  if (!s) throw new NoWay("המצב הזה לא נפתר באותיות");
  const params = s.params.map(([label], i) => typed(texts[i] ?? "", label));
  const [P, Q] = [params[0], params[1] ?? num(0)];
  const b = s.build(tex(P), tex(Q));
  const put = (raw: string) => substitute(substitute(parseExpr(raw), "Q", Q), "P", P);
  const min = b.to === "min(P,Q)/2";
  return solve({
    v: "x", story: b.story, what: s.what, goal: s.goal, name: b.name, f: put(b.f), instead: b.instead && { ...b.instead, f: put(b.instead.f) },
    steps: [["say", `**משתנה.** נסמן ב-$x$ את ${b.x}.`]], links: b.links.map(([why, left, right]) => [why, left, put(right)] as const), sizes: b.sizes.map(([symbol, e]) => [symbol, put(e)] as const),
    from: b.from ? put(b.from) : num(0), to: min ? null : b.to === null ? null : put(b.to), more: min ? [P, Q].map((e) => ({ t: "bin", op: "/", a: e, b: num(2) }) as Expr) : [], open: true, positive: params, facts,
  });
}

export function letterFunction(ask: OwnAsk, facts: LetterFacts): LetterOptimum {
  const F = readFunction(ask.f);
  if (F.trig) throw new NoWay("כאן אי אפשר להשתמש בפונקציה טריגונומטרית עם פרמטר");
  const end = (raw: string, what: string) => (!raw.trim() || /∞|infty/.test(raw) ? null : typed(raw, what));
  const [from, to] = [end(ask.from, "תחילת התחום"), end(ask.to, "סוף התחום")];
  const head = F.name === "y" ? "y" : `${F.name}(${F.v})`;
  const range = from || to ? ` בתחום $${from ? `${tex(from)}<` : ""}${F.v}${to ? `<${tex(to)}` : ""}$` : "";
  return solve({ v: F.v, story: `נתונה הפונקציה $\\displaystyle ${head}=${tex(F.expr)}$${range}.`, what: "הערך", goal: ask.goal, name: F.name, f: F.expr, steps: [], links: [], sizes: [], from, to, more: [], open: true, positive: [], facts });
}

interface Problem {
  v: string; story: string; what: string; goal: Goal; name: string; f: Expr; instead?: { name: string; f: Expr; why: string };
  steps: (readonly ["say", string])[]; links: (readonly [string, string, Expr])[]; sizes: (readonly [string, Expr])[];
  from: Expr | null; to: Expr | null; more: Expr[]; open: boolean;
  /** Sizes of a shape: they are positive. */
  positive: Expr[]; facts: LetterFacts;
}
function solve(p: Problem): LetterOptimum {
  const given = p.facts.best.trim() ? typed(p.facts.best, "הערך הנתון") : null;
  const place = p.facts.at.trim() ? typed(p.facts.at, `${p.v} הנתון`) : null;
  const names = new Set<string>();
  for (const e of [p.f, p.from, p.to, given, place, ...p.more, ...p.positive]) if (e) namesIn(e).forEach((n) => n !== p.v && names.add(n));
  const letters = [...names].sort();
  if (!letters.length) throw new NoWay("אין כאן אותיות. כותבים אות במקום אחד המספרים, למשל a או 2b");
  const conds = readConditions(p.facts.known);
  const stranger = conds.flatMap((c) => c.letters).find((l) => !letters.includes(l));
  if (stranger) throw new NoWay(`בתנאי מופיעה האות ${stranger}, שלא נמצאת בשאלה`);
  const holds = (env: Env) => conds.every((c) => c.holds(env)) && p.positive.every((e) => evaluate(e, env) > 0);
  const W = new World(p.v, letters);
  const samples = (W.samples = samplesOf(letters, holds));
  if (!samples.length) throw new NoWay("אין ערכים של הפרמטרים שמקיימים את התנאים");
  const inside = (env: Env) => {
    const x = env[p.v];
    const value = (e: Expr | null, or: number) => (e ? evaluate(e, env) : or);
    return holds(env) && x > value(p.from, -Infinity) + 1e-9 && x < Math.min(value(p.to, Infinity), ...p.more.map((e) => evaluate(e, env))) - 1e-9;
  };
  const notes = new Notes();
  for (const [, text] of p.steps) notes.tell(text);
  for (const [why, left, right] of p.links) notes.aside(why, `${left}=${tex(W.write(W.read(right)))}`);
  const word = p.goal === "max" ? "הגדול" : "הקטן";
  const F = W.read(p.f);
  notes.aside(p.links.length ? "**הפונקציה** שמחפשים את הקיצון שלה" : "הפונקציה", `${p.name}=${tex(p.f)}`);
  if (p.instead) notes.aside(p.instead.why, `${p.instead.name}=${tex(W.write(W.read(p.instead.f)))}`);
  const found = bestIn(W, p.instead ? W.read(p.instead.f) : F, 0, samples, p.goal, notes, { name: p.instead?.name ?? p.name, holds: inside });
  let verified = true;
  const best = found.map((b) => {
    W.samples = b.inside;
    const value = p.instead ? W.clean(W.sqrt(b.best)) : b.best;
    if (p.instead) notes.aside("חוזרים לגודל שחיפשנו. הוא חיובי", `${p.name}=\\sqrt{${W.tex(b.best)}}=${W.tex(value)}`);
    if (p.sizes.length) notes.aside("שאר הגדלים", p.sizes.map(([symbol, e]) => `${symbol}=${W.tex(W.clean(W.put(W.read(e), 0, b.value)))}`).join(",\\qquad "));
    // the function itself, at the point and on both sides of it
    for (const env of b.inside.slice(0, 12)) {
      const x = W.at(b.value, env);
      const [y, l, r] = [x, x - 1e-3 * (1 + Math.abs(x)), x + 1e-3 * (1 + Math.abs(x))].map((t) => evaluate(p.f, { ...env, [p.v]: t }));
      verified &&= Math.abs(y - W.at(value, env)) < 1e-7 * (1 + Math.abs(y)) && [l, r].every((q) => !Number.isFinite(q) || (p.goal === "max" ? q <= y + 1e-12 : q >= y - 1e-12));
    }
    return { x: b.value, value, inside: b.inside };
  });
  const asWritten = best.map((b) => `${p.v}=${W.tex(b.x)},\\quad ${p.name}=${pretty(W, b.value)}`);
  notes.tell(`${p.what} ${word} ביותר: $${asWritten.join("$ או $")}$.`);

  const facts = [given && `${p.what} ${word} ביותר הוא $${tex(given)}$`, place && `הוא מתקבל כאשר $${p.v}=${tex(place)}$`].filter(Boolean).join(", ו");
  const known = conds.length ? ` ידוע ש-$${conds.map((c) => c.latex).join(",\\ ")}$.` : "";
  if (!given && !place) return { question: `${p.story}${known}\nמצא מתי ${p.what} ${word} ביותר, ומהו (הבע באמצעות $${letters.join(",\\ ")}$).`, steps: notes.steps, answer: asWritten.join("\\ \\lor\\ "), verified };

  // ---------- the letters from the given extremum ----------
  notes.tell("**מוצאים את האותיות לפי הנתון**");
  const answers: string[] = [];
  let why: NoWay | null = null;
  for (const b of best) {
    W.samples = b.inside;
    const equations: { value: Frac; name: string; left: Frac; right: Frac }[] = [
      ...(given ? [{ left: b.value, right: W.read(given), name: "משוואה (1)" }] : []),
      ...(place ? [{ left: b.x, right: W.read(place), name: given ? "משוואה (2)" : "משוואה (1)" }] : []),
    ].map((e) => ({ ...e, value: W.sub(e.left, e.right) }));
    const refuse = (env: Env) => (!holds(env) ? "הוא לא מתאים לתנאים של השאלה" : !inside({ ...env, [p.v]: W.at(b.x, env) }) ? "הנקודה לא בתחום" : null);
    const check = (env: Env) => equations.every((e) => Math.abs(W.at(e.left, env) - W.at(e.right, env)) < 1e-6 * (1 + Math.abs(W.at(e.left, env))));
    try {
      const target = letters.filter((l) => !(given && namesIn(given).includes(l)) && !(place && namesIn(place).includes(l)));
      if (equations.length === 1 && target.length === 1) {
        const e = equations[0];
        for (const v of solveGiven(W, e.left, e.right, target[0], notes, "הערך נתון")) {
          const env = b.inside.map((x) => ({ ...x, [target[0]]: v.at(x) })).find((x) => Number.isFinite(x[target[0]]) && !refuse(x));
          if (!env) { notes.aside("לא מתאים לתנאים של השאלה, ולכן נפסל", `${target[0]}=${v.tex}\\ \\times`); continue; }
          verified &&= check(env);
          answers.push(`${target[0]}=${v.tex}`);
        }
      } else {
        for (const e of equations) notes.aside(`הנתון נותן את ${e.name}`, `${W.tex(e.left)}=${W.tex(e.right)}`);
        for (const g of findLetters(W, equations, target.length ? target : letters, notes, refuse)) { verified &&= check(g.env); answers.push(g.latex); }
      }
    } catch (e) { if (!(e instanceof NoWay)) throw e; why = e; }
  }
  if (!answers.length) throw why ?? new NoWay("אין ערך של האותיות שמתאים לנתון");
  const answer = [...new Set(answers)].join("\\ \\lor\\ ");
  notes.aside("התשובה", answer);
  return { question: `${p.story}${known}\n${facts}. מצא את $${letters.join(",\\ ")}$.`, steps: notes.steps, answer, verified };
}
