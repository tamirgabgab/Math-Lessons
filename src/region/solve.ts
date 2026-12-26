import { sum, X as VX, Y as VY } from "../analytic/curve";
import { constant, total } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { bin, call, evaluate, isConstant, num, substitute, variable, type Expr } from "../investigate/expr";
import { doubleIntegral, iterated, numeric, writes, type Plan } from "../multi/double";
import { exactly, readSurface, tex, tidy } from "../multi/common";
import { pointTex, solvePoints, type Point } from "../multi/pair";
import { sideAt, sideTex, type Side, type Zone } from "../stats/region";
import { close, Notes, NoWay, rounded, type Solved } from "../steps/common";
import { ALL, solveIt } from "../steps/equation";
import { written } from "../steps/radical";
import { solveFormula } from "../steps/formula";
import { derivativeOf } from "../steps/derivative";
import { valueAt } from "../study/base";
import type { Constraint } from "./read";
import { arcs, belongs, inClosed, polygons, touching, turns, type Region } from "./shape";

/** Questions about a region that is given by inequalities: its corners, the greatest value of ax + by, and the limits of a double integral. */
export interface Named { p: Point; name: string; color?: "touch" }
export interface Answer extends Solved {
  question: string;
  points: Named[];
  /** The value of the goal where it is greatest and least, when there is such a value. */
  max?: number;
  min?: number;
}

const LETTERS = "ABCDEFGHKLMNPQRSTUVW";
const root = (v: number) => ({ expr: numberOf(v), value: v });
const numberOf = (v: number) => { const w = written(v); return w.exact ? w.expr : constant(v); };
const at = (x: number, y: number): Point => ({ x: root(x), y: root(y) });
const show = (v: number) => rounded(tex(numberOf(Math.abs(v) < 1e-12 ? 0 : v)));
const XY = (x: number, y: number) => `\\left(${show(x)},\\,${show(y)}\\right)`;
const samePoint = (p: Point, q: Point) => close(p.x.value, q.x.value) && close(p.y.value, q.y.value);
const system = (r: Region) => { const own = r.list.filter((c) => !c.hidden); return own.length === 1 ? own[0].latex : `\\begin{cases}${own.map((c) => c.latex).join("\\\\ ")}\\end{cases}`; };
const straight = (c: Constraint) => c.curve?.kind === "line";

// ---------- the drawing ----------

