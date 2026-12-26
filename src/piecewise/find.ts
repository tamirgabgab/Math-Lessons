import { collect } from "../analysis/factors";
import { hasVariable, total } from "../analysis/poly";
import { expand, simplify } from "../analysis/simplify";
import { bin, derive, evaluate, num, parseExpr, substitute, type Env, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { at, isLong, Notes, NoWay, tex } from "../steps/common";
import { solveEquation } from "../steps/equation";
import type { Root } from "../steps/sets";
import { number } from "../study/base";
import { given, ownValueAt, quotient, ruleAt, ruleBeside, sideLimit, write, type Piecewise } from "./read";
import { place, prime, to, type Answer } from "./smooth";

/** Finds the letters for which the pieces meet, or meet smoothly. */
export type Goal = "continuous" | "smooth";
export interface Found extends Answer {
  /** The functions with the numbers in place of the letters. */
  functions: string[];
}
interface Equation { L: Expr; R: Expr }
type Values = Map<string, Expr>;

const lettersIn = (e: Expr): string[] => [...new Set(e.t === "var" ? [e.name] : e.t === "neg" ? lettersIn(e.a) : e.t === "bin" ? [...lettersIn(e.a), ...lettersIn(e.b)] : e.t === "call" ? e.args.flatMap(lettersIn) : [])];
/** 3a + b − 2, without brackets; a long decimal such as cos 1 stays as it was. */
export function tidy(e: Expr): Expr {
  const good: Expr[] = [];
  for (const way of [() => collect(total(expand(e)), true), () => simplify(e, {})]) {
    try {
      const out = way();
      const env = Object.fromEntries(lettersIn(e).map((l, i) => [l, 1.37 + 0.61 * i]));
      const [a, b] = [evaluate(e, env), evaluate(out, env)];
      if (!isLong(tex(out)) && !/NaN/.test(tex(out)) && Math.abs(a - b) < 1e-9 * (1 + Math.abs(a))) good.push(out);
    } catch { /* the next way */ }
  }
  return good.sort((a, b) => tex(a).length - tex(b).length)[0] ?? e;
}
const samples = (e: Expr): Env[] => [0.83, 1.71, 2.93].map((s) => Object.fromEntries(lettersIn(e).map((l, i) => [l, s + 0.37 * i])));
const same = (L: Expr, R: Expr) => samples(bin("-", L, R)).every((env) => Math.abs(evaluate(L, env) - evaluate(R, env)) < 1e-9 * (1 + Math.abs(evaluate(L, env))));
const zeroAt = (e: Expr) => samples(e).every((env) => Math.abs(evaluate(e, env)) < 1e-10);

/** The limit at c as an expression in the letters: by substitution, or by L'Hôpital when that gives 0/0. */
function limitIn(m: Piecewise, head: string, e: Expr, c: Root, side: 1 | -1, notes: Notes): Expr {
  const why = `${side < 0 ? "משמאל" : "מימין"}. שם $${head}=${tex(e)}$`;
  const lim = `\\lim_{${to(m, c, side)}}`;
  const put = substitute(e, m.v, c.expr);
  if (samples(put).every((env) => Number.isFinite(evaluate(put, env)))) {
    const out = tidy(put);
    notes.aside(why, `${lim}${head}=${tex(put) === tex(out) || tex(put).length > 60 ? "" : `${tex(put)}=`}${tex(out)}`);
    return out;
  }
  let now = e;
  const shown: string[] = [];
  for (let i = 0; i < 4 && now.t === "bin" && now.op === "/"; i++) {
    const [p, q] = [now.a, now.b].map((x) => substitute(x, m.v, c.expr));
    if (!zeroAt(p) || !zeroAt(q)) break;
    now = simplify(bin("/", simplify(derive(now.a, m.v), {}), simplify(derive(now.b, m.v), {})), {});
    shown.push(tex(now));
    const next = substitute(now, m.v, c.expr);
    if (!samples(next).every((env) => Number.isFinite(evaluate(next, env)))) continue;
    const out = tidy(next);
    notes.aside(`${why}. בהצבה מתקבל $\\left[\\frac{0}{0}\\right]$, ולכן לפי לופיטל גוזרים את המונה ואת המכנה`, `${lim}${tex(e)}=${shown.map((s) => `${lim}${s}`).join("=")}=${tex(out)}`);
    return out;
  }
  // without letters the limit is a number like any other
  const n = lettersIn(e).every((l) => l === m.v) ? sideLimit(e, m.v, c.value, side) : null;
  if (typeof n === "number" && Number.isFinite(n)) {
    const out = tidy(num(n));
    notes.aside(why, `${lim}${head}=${lim}${tex(e)}=${tex(out)}`);
    return out;
  }
  throw new NoWay(`הגבול של $${tex(e)}$ ב-${place(m, c)} תלוי באותיות בדרך שהכלי לא מכיר, או שהוא אינסופי`);
}

/** f(2)=5, f'(3)=0 */
function extras(m: Piecewise, raw: string, slope: (i: number) => Expr, notes: Notes): Equation[] {
  return raw.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => {
    const p = /^([a-zA-Z])\s*('?)\s*\(([^()]*(?:\([^()]*\))?[^()]*)\)\s*=\s*(.+)$/.exec(s.replace(/[′’]/g, "'").replace(/\\left|\\right/g, ""));
    if (!p) throw new NoWay(`לא הצלחתי לקרוא את התנאי "${s}". כותבים למשל f(2)=5 או f'(3)=0`);
    const x = number(p[3], `הנקודה בתנאי "${s}"`);
    const i = ruleAt(m, x.value) >= 0 ? ruleAt(m, x.value) : -1;
    if (i < 0) throw new NoWay(`הפונקציה לא מוגדרת ב-${m.v}=${p[3]}`);
    let R: Expr;
    try { R = parseExpr(latexToGgb(p[4]).ggb); } catch { throw new NoWay(`לא הצלחתי לקרוא את "${p[4]}"`); }
    const e = p[2] ? slope(i) : m.rules[i].f;
    const L = tidy(substitute(e, m.v, x.expr));
    notes.aside(`התנאי $${s}$. הנקודה שייכת לכלל של $${m.rules[i].condition}$${p[2] ? `, ושם $${prime(m)}=${tex(e)}$` : ""}`, `${tex(L)}=${tex(R)}`);
    return { L, R };
  });
}

/** All the values of the letters that solve the equations, with the steps. */
function solveAll(equations: readonly Equation[], notes: Notes, first = true): Values[] {
  const live = equations.filter((q) => !same(q.L, q.R));
  if (live.some((q) => !hasVariable(q.L) && !hasVariable(q.R))) {
    const q = live.find((x) => !hasVariable(x.L) && !hasVariable(x.R))!;
    notes.aside("מתקבלת סתירה", `${tex(q.L)}\\ne ${tex(q.R)}`);
    return [];
  }
  if (!live.length) return [new Map()];
  const free = (q: Equation) => lettersIn(bin("-", q.L, q.R));
  const one = live.find((q) => free(q).length === 1);
  const rest = (q: Equation) => live.filter((x) => x !== q);
  const put = (q: Equation, l: string, by: Expr): Equation => ({ L: tidy(substitute(q.L, l, by)), R: tidy(substitute(q.R, l, by)) });
  if (one) {
    const [l] = free(one);
    // already b = 2
    const [bare, other] = one.L.t === "var" ? [one.L, one.R] : [one.R, one.L];
    if (bare.t === "var" && bare.name === l && !hasVariable(other)) return solveAll(rest(one).map((q) => put(q, l, other)), notes, false).map((found) => new Map(found).set(l, other));
    const s = solveEquation(one.L, one.R, l);
    if (!s.solutions) throw new NoWay(`לא הצלחתי לפתור את המשוואה $${tex(one.L)}=${tex(one.R)}$`);
    notes.steps.push(...s.steps.filter((x) => x.why !== "התשובה").map((x, i) => (i || first ? x : { ...x, why: "במשוואה הזו נשארה אות אחת" })));
    const all = s.solutions.map((x) => x[l]);
    if (!all.length) { notes.tell(`אין $${l}$ שמתאים.`); return []; }
    return all.flatMap((r) => {
      if (all.length > 1 && rest(one).length) notes.tell(`**המקרה $${l}=${tex(r.expr)}$**`);
      return solveAll(rest(one).map((q) => put(q, l, r.expr)), notes, false).map((found) => new Map(found).set(l, r.expr));
    });
  }
  // one letter from one of the equations, into the others
  const ways = live.flatMap((q) => free(q).flatMap((l) => {
    const D = bin("-", q.L, q.R);
    const at0 = substitute(D, l, num(0));
    const steps = samples(at0).map((env) => [1, 2].map((x) => (evaluate(D, { ...env, [l]: x }) - evaluate(D, { ...env, [l]: 0 })) / x)).flat();
    const c = steps[0];
    return steps.every((x) => Math.abs(x - c) < 1e-9) && Math.abs(c) > 1e-9 ? [{ q, l, c, value: tidy(bin("/", at0, num(-c))) }] : [];
  })).sort((a, b) => Math.abs(Math.abs(a.c) - 1) - Math.abs(Math.abs(b.c) - 1) || b.l.localeCompare(a.l) || tex(a.value).length - tex(b.value).length);
  if (!ways.length) throw new NoWay("המשוואות שמתקבלות לאותיות לא לינאריות באף אחת מהן, והכלי לא פותר מערכת כזאת");
  const { q, l, value } = ways[0];
  notes.aside(`מבודדים את $${l}$ מ-$${tex(q.L)}=${tex(q.R)}$`, `${l}=${tex(value)}`);
  const others = rest(q).map((x) => put(x, l, value));
  if (others.length) others.forEach((x) => notes.aside("ומציבים", `${tex(x.L)}=${tex(x.R)}`));
  return solveAll(others, notes, false).map((found) => {
    const by = tidy([...found].reduce((e, [k, x]) => substitute(e, k, x), value));
    if (found.size) notes.aside(`חוזרים ל-$${l}$`, `${l}=${tex(value)}${tex(by) === tex(value) ? "" : `=${tex(by)}`}`);
    return new Map(found).set(l, by);
  });
}

export function findLetters(m: Piecewise, goal: Goal, conditions = ""): Found {
  if (!m.letters.length) throw new NoWay("אין בפונקציה אותיות. אפשר לבחור למעלה בדיקת רציפות, גזירות או חקירה");
  const notes = new Notes();
  const equations: Equation[] = [];
  const ds = m.rules.map((r) => tidyIn(derive(r.f, m.v)));
  const add = (L: Expr, R: Expr, why: string) => {
    if (same(L, R)) return;
    if (equations.some((q) => same(bin("-", q.L, q.R), bin("-", L, R)))) return;
    equations.push({ L, R });
    notes.say(why, `${tex(L)}=${tex(R)}`);
  };
  const inner = m.seams.map((c, k) => ({ c, i: m.on[k], j: m.on[k + 1], own: m.at[k] })).filter((s) => s.i >= 0 && s.j >= 0);
  if (!inner.length) throw new NoWay("אין נקודת תפר בין שני תחומים, ולכן אין מה להשוות");
  for (const s of inner) {
    const [x, f] = [place(m, s.c), m.head];
    if (s.own < 0) throw new NoWay(`הפונקציה לא מוגדרת ב-${x}, ולכן היא לא יכולה להיות רציפה שם. צריך שאחד התחומים יכלול את הנקודה`);
    if (inner.length > 1) notes.tell(`**הנקודה ${x}**`);
    notes.tell(`כדי ש-$${f}$ תהיה רציפה ב-${x}, הגבולות משני הצדדים צריכים להיות שווים לערך בנקודה.`);
    const L = limitIn(m, f, m.rules[s.i].f, s.c, -1, notes);
    const R = limitIn(m, f, m.rules[s.j].f, s.c, 1, notes);
    add(L, R, "משווים בין הגבולות");
    if (s.own !== s.i && s.own !== s.j) {
      const own = tidy(substitute(m.rules[s.own].f, m.v, s.c.expr));
      notes.aside("הערך בנקודה", `${m.name}\\left(${tex(s.c.expr)}\\right)=${tex(own)}`);
      add(R, own, "והגבול שווה לערך בנקודה");
    }
    if (goal === "smooth") {
      notes.tell(`כדי שתהיה גם גזירה ב-${x}, הנגזרות משני הצדדים צריכות להיות שוות.`);
      add(limitIn(m, prime(m), ds[s.i], s.c, -1, notes), limitIn(m, prime(m), ds[s.j], s.c, 1, notes), "משווים בין הנגזרות");
    }
  }
  const more = extras(m, conditions, (i) => ds[i], notes);
  equations.push(...more.filter((q) => !same(q.L, q.R)));
  const question = `${given(m)}\nמצא את ${m.letters.map((l) => `$${l}$`).join(", ")} ${m.letters.length > 1 ? "שעבורם" : "שעבורו"} הפונקציה ${goal === "smooth" ? "גזירה" : "רציפה"} לכל $${m.v}$${conditions.trim() ? `, אם ידוע ש-$${conditions.trim()}$` : ""}.`;
  if (!equations.length) {
    notes.tell("השוויון מתקיים תמיד, ולכן כל ערך של האותיות מתאים.");
    return { question, steps: notes.steps, answer: "כל ערך של האותיות מתאים", verified: true, functions: [] };
  }
  if (equations.length > 1) notes.aside("פותרים את המשוואות יחד", `\\begin{cases}${equations.map((q) => `${tex(q.L)}=${tex(q.R)}`).join("\\\\ ")}\\end{cases}`);
  const all = solveAll(equations, notes);
  const good = all.filter((values) => {
    const why = wrong(m, values, goal);
    if (why) notes.aside(why, [...values].map(([l, e]) => `${l}=${tex(e)}`).join(",\\ "));
    return !why;
  });
  if (!good.length) {
    notes.tell(`**אין ערכים של האותיות** שעבורם הפונקציה ${goal === "smooth" ? "גזירה" : "רציפה"}.`);
    return { question, steps: notes.steps, answer: "אין ערכים מתאימים", verified: !all.length, functions: [] };
  }
  const writeValues = (values: Values) => m.letters.filter((l) => values.has(l)).map((l) => `${l}=${tex(values.get(l)!)}`).join(",\\ ");
  const open = m.letters.filter((l) => good.some((g) => !g.has(l)));
  if (open.length) notes.tell(`${open.map((l) => `$${l}$`).join(", ")} ${open.length > 1 ? "לא מופיעים" : "לא נקבע"} לפי הדרישה, ולכן יש אינסוף אפשרויות: כל מספר מתאים.`);
  const answer = good.map(writeValues).join("\\quad \\text{או}\\quad ");
  notes.aside("התשובה", answer);
  const functions = open.length ? [] : good.map((values) => write(m, m.rules.map((r) => simplify([...values].reduce((e, [l, x]) => substitute(e, l, x), r.f), {}))));
  functions.forEach((f) => notes.aside("הפונקציה", f));
  return { question, steps: notes.steps, answer, verified: true, functions };
}
/** The derivative of a rule with letters. */
function tidyIn(e: Expr): Expr {
  const out = simplify(e, {});
  return tex(out).length <= tex(e).length ? out : e;
}

/** With the numbers in place: do the sides really meet? A reason, or null. */
function wrong(m: Piecewise, values: Values, goal: Goal): string | null {
  const free = m.letters.filter((l) => !values.has(l));
  const all = new Map([...free.map((l, i) => [l, num(0.7 + i * 0.6)] as const), ...values]);
  const fill = (e: Expr) => { let out = e; for (let i = 0; i < 2; i++) for (const [l, x] of all) out = substitute(out, l, x); return out; };
  const filled: Piecewise = { ...m, letters: [], rules: m.rules.map((r) => ({ ...r, f: fill(r.f) })) };
  const close = (a: unknown, b: unknown) => typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 1e-5 * (1 + Math.abs(a));
  for (const [k, c] of m.seams.entries()) {
    if (m.on[k] < 0 || m.on[k + 1] < 0) continue;
    const own = ownValueAt(filled, c.value);
    const sides = ([-1, 1] as const).map((s) => { const r = ruleBeside(filled, c.value, s); return { f: filled.rules[r].f, s }; });
    if (!sides.every(({ f, s }) => close(sideLimit(f, m.v, c.value, s), own))) return "עם הערכים האלה הפונקציה לא רציפה, ולכן הם נפסלים";
    if (goal === "smooth") {
      const [a, b] = sides.map(({ f, s }) => sideLimit(quotient(f, num(own), m.v, c), m.v, c.value, s));
      if (!close(a, b)) return "עם הערכים האלה הנגזרות משני הצדדים לא שוות, ולכן הם נפסלים";
    }
  }
  // the numbers must leave each rule defined where it holds
  const probe = [...m.seams.flatMap((c) => [c.value - 0.01, c.value + 0.01])].filter((x) => ruleAt(m, x) >= 0);
  return probe.every((x) => Number.isFinite(at(filled.rules[ruleAt(filled, x)].f, m.v, x))) ? null : "עם הערכים האלה הפונקציה לא מוגדרת ליד נקודת התפר, ולכן הם נפסלים";
}