/** One sentence for each inequality: how its edge is drawn, and which side is taken. */
function edgeText(c: Constraint): string {
  const name = `**$${c.latex}$**`;
  if (c.hidden) return `${name}: בלי זה אחד הביטויים לא מוגדר.`;
  const q = c.curve;
  let how = `השפה היא העקומה $${c.edge}$`;
  if (q?.kind === "line") {
    const [, , A, B, C] = q.q;
    if (Math.abs(B) < 1e-12) how = `השפה היא הישר האנכי $x=${show(-C / A)}$`;
    else if (Math.abs(A) < 1e-12) how = `השפה היא הישר האופקי $y=${show(-C / B)}$`;
    else if (Math.abs(C) < 1e-12) how = `השפה היא הישר $${c.edge}$, דרך $${XY(0, 0)}$ ו-$${XY(Math.abs(A) < Math.abs(B) && Math.abs(B % A) < 1e-12 ? B / A : 1, Math.abs(A) < Math.abs(B) && Math.abs(B % A) < 1e-12 ? -1 : -A / B)}$`;
    else how = `השפה היא הישר $${c.edge}$, דרך $${XY(0, -C / B)}$ ו-$${XY(-C / A, 0)}$`;
  } else if (q?.kind === "circle") how = `השפה היא מעגל: מרכז $${XY(q.c.x, q.c.y)}$ ורדיוס $${show(q.r)}$`;
  else if (q?.kind === "ellipse") how = `השפה היא אליפסה: מרכז $${XY(q.c.x, q.c.y)}$, חצאי צירים $${show(q.a)}$ ו-$${show(q.b)}$`;
  else if (q?.kind === "parabola") { const [x, y] = turns(c)[0]; how = `השפה היא הפרבולה $${c.edge}$, קודקוד $${XY(x, y)}$`; }
  const dashed = c.strict ? " (קו מקווקו: השפה לא בתחום)" : "";
  if (c.h && !straight(c)) return `${name}: ${how}${dashed}. ${(c.L === c.h) === (c.rel === "<" || c.rel === "\\le ") ? "התחום **מעל** הגרף" : "התחום **מתחת** לגרף"}.`;
  // a point that is easy to put in
  const test = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [-1, 0], [3, -2]].find(([x, y]) => Math.abs(c.value(x, y)) > 1e-9);
  if (!test) return `${name}: ${how}${dashed}.`;
  const [x, y] = test;
  const yes = c.value(x, y) > 0;
  const put = (e: Expr) => show(evaluate(e, { x, y }));
  if (straight(c) && (isConstant(c.g, "x") || isConstant(c.g, "y"))) {
    const v = isConstant(c.g, "y") ? "x" : "y";
    const more = v === "x" ? c.value(1e6, 0) > 0 : c.value(0, 1e6) > 0;
    return `${name}: ${how}${dashed}. התחום ${v === "x" ? (more ? "**מימין**" : "**משמאל**") : more ? "**מעל**" : "**מתחת**"}.`;
  }
  return `${name}: ${how}${dashed}. בודקים את $${XY(x, y)}$: $${put(c.L)}${c.rel}${put(c.R)}$ ${yes ? "נכון, ולכן לוקחים את **הצד של הנקודה**" : "לא נכון, ולכן לוקחים את **הצד השני**"}.`;
}

/** The corners, with the systems that give them. Points that aren't corners get one line. */
function cornerSteps(r: Region, notes: Notes): Named[] {
  const named = r.corners.map((p, i): Named => ({ p, name: LETTERS[i] ?? "" }));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of r.meetings) {
    const [a, b] = [r.list[m.i], r.list[m.j]];
    const own = m.points.filter((p) => inClosed(r.list, p.x.value, p.y.value));
    const fresh = own.map((p) => named.find((n) => samePoint(n.p, p))!).filter((n) => !seen.has(n.name));
    const bad = (p: Point) => r.list.find((c) => c.value(p.x.value, p.y.value) < 0 && !(Math.abs(c.value(p.x.value, p.y.value)) < 1e-7)) ?? null;
    if (fresh.length) {
      notes.tell(`**המפגש של $${a.edge}$ ו-$${b.edge}$:**`);
      notes.steps.push(...m.steps);
      for (const n of fresh) { seen.add(n.name); }
      notes.aside(fresh.length > 1 ? "שתי פינות של התחום" : "פינה של התחום", fresh.map((n) => `${n.name}${pointTex(n.p)}`).join(",\\quad "));
    }
    for (const p of m.points.filter((q) => !own.includes(q))) {
      const c = bad(p);
      if (c && !a.hidden && !b.hidden) out.push(`- $${a.edge}$ ו-$${b.edge}$ נפגשים ב-$${pointTex(p)}$, אבל שם $${c.latex}$ לא מתקיים.`);
    }
  }
  if (out.length) notes.tell(`**נקודות מפגש שאינן בתחום, ולכן אינן פינות:**\n${out.join("\n")}`);
  return named;
}

const empty = (r: Region) => !r.inner && !r.corners.length;
/** The corners are compared with a grid: no crossing of the polygon was missed. */
function checked(r: Region): boolean {
  const ps = polygons(r, 60);
  if (!r.inner) return true;
  if (!ps.length) return false;
  if (!r.bounded) return true;
  // nothing of the region reaches the window
  return ps.flat().every(([x, y]) => x > r.box.left && x < r.box.right && y > r.box.bottom && y < r.box.top);
}

export function describeRegion(r: Region): Answer {
  const notes = new Notes();
  const question = `שרטט את התחום $${system(r)}$, ומצא את הפינות שלו.`;
  notes.say("התחום", system(r));
  notes.tell("משרטטים את השפה של כל אי־שוויון, ומחליטים איזה צד שלה לוקחים.");
  for (const c of r.list) notes.tell(edgeText(c));
  notes.tell("התחום הוא החלק ש**משותף לכולם**.");
  if (empty(r)) {
    notes.tell("אין אף נקודה שמקיימת את כל האי־שוויונות.");
    return { question, steps: notes.steps, answer: "התחום ריק", verified: true, points: [] };
  }
  const points = cornerSteps(r, notes);
  const open = points.filter((n) => !belongs(r.list, n.p.x.value, n.p.y.value));
  if (open.length) notes.tell(`${open.map((n) => `$${n.name}$`).join(", ")}: ${open.length > 1 ? "הפינות האלה לא שייכות" : "הפינה הזאת לא שייכת"} לתחום, כי יש שם אי־שוויון חזק.`);
  notes.tell(r.bounded ? "התחום **חסום**: אפשר להקיף אותו במעגל." : "התחום **לא חסום**: הוא נמשך עד אינסוף.");
  return { question, steps: notes.steps, answer: points.length ? points.map((n) => `${n.name}${pointTex(n.p)}`).join(",\\ ") : "אין לתחום פינות", verified: checked(r), points };
}

// ---------- the greatest and the least value ----------

interface Goal { a: number; b: number; c: number; e: Expr }
interface Candidate extends Named { value: number; form: Expr }

export function extremes(r: Region, goal: Goal): Answer {
  const { a, b, c } = goal;
  const p = (x: number, y: number) => a * x + b * y + c;
  const notes = new Notes();
  const question = `מצא את הערך הגדול ביותר ואת הערך הקטן ביותר של $P=${tex(goal.e)}$ בתחום $${system(r)}$.`;
  notes.say("התחום", system(r));
  notes.say("מחפשים את הערך הגדול ביותר והקטן ביותר של", `P=${tex(goal.e)}`);
  if (empty(r)) { notes.tell("אין אף נקודה שמקיימת את כל האי־שוויונות."); return { question, steps: notes.steps, answer: "התחום ריק", verified: true, points: [] }; }
  const curved = r.list.some((k) => !straight(k));
  notes.tell(`כל ערך $k$ של $P$ הוא ישר $${tex(goal.e)}=k$, וכל הישרים האלה מקבילים. מזיזים את הישר עד שהוא נוגע בתחום בפעם האחרונה. זה קורה ב**פינה**${curved ? " או בנקודה שבה הישר **משיק** לשפה" : ""}, ולכן בודקים רק שם.`);
  const list: Candidate[] = [];
  const add = (n: Named) => {
    if (list.some((o) => samePoint(o.p, n.p))) return;
    const form = valueOf(goal.e, n.p);
    list.push({ ...n, value: p(n.p.x.value, n.p.y.value), form });
  };
  for (const n of cornerSteps(r, notes)) add(n);

  // where the line only touches a curve
  for (const k of r.list) {
    if (straight(k)) {
      const [, , A, B, C] = k.quad!;
      // the whole edge has one value
      if (Math.abs(A * b - B * a) > 1e-9 || r.corners.some((q) => Math.abs(k.value(q.x.value, q.y.value)) < 1e-7)) continue;
      const d = A * A + B * B;
      const spot = Array.from({ length: 401 }, (_, i) => (i % 2 ? -1 : 1) * Math.ceil(i / 2) / 2).map((t) => [(-A * C) / d - B * t, (-B * C) / d + A * t]).find(([x, y]) => inClosed(r.list, x, y));
      if (spot) { notes.tell(`הישר $${tex(goal.e)}=k$ מקביל לשפה $${k.edge}$, ולכן בכל השפה הזאת יש ערך אחד.`); add({ p: at(spot[0], spot[1]), name: LETTERS[list.length] ?? "" }); }
      continue;
    }
    const mark = notes.steps.length;
    const found = touch(k, a, b, notes);
    const own = found.filter((q) => inClosed(r.list, q.x.value, q.y.value) && !list.some((o) => samePoint(o.p, q)));
    if (!found.length) { notes.steps.length = mark; notes.tell(`על $${k.edge}$ אין נקודה שבה הישר משיק לשפה.`); continue; }
    if (!own.length) { notes.aside("נקודת ההשקה לא נותנת נקודה חדשה בתחום", found.map(pointTex).join(",\\ ")); continue; }
    for (const q of own) add({ p: q, name: LETTERS[list.length] ?? "", color: "touch" });
    notes.aside(own.length > 1 ? "נקודות השקה בתחום" : "נקודת השקה בתחום", own.map((q) => `${list.find((o) => samePoint(o.p, q))!.name}${pointTex(q)}`).join(",\\quad "));
  }

  if (list.length) notes.say("מציבים את הנקודות", `\\begin{array}{|c|c|} \\hline \\text{הנקודה} & P=${tex(goal.e)} \\\\ \\hline ${list.map((n) => `${n.name}${pointTex(n.p)} & ${rounded(tex(n.form))} \\\\ \\hline`).join(" ")} \\end{array}`);

  const side = (sign: 1 | -1) => {
    const word = sign > 0 ? "מקסימום" : "מינימום";
    const best = list.length ? list.reduce((m, n) => (sign * n.value > sign * m.value + 1e-9 ? n : m)) : null;
    const top = best ? sign * best.value : -Infinity;
    if (!r.bounded) {
      // how far P goes on larger and larger circles
      const S = [1e2, 1e4, 1e6].map((R) => Math.max(...arcs(r.list, R).filter(([x, y]) => r.list.every((k) => k.value(x, y) > 0)).map(([x, y]) => sign * p(x, y)), -Infinity));
      if (S[2] > top + 1e-3 && S[2] > S[1]) {
        if (S[2] - S[1] > 0.5 * (S[1] - S[0])) {
          const d = direction(r, sign * a, sign * b);
          notes.tell(d
            ? `התחום לא חסום: מכל נקודה בו אפשר להתקדם בכיוון $\\left(${d[0]},${d[1]}\\right)$ בלי לצאת ממנו, ובכל צעד כזה $P$ ${sign > 0 ? "גדל" : "קטן"} ב-$${show(Math.abs(a * d[0] + b * d[1]))}$. לכן **אין ${word}**.`
            : `התחום לא חסום, וככל שמתרחקים בו $P$ ${sign > 0 ? "גדל" : "קטן"} בלי גבול. לכן **אין ${word}**.`);
          return { word, latex: null, value: undefined, ok: true };
        }
        notes.tell(`התחום לא חסום, והערכים של $P$ מתקרבים לערך שהם לא מגיעים אליו. לכן **אין ${word}**.`);
        return { word, latex: null, value: undefined, ok: true };
      }
    }
    if (!best) return { word, latex: null, value: undefined, ok: false };
    const ties = list.filter((n) => close(n.value, best.value));
    const near = 1e-2 * (r.box.right - r.box.left);
    const h = Math.hypot(a, b);
    // along the line itself
    const beside = ties.flatMap((n) => [near, -near].map((t) => [n.p.x.value - (b / h) * t, n.p.y.value + (a / h) * t])).some(([x, y]) => belongs(r.list, x, y));
    const real = ties.filter((n) => belongs(r.list, n.p.x.value, n.p.y.value));
    const value = rounded(tex(best.form));
    if (!real.length && !beside) {
      notes.tell(`${sign > 0 ? "הערך הגדול ביותר" : "הערך הקטן ביותר"} הוא $${value}$, אבל הנקודה $${ties[0].name}$ לא שייכת לתחום (אי־שוויון חזק). אפשר להתקרב לערך הזה ולא להגיע אליו, ולכן **אין ${word}**.`);
      return { word, latex: null, value: undefined, ok: true };
    }
    if (beside) notes.tell(`הישר $${tex(goal.e)}=${value}$ מכסה קטע שלם של השפה, ולכן ה${word} מתקבל **בכל הקטע**${ties.length > 1 ? ` שבין $${ties[0].name}$ ל-$${ties[1].name}$` : ""}.`);
    return { word, latex: `P_{${sign > 0 ? "\\max" : "\\min"}}=${value}\\ \\ ${(real.length ? real : ties).map((n) => pointTex(n.p)).join(",\\ ")}`, value: best.value, ok: true };
  };
  const [hi, lo] = [side(1), side(-1)];
  // a grid can't find a better value, and comes close to this one
  const grid: number[] = [];
  const box = r.box;
  const N = 160;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const [x, y] = [box.left + ((box.right - box.left) * i) / N, box.bottom + ((box.top - box.bottom) * j) / N];
    if (r.list.every((k) => k.value(x, y) >= 0)) grid.push(p(x, y));
  }
  const slack = 3 * (Math.abs(a) + Math.abs(b)) * ((box.right - box.left + box.top - box.bottom) / N);
  const good = (s: ReturnType<typeof side>, sign: 1 | -1) => { if (!s.ok) return false; if (s.value === undefined || !grid.length) return true; const g = Math.max(...grid.map((v) => sign * v)); return g <= sign * s.value + 1e-6 * (1 + Math.abs(s.value)) && g >= sign * s.value - slack; };
  const answer = [hi, lo].map((s) => s.latex ?? `\\text{אין ${s.word}}`).join(",\\qquad ");
  return { question, steps: notes.steps, answer, verified: good(hi, 1) && good(lo, -1), points: list, max: hi.value, min: lo.value };
}
function valueOf(e: Expr, p: Point): Expr {
  const x = substitute(substitute(e, "x", p.x.expr), "y", p.y.expr);
  const v = evaluate(x, {});
  const short = written(v);
  return short.exact ? short.expr : exactly(x) ?? constant(v);
}

/** The points of the edge where ax + by = k is a tangent. */
function touch(c: Constraint, a: number, b: number, notes: Notes): Point[] {
  if (c.h && Math.abs(b) > 1e-12) {
    const h = tidy(c.h);
    try {
      const d = tidy(derivativeOf(c.h, "x"));
      notes.tell(`**משיק לעקומה $${c.edge}$:**`);
      notes.aside("בנקודת ההשקה השיפוע של העקומה שווה לשיפוע הישר", `${tex(d)}=${show(-a / b)}`);
      const xs = solveIt(d, constant(-a / b), "x", notes);
      if (xs === ALL) return [];
      return xs.map((x) => ({ x, y: valueAt(h, "x", x) }));
    } catch (e) {
      if (!(e instanceof NoWay)) throw e;
    }
  }
  if (c.h && Math.abs(b) < 1e-12) return [];
  const q = c.curve;
  if (q?.kind === "circle") {
    // the radius to the point is in the direction (a, b)
    const s = q.r / Math.hypot(a, b);
    notes.tell(`**משיק למעגל $${c.edge}$:** הרדיוס לנקודת ההשקה מאונך לישר, ולכן הוא בכיוון $\\left(${show(a)},${show(b)}\\right)$.`);
    const X = sum([[1, VX], [-q.c.x, null]]);
    const Y = sum([[1, VY], [-q.c.y, null]]);
    notes.aside("הנקודות", `\\left(${tex(X)},\\,${tex(Y)}\\right)=t\\left(${show(a)},\\,${show(b)}\\right),\\qquad t^{2}\\cdot ${show(a * a + b * b)}=${show(q.r ** 2)}\\ \\Rightarrow\\ t=\\pm ${show(s)}`);
    return [s, -s].map((t) => at(q.c.x + a * t, q.c.y + b * t));
  }
  notes.tell(`**משיק לשפה $${c.edge}$:** שם הגרדיאנט של השפה מקביל ל-$\\left(${show(a)},${show(b)}\\right)$.`);
  const cond = tidy(touching(c, a, b));
  if (isConstant(cond, "x") && isConstant(cond, "y")) return [];
  notes.aside("התנאי", `${tex(cond)}=0`);
  try {
    return solvePoints(c.g, cond, notes).points;
  } catch (e) {
    if (!(e instanceof NoWay)) throw e;
    return [];
  }
}

/** A direction in which the region goes on for ever and a·u + b·v grows. */
function direction(r: Region, a: number, b: number): [number, number] | null {
  if (!r.inner) return null;
  const all: [number, number][] = [];
  for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) if ((u || v) && gcd(u, v) === 1) all.push([u, v]);
  const [x, y] = r.inner;
  return all.sort((p, q) => Math.abs(p[0]) + Math.abs(p[1]) - Math.abs(q[0]) - Math.abs(q[1]))
    .find(([u, v]) => a * u + b * v > 1e-9 && [1, 10, 100, 1e3, 1e4, 1e5].every((t) => r.list.every((c) => c.value(x + t * u, y + t * v) > 0))) ?? null;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

// ---------- the limits of a double integral ----------

/** The edge as functions of the other variable. null: it can't be isolated. */
function branches(c: Constraint, v: "x" | "y"): Expr[] | null {
  const u = v === "x" ? "y" : "x";
  if (isConstant(c.g, v)) return [];
  if (c.quad) {
    const [Ax, Ay, Bx, By, E] = c.quad;
    const [A, B, Au, Bu] = v === "y" ? [Ay, By, Ax, Bx] : [Ax, Bx, Ay, By];
    const U = variable(u);
    const poly = (k: number, more = 0) => sum([[Au * k, bin("^", U, num(2))], [Bu * k, U], [E * k + more, null]]);
    if (Math.abs(A) < 1e-12) return [poly(-1 / B)];
    const t = -B / (2 * A);
    const rest = [Au, Bu, E].map((k) => -k / A);
    const clean = Math.abs(rest[1]) < 1e-12 && Math.abs(rest[2] + t * t) < 1e-12 && rest[0] > 0;
    // positive numbers first: √(4 − x²)
    const inside = rest[0] < 0 || (Math.abs(rest[0]) < 1e-12 && rest[1] < 0) ? sum([[rest[2] + t * t, null], [rest[1], U], [rest[0], bin("^", U, num(2))]]) : poly(-1 / A, t * t);
    const s = clean ? sum([[Math.sqrt(rest[0]), U]]) : call("sqrt", inside);
    return [1, -1].map((k) => sum([[t, null], [k, s]]));
  }
  if (v === "y" && c.h) return [c.h];
  try { return solveFormula(c.L, c.R, v, true).found; } catch { return null; }
}

/** The region as strips: for every value of the outer variable, between which curves the inner one runs. */
export function zonesOf(r: Region, outer: "x" | "y"): Zone[] | null {
  const inner = outer === "x" ? "y" : "x";
  const curves: Expr[] = [];
  for (const c of r.list) {
    const own = branches(c, inner);
    if (!own) return null;
    curves.push(...own);
  }
  const pick = (x: number, y: number) => (outer === "x" ? x : y);
  const cuts = [...r.corners.map((p) => pick(p.x.value, p.y.value)), ...r.list.flatMap(turns).map(([x, y]) => pick(x, y)),
    ...r.list.flatMap((c) => (straight(c) && isConstant(c.g, inner) ? [-c.quad![4] / c.quad![outer === "x" ? 2 : 3]] : []))].sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > 1e-9 * (1 + Math.abs(x)));
  const ends = [-Infinity, ...cuts, Infinity];
  const inside = (u: number, w: number) => r.list.every((c) => (outer === "x" ? c.value(u, w) : c.value(w, u)) > 0);
  const out: Zone[] = [];
  for (let i = 0; i + 1 < ends.length; i++) {
    const [lo, hi] = [ends[i], ends[i + 1]];
    const m = Number.isFinite(lo) ? (Number.isFinite(hi) ? lo + 0.4642 * (hi - lo) : lo + 1.37) : Number.isFinite(hi) ? hi - 1.37 : 0.137;
    const lines = curves.map((e) => ({ e, y: evaluate(e, { [outer]: m }) })).filter((l) => Number.isFinite(l.y)).sort((a, b) => a.y - b.y).filter((l, k, all) => !k || l.y - all[k - 1].y > 1e-9);
    const parts: { low: Side; high: Side }[] = [];
    for (let k = 0; k <= lines.length; k++) {
      const [a, b] = [lines[k - 1], lines[k]];
      const mid = a ? (b ? (a.y + b.y) / 2 : a.y + 1) : b ? b.y - 1 : 0;
      if (!inside(m, mid)) continue;
      const last = parts[parts.length - 1];
      const low: Side = a ? a.e : -Infinity;
      const high: Side = b ? b.e : Infinity;
      if (last && last.high === low) last.high = high; else parts.push({ low, high });
    }
    if (!parts.length) continue;
    const before = out[out.length - 1];
    if (before && before.to === lo && JSON.stringify(before.parts) === JSON.stringify(parts)) before.to = hi;
    else out.push({ from: lo, to: hi, parts });
  }
  return out;
}
const count = (z: Zone[]) => z.reduce((s, x) => s + x.parts.length, 0);

export function limits(r: Region, latex: string): Answer {
  const notes = new Notes();
  const f = latex.trim() ? readSurface(latex) : null;
  const question = f ? `חשב את $\\iint_D ${tex(f)}\\,dA$ בתחום $D:\\ ${system(r)}$.` : `רשום את $\\iint_D f(x,y)\\,dA$ כאינטגרל נשנה בשני הסדרים, בתחום $D:\\ ${system(r)}$.`;
  notes.say("התחום", system(r));
  if (!r.inner) { notes.tell("אין לתחום שטח, ולכן אין מה לחשב עליו."); return { question, steps: notes.steps, answer: "אין לתחום שטח", verified: true, points: [] }; }
  const points = r.corners.map((p, i): Named => ({ p, name: LETTERS[i] ?? "" }));
  if (points.length) notes.aside("הפינות של התחום (הדרך אליהן בשאלה \"שרטוט ופינות\")", points.map((n) => `${n.name}${pointTex(n.p)}`).join(",\\ "));
  const plans: Plan[] = [];
  for (const outer of ["x", "y"] as const) {
    const inner = outer === "x" ? "y" : "x";
    const zones = zonesOf(r, outer);
    notes.tell(`**קודם $d${inner}$ ואחר כך $d${outer}$**`);
    if (!zones) { notes.tell(`לא הצלחתי לבודד את $${inner}$ מאחת השפות, ולכן אין כאן גבולות בסדר הזה.`); continue; }
    const plan: Plan = { outer, inner, zones };
    plans.push(plan);
    const ends = (z: Zone) => (Number.isFinite(z.from) && !Number.isFinite(z.to) ? `${outer}\\ge ${show(z.from)}` : `${Number.isFinite(z.from) ? `${show(z.from)}\\le ` : ""}${outer}${Number.isFinite(z.to) ? `\\le ${show(z.to)}` : ""}`);
    const whole = { ...zones[0], to: zones[zones.length - 1].to };
    notes.tell(`מטילים את התחום על ציר $${outer}$: ${Number.isFinite(whole.from) || Number.isFinite(whole.to) ? `$${ends(whole)}$` : `כל $${outer}$`}. לכל $${outer}$ כזה מסתכלים איפה הישר ${outer === "x" ? "האנכי" : "האופקי"} נכנס לתחום ואיפה הוא יוצא.`);
    if (zones.length > 1) notes.tell(`הגבול מתחלף ב-$${outer}=${zones.slice(1).map((z) => show(z.from)).join(",\\ ")}$, ולכן מפצלים.`);
    for (const z of zones) notes.aside(`עבור $${ends(z)}$`, z.parts.map((p) => `${sideTex2(p.low)}\\le ${inner}\\le ${sideTex2(p.high)}`.replace("-\\infty\\le ", "").replace(/\\le \\infty$/, "<\\infty")).join("\\quad\\lor\\quad "));
    notes.say("הגבולות", `\\iint_D f(x,y)\\,dA=${iterated(null, plan)}`);
  }
  if (!plans.length) throw new NoWay("לא הצלחתי לבודד את x או את y מהשפות של התחום");
  const [first, second] = [...plans].sort((a, b) => count(a.zones) - count(b.zones));
  if (second && count(first.zones) < count(second.zones)) notes.tell(`נוח יותר להתחיל ב-$d${first.inner}$: יש ${count(first.zones) === 1 ? "אינטגרל אחד" : `${count(first.zones)} אינטגרלים`} ולא ${count(second.zones)}.`);
  if (!r.bounded && !f) return { question, steps: notes.steps, answer: `\\iint_D f\\,dA=${iterated(null, first)}`, verified: true, points };

  const g = f ?? num(1);
  const values = plans.map((p) => { try { return numeric(g, p); } catch { return NaN; } });
  if (!values.some(Number.isFinite)) throw new NoWay("האינטגרל לא התכנס, או שהפונקציה לא מוגדרת בחלק מהתחום");
  notes.tell(f ? `**החישוב של** $\\iint_D ${tex(f)}\\,dA$` : "**בדיקה: השטח של התחום** הוא האינטגרל של $1$");
  let [value, exact]: [number, Expr | null] = [0, num(0)];
  const forms: Expr[] = [];
  let sure = true;
  let part = 0;
  for (const z of first.zones) for (const p of z.parts) {
    if (count(first.zones) > 1) notes.tell(`החלק $D_{${++part}}$: $${show(z.from)}\\le ${first.outer}\\le ${show(z.to)}$:`);
    const got = doubleIntegral(g, { outer: first.outer as "x" | "y", a: z.from, b: z.to, low: p.low, high: p.high }, f ? "auto" : "given");
    notes.steps.push(...got.steps.slice(1).map((s) => (part && s.latex ? { ...s, latex: s.latex.replace(/\\iint_D/g, `\\iint_{D_{${part}}}`) } : s)));
    value += got.value;
    sure &&= got.verified;
    if (got.form) forms.push(got.form); else exact = null;
  }
  if (exact) exact = total(forms);
  const name = f ? "\\iint_D f\\,dA" : "S";
  if (count(first.zones) > 1) notes.aside("מחברים", `${name}${writes(value, exact)}`);
  const agree = values.filter(Number.isFinite).every((v) => Math.abs(v - value) < 1e-5 * (1 + Math.abs(value)));
  return { question, steps: notes.steps, answer: f ? `${iterated(f, first)}${writes(value, exact)}` : `\\iint_D f\\,dA=${iterated(null, first)},\\qquad S${writes(value, exact)}`, verified: sure && agree, points };
}
const sideTex2 = (s: Side) => (typeof s === "number" ? sideTex(s) : tex(s));

/** The area by slices, for the tests. */
export const areaOf = (zones: readonly Zone[], outer: string) => zones.reduce((s, z) => s + z.parts.reduce((q, p) => q + quad((u) => sideAt(p.high, outer, u) - sideAt(p.low, outer, u), z.from, z.to), 0), 0);
