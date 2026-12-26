import { constant, hasVariable } from "../analysis/poly";
import { product } from "../analysis/factors";
import { bin, call, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { exactly, partial, readSurface, same, tidy } from "../multi/common";
import { Notes, NoWay, parts, tex, type Solved } from "../steps/common";
import { solveLimit } from "../steps/limit";
import type { Way } from "../ways/common";
import { agrees, along, differ, familyOf, fold, fromTerms, limitTex, monomialPath, pathsOf, plus, productExpr, strict, times, toProduct, writer, type Along, type Path, type Problem } from "./base";
import { answered, around, lighter, lim, numberTex, proofs, type Proof } from "./proofs";

type Names = readonly [string, string];
export interface Answer extends Solved {
  question: string;
  /** The limit, or null when there is none. */
  limit: number | null;
  /** Other ways to the same limit. */
  ways: Way[];
}

// ---------- the limit ----------

/** The values on small circles close in on L. */
function closes(F: Expr, L: number): boolean {
  const far = (r: number) => {
    const all = [...around((x, y) => evaluate(F, { x, y }), r), ...[2, 3].flatMap((p) => around((x, y) => evaluate(F, { x: Math.abs(x) < r / 3 ? NaN : Math.sign(x) * Math.abs(x) ** p, y }), r)), ...[2, 3].flatMap((p) => around((x, y) => evaluate(F, { x, y: Math.abs(y) < r / 3 ? NaN : Math.sign(y) * Math.abs(y) ** p }), r))].filter((v) => !Number.isNaN(v));
    return all.length ? (Number.isFinite(L) ? Math.max(...all.map((v) => Math.abs(v - L))) : Math.min(...all.map((v) => v * Math.sign(L)))) : NaN;
  };
  const [a, b, c] = [far(0.1), far(0.02), far(0.004)];
  return Number.isFinite(L) ? c < 1e-6 || (c < b * 0.98 && b < a * 1.02) : c > b && b > a;
}

/** m x, with the letter first. */
const letterFirst = (e: Expr): Expr => (e.t === "bin" && e.op === "*" && e.b.t === "var" && /^[mkc]$/.test(e.b.name) ? { ...e, a: e.b, b: e.a } : e);
const on = (p: Path) => { const put = (e: Expr) => tex(substitute(letterFirst(e), "t", variable(p.t))); return `f\\left(${put(p.X)},${put(p.Y)}\\right)`; };
function writePath(notes: Notes, a: Along) {
  const put = (e: Expr) => tex(substitute(e, "t", variable(a.path.t)));
  const [raw, short] = [put(a.raw), put(a.short)];
  const chain = [on(a.path), raw, ...(short !== raw ? [short] : [])].join("=");
  const L = limitTex(a.limit, tex);
  notes.say(`לאורך $${a.path.latex}${a.positive && a.path.t !== "t" ? `,\\ ${a.path.t}>0` : ""}$`, `${chain}${typeof a.limit !== "string" && short === L ? "" : a.limit === "none" ? "" : `\\to ${L}`}`);
  if (a.limit === "none") notes.tell(`לביטוי הזה אין גבול כש-$${a.path.t}\\to0$.`);
}

interface Decided { notes: Notes; limit: number | null; verified: boolean; proof?: Proof; ways: Proof[] }
/** Does F have a limit at the origin, and what is it. */
export function decide(F: Expr, names: Names): Decided {
  const notes = new Notes();
  const tried = pathsOf(F, names).flatMap((p) => { const a = along(F, p); return a ? [a] : []; });
  const found = proofs(F, names);
  const base = tried.find((a) => a.limit !== "none") ?? tried[0];
  const other = tried.find((a) => a.limit === "none") ?? (base && tried.find((a) => differ(a.limit, base.limit)));
  if (found.length) {
    const proof = found[0];
    const L = proof.limit;
    if (["sandwich", "polar", "bounded"].includes(proof.id) && Number.isFinite(L)) {
      notes.tell("קודם מנחשים את הגבול בעזרת מסלולים:");
      for (const a of tried.filter((x) => x.limit !== "none").slice(0, 1).concat(tried.filter((x) => x.path.latex === `${names[1]}=${names[0]}`))) writePath(notes, a);
      notes.tell(`אם יש גבול, הוא $${numberTex(L)}$. שני מסלולים **לא מוכיחים** שהוא קיים, ולכן מוכיחים:`);
    }
    notes.steps.push(...proof.steps);
    const ok = closes(F, L) && tried.every((a) => typeof a.limit === "object" || !differ(a.limit, L));
    return { notes, limit: L, verified: ok, proof, ways: found.filter((p) => p !== proof && (p.limit === L || Math.abs(p.limit - L) < 1e-9)) };
  }
  if (!other) throw new NoWay(tried.length ? `כל המסלולים שנבדקו נותנים $${limitTex(base.limit)}$, אבל זו לא הוכחה, והכלי לא מצא דרך להוכיח שהגבול קיים. **לא הוכרע**` : "הגבול לא הוכרע: הפונקציה לא מוגדרת על המסלולים הפשוטים");
  if (other.limit === "none") {
    notes.tell("מספיק מסלול אחד שלאורכו אין גבול.");
    writePath(notes, other);
    return { notes, limit: null, verified: true, ways: [] };
  }
  // a family of paths says it all at once
  const family = familyOf(F, names).map((p) => along(F, p)).find((a) => a && typeof a.limit === "object");
  const straight = other.path.latex.startsWith(`${names[1]}=`) || other.path.latex === `${names[0]}=0`;
  if (family && (straight || family.path.family !== "m")) {
    const letter = family.path.family!;
    const at = (v: number) => { const a = along(F, { ...family.path, Y: substitute(family.path.Y, letter, num(v)), X: substitute(family.path.X, letter, num(v)), family: undefined }); return a && a.limit !== "none" ? a : null; };
    const values = [0, 1, 2, -1, 3].flatMap((v) => { const a = at(v); return a ? [{ v, a }] : []; });
    const second = values.find((x) => differ(x.a.limit, values[0].a.limit));
    if (values.length && second) {
      if (letter !== "m") {
        const lines = along(F, monomialPath(1, "m", names)!);
        if (lines && typeof lines.limit === "number") {
          writePath(notes, lines);
          notes.tell(`לאורך **כל הישרים** דרך הנקודה הגבול הוא $${limitTex(lines.limit)}$, אבל זה לא מספיק. בודקים גם מסלולים עקומים.`);
        }
      }
      writePath(notes, family);
      notes.say(`הגבול לאורך המסלול תלוי ב-$${letter}$`, [values[0], second].map(({ v, a }) => `${letter}=${v}:\\ ${limitTex(a.limit)}`).join(",\\qquad "));
      notes.tell("שני מסלולים נותנים ערכים שונים, ולכן **אין גבול**.");
      return { notes, limit: null, verified: agrees(F, values[0].a) && agrees(F, second.a), ways: [] };
    }
  }
  writePath(notes, base);
  writePath(notes, other);
  notes.tell("שני מסלולים נותנים ערכים שונים, ולכן **אין גבול**.");
  return { notes, limit: null, verified: agrees(F, base) && agrees(F, other), ways: [] };
}

const COMPARE: Record<Proof["id"], string> = {
  direct: "", reduce: "",
  one: "קצר כשהפונקציה תלויה רק בביטוי אחד, כמו $x^2+y^2$ או $xy$.",
  known: "מתאים כשיש $\\sin$, $\\ln$ או $e$ של משהו ששואף לאפס.",
  sandwich: "בלי החלפת משתנים, אבל צריך לראות איזה אי־שוויון להשתמש בו. עובד גם כשהמכנה הוא $x^4+y^2$.",
  polar: "דרך קבועה, בלי ניחושים. עובדת טוב כשבמכנה כל החזקות שוות. צריך חסם שלא תלוי ב-$\\theta$.",
  bounded: "מתאים כשיש $\\sin$ או $\\cos$ של משהו שאין לו גבול.",
  infinite: "", sum: "מפרידים למחוברים ומחשבים כל אחד.",
};
const waysOf = (list: Proof[]): Way[] => list.map((p) => ({ title: p.title, steps: p.steps, verified: true, compare: COMPARE[p.id] || "דרך נוספת לאותו גבול." }));

const place = ({ point }: Problem) => `(${tex(point[0])},${tex(point[1])})`;
const said = (p: Problem) => `\\lim_{(x,y)\\to${place(p)}}${p.f.t === "bin" && /[+-]/.test(p.f.op) ? `\\left(${tex(p.f)}\\right)` : tex(p.f)}`;
/** x = a + u, when the point isn't the origin. */
function shift(p: Problem, notes: Notes) {
  if (p.names[0] === "x") return;
  const [u, v] = p.names;
  const back = (l: string, e: Expr, at: number) => (at === 0 ? l : `${l}${at > 0 ? "-" : "+"}${tex(constant(Math.abs(evaluate(e, {}))))}`);
  notes.say("מזיזים את הנקודה לראשית", `${u}=${back("x", p.point[0], p.at[0])},\\quad ${v}=${back("y", p.point[1], p.at[1])}\\quad\\Rightarrow\\quad f=${writer(p.names)(p.F)}`);
}

export function limitAt(p: Problem): Answer {
  const notes = new Notes();
  const question = `חשב את הגבול $${said(p)}$, או הראה שהוא לא קיים.`;
  if (Number.isFinite(strict(p.f, { x: p.at[0], y: p.at[1] }))) {
    const L = evaluate(p.f, { x: p.at[0], y: p.at[1] });
    notes.say("הפונקציה אלמנטרית ומוגדרת בנקודה, ולכן היא רציפה בה. מציבים", `${said(p)}=${valueTex(p)}`);
    return { question, steps: notes.steps, answer: valueTex(p), limit: L, verified: closes(p.F, L), ways: [] };
  }
  const R = lighter(p.f, { x: p.at[0], y: p.at[1] });
  if (R) {
    notes.say("מפרקים לגורמים ומצמצמים", `${tex(p.f)}=${tex(R)}`);
    const L = valueTex({ ...p, f: R });
    notes.say("הביטוי שנשאר רציף בנקודה. מציבים", `${said({ ...p, f: R })}=${L}`);
    const n = evaluate(R, { x: p.at[0], y: p.at[1] });
    return { question, steps: notes.steps, answer: L, limit: n, verified: closes(p.F, n), ways: [] };
  }
  shift(p, notes);
  const d = decide(p.F, p.names);
  return { question, steps: [...notes.steps, ...d.notes.steps], answer: d.limit === null ? "הגבול לא קיים" : numberTex(d.limit), limit: d.limit, verified: d.verified, ways: waysOf(d.ways) };
}
const valueTex = (p: Problem) => {
  const put = substitute(substitute(p.f, "x", p.point[0]), "y", p.point[1]);
  const e = exactly(put);
  return e ? tex(e) : numberTex(evaluate(put, {}));
};

/** A path that was typed: y = x², x = y², y = mx. */
export function alongPath(p: Problem, text: string): Answer {
  const sides = text.replace(/\s/g, "").split("=");
  if (sides.length !== 2 || !/^[xy]$/.test(sides[0])) throw new NoWay("כותבים את המסלול כך: $y=x^2$ או $x=y^2$");
  const [who, by] = sides as ["x" | "y", string];
  const v = who === "y" ? "x" : "y";
  const letter = /[mk]/.exec(by.replace(/\\[a-zA-Z]+/g, ""))?.[0] as "m" | "k" | undefined;
  const e = readSurface(letter ? by.replace(letter, "(1.37)") : by);
  if (parts(e, (x) => x.t === "var" && x.name === who).length) throw new NoWay(`בצד השני של $${who}=$ צריך ביטוי של $${v}$ בלבד`);
  const [a, b] = who === "y" ? p.at : [p.at[1], p.at[0]];
  if (Math.abs(evaluate(e, { [v]: a }) - b) > 1e-9) throw new NoWay(`המסלול צריך לעבור דרך הנקודה $${place(p)}$`);
  const notes = new Notes();
  const question = `מה הגבול של $f(x,y)=${tex(p.f)}$ ב-$${place(p)}$ לאורך המסלול $${tex(variable(who))}=${letter ? by : tex(e)}$?`;
  if (letter) {
    const m = /^([mk])(?:\\cdot)?([xy])(?:\^\{?(\d+)\}?)?$/.exec(by);
    if (!m || m[2] !== v || p.names[0] !== "x") throw new NoWay("עם אות אפשר לכתוב $y=mx$ או $y=kx^2$, בנקודה $(0,0)$");
    const n = Number(m[3] ?? 1);
    const path = monomialPath(who === "y" ? n : 1 / n, letter, p.names)!;
    const got = along(p.F, path);
    if (!got) throw new NoWay("הגבול לאורך המסלול הזה לא הוכרע");
    writePath(notes, got);
    const free = typeof got.limit === "object";
    notes.tell(free ? `הגבול תלוי ב-$${letter}$: מסלולים שונים נותנים ערכים שונים, ולכן לפונקציה **אין גבול** בנקודה.` : `זה הגבול לכל $${letter}$ (שאינו מאפס את המכנה). זה עדיין **לא מוכיח** שיש גבול.`);
    return { question, steps: notes.steps, answer: limitTex(got.limit), limit: typeof got.limit === "number" ? got.limit : null, verified: true, ways: [] };
  }
  const f = tidy(fold(substitute(p.f, who, e)));
  notes.say("מציבים את המסלול בפונקציה", `f\\left(${who === "y" ? `${v},${tex(e)}` : `${tex(e)},${v}`}\\right)=${tex(f)}`);
  if (!hasVariable(f)) {
    const L = evaluate(f, {});
    notes.tell("הפונקציה קבועה לאורך המסלול.");
    return { question, steps: notes.steps, answer: tex(f), limit: L, verified: true, ways: [] };
  }
  const got = solveLimit({ f, v, to: constant(a), side: null });
  notes.steps.push(...got.steps);
  const none = got.answer === "הגבול לא קיים";
  return { question, steps: notes.steps, answer: got.answer, limit: none ? null : answered(got.answer), verified: got.verified, ways: [] };
}

// ---------- continuity ----------

const written = (p: Problem) => (p.value ? `f(x,y)=\\begin{cases}${tex(p.f)}&(x,y)\\ne${place(p)}\\\\${tex(p.value)}&(x,y)=${place(p)}\\end{cases}` : `f(x,y)=${tex(p.f)}`);

export function continuity(p: Problem): Answer {
  const own = strict(p.f, { x: p.at[0], y: p.at[1] });
  const search = p.value?.t === "var" ? p.value.name : null;
  const given = p.value && !search ? evaluate(p.value, {}) : null;
  const question = search ? `נתונה $${written(p)}$. לאיזה ערך של $${search}$ הפונקציה רציפה ב-$${place(p)}$?` : `האם הפונקציה $${written(p)}$ רציפה ב-$${place(p)}$?`;
  const got = limitAt(p);
  const notes = new Notes();
  notes.tell(`$f$ רציפה ב-$${place(p)}$ אם יש לה שם גבול, והוא שווה לערך $f${place(p)}$.`);
  notes.steps.push(...got.steps);
  const end = (answer: string): Answer => ({ ...got, question, steps: notes.steps, answer });
  if (got.limit === null || !Number.isFinite(got.limit)) {
    notes.tell(`אין גבול סופי, ולכן $f$ **לא רציפה** ב-$${place(p)}$${search || given === null ? ", ואין ערך שיתקן את זה" : ". גם ערך אחר בנקודה לא היה מתקן את זה"}.`);
    return end(search ? `אין ערך של $${search}$ שעבורו הפונקציה רציפה` : "לא רציפה");
  }
  const L = got.answer;
  if (search) {
    notes.say("הערך צריך להיות שווה לגבול", `${search}=${L}`);
    return end(`${search}=${L}`);
  }
  const value = given ?? (Number.isFinite(own) ? own : null);
  if (value === null) {
    notes.tell(`$f$ לא מוגדרת ב-$${place(p)}$, ולכן היא לא רציפה בה. הגבול קיים, ולכן אפשר **להשלים** אותה לפונקציה רציפה:`);
    notes.say("מגדירים", `f${place(p)}=${L}`);
    return end(`לא מוגדרת בנקודה. רציפה אם מגדירים $f${place(p)}=${L}$`);
  }
  const ok = Math.abs(value - got.limit) < 1e-9 * (1 + Math.abs(value));
  notes.say("משווים את הגבול לערך", `${lim(p.names, "f").replace("(0,0)", place(p)).replace(`(${p.names.join(",")})`, "(x,y)")}=${L}${ok ? "=" : "\\ne "}f${place(p)}${ok ? "" : `=${numberTex(value)}`}`);
  if (!ok) notes.tell(`הגבול קיים אבל שונה מהערך. אם משנים את הערך ל-$${L}$, הפונקציה רציפה.`);
  return end(ok ? "רציפה" : "לא רציפה");
}

// ---------- differentiability ----------

/** (F − c − Ax − By)/√(x² + y²), over one denominator when F is a quotient of polynomials. */
export function errorOf(F: Expr, c: number, A: number, B: number): Expr {
  const flat = [{ c, i: 0, j: 0 }, { c: A, i: 1, j: 0 }, { c: B, i: 0, j: 1 }].filter((m) => m.c);
  const r2 = [{ c: 1, i: 2, j: 0 }, { c: 1, i: 0, j: 2 }];
  if (flat.length && !toProduct(F)) {
    // 1 + 2x + g, where 1 + 2x is the linear part
    const rest = tidy(bin("-", F, fromTerms(flat)));
    if (toProduct(rest)) return errorOf(rest, 0, 0, 0);
  }
  const q = toProduct(F);
  const down = q?.items.filter((i) => i.power < 0) ?? [];
  if (q && flat.length && down.every((i) => Number.isInteger(i.power) && !i.abs) && q.items.every((i) => Number.isInteger(i.power) && !i.abs)) {
    let [top, under] = [[{ c: q.c, i: 0, j: 0 }], [{ c: 1, i: 0, j: 0 }]];
    for (const i of q.items) for (let k = 0; k < Math.abs(i.power); k++) if (i.power > 0) top = times(top, i.p); else under = times(under, i.p);
    top = plus(top, times(flat, under), -1);
    if (!top.length) return num(0);
    const single = down.length === 1 && down[0].power === -1 && same(fromTerms(down[0].p), fromTerms(r2));
    // −h k² over the root, with the sign outside
    const sign = top.every((m) => m.c < 0) ? -1 : 1;
    top = top.map((m) => ({ ...m, c: sign * m.c }));
    return productExpr({ c: sign, items: [{ p: top, power: 1, abs: false }, ...(single ? [{ p: r2, power: -1.5, abs: false }] : [...down, { p: r2, power: -0.5, abs: false }])] });
  }
  const root = call("sqrt", fromTerms(r2));
  if (!flat.length) return q ? productExpr({ c: q.c, items: joined([...q.items, { p: r2, power: -0.5, abs: false }]) }) : bin("/", F, root);
  return bin("/", bin("-", F, fromTerms(flat)), root);
}
const joined = (items: NonNullable<ReturnType<typeof toProduct>>["items"]) => {
  const out: typeof items = [];
  for (const i of items) {
    const old = out.find((o) => !o.abs && !i.abs && same(fromTerms(o.p), fromTerms(i.p)));
    if (old) old.power += i.power; else out.push({ ...i });
  }
  return out.filter((i) => Math.abs(i.power) > 1e-12);
};

export function differentiable(p: Problem): Answer {
  const own = strict(p.f, { x: p.at[0], y: p.at[1] });
  if (p.value?.t === "var") throw new NoWay("כאן צריך מספר בתור הערך בנקודה");
  const c = p.value ? evaluate(p.value, {}) : own;
  if (!Number.isFinite(c)) throw new NoWay(`הפונקציה לא מוגדרת ב-$${place(p)}$. צריך לכתוב את הערך שלה בנקודה`);
  const question = `האם הפונקציה $${written(p)}$ דיפרנציאבילית ב-$${place(p)}$?`;
  const notes = new Notes();
  const done = (answer: string, verified = true): Answer => ({ question, steps: notes.steps, answer, verified, limit: null, ways: [] });
  const [a, b] = p.point.map(tex);
  // an elementary function with partial derivatives that are defined at the point
  if (Number.isFinite(own) && (!p.value || Math.abs(c - own) < 1e-12)) {
    const [fx, fy] = [partial(p.f, "x"), partial(p.f, "y")];
    const [A, B] = [fx, fy].map((d) => strict(d, { x: p.at[0], y: p.at[1] }));
    if (Number.isFinite(A) && Number.isFinite(B)) {
      notes.say("הנגזרות החלקיות", `f_x=${tex(fx)},\\qquad f_y=${tex(fy)}`);
      notes.tell(`שתיהן מוגדרות ורציפות בסביבת $${place(p)}$, ולכן לפי המשפט $f$ **דיפרנציאבילית** שם.`);
      const at = (d: Expr, v: number) => { const e = exactly(substitute(substitute(d, "x", p.point[0]), "y", p.point[1])); return e ? tex(e) : numberTex(v); };
      notes.say("הערכים בנקודה", `f_x${place(p)}=${at(fx, A)},\\qquad f_y${place(p)}=${at(fy, B)}`);
      return done("דיפרנציאבילית");
    }
  }
  const names: [string, string] = ["h", "k"];
  const w = writer(names);
  notes.tell("**שלב 1: הנגזרות החלקיות לפי ההגדרה**");
  const slopes: number[] = [];
  for (const [i, v] of (["x", "y"] as const).entries()) {
    const letter = names[i];
    const g = tidy(shortened(substitute(i ? substitute(p.F, "x", num(0)) : substitute(p.F, "y", num(0)), v, variable(letter))));
    const change = i ? `f(${a},${b === "0" ? letter : `${b}+${letter}`})` : `f(${a === "0" ? letter : `${a}+${letter}`},${b})`;
    const flat = [0.3, 0.07, -0.2].every((t) => Math.abs(evaluate(g, { [letter]: t }) - c) < 1e-12);
    const q = flat ? num(0) : tidy(bin("/", bin("-", g, constant(c)), variable(letter)));
    const g0 = `${flat ? numberTex(c) : tex(g)}`;
    const top = c === 0 ? g0 : `${g0}${c < 0 ? "+" : "-"}${numberTex(Math.abs(c))}`;
    const start = `f_${v}${place(p)}=\\lim_{${letter}\\to0}\\frac{${change}-f${place(p)}}{${letter}}`;
    const quotient = flat ? "\\frac{0}{" + letter + "}" : `\\frac{${top}}{${letter}}`;
    if (flat) { notes.say(`לפי $${v}$`, `${start}=\\lim_{${letter}\\to0}${quotient}=0`); slopes.push(0); continue; }
    notes.say(`לפי $${v}$`, `${start}=\\lim_{${letter}\\to0}${quotient}`);
    const got = solveLimit({ f: q, v: letter, to: num(0), side: null });
    const infinite = got.answer.includes("infty");
    if (got.answer === "הגבול לא קיים" || infinite) {
      if (hasVariable(q)) notes.steps.push(...got.steps);
      notes.tell(`$f_${v}${place(p)}$ לא קיימת, ולכן $f$ **לא דיפרנציאבילית** ב-$${place(p)}$.`);
      return done("לא דיפרנציאבילית", got.verified);
    }
    const value = hasVariable(q) ? answered(got.answer) : evaluate(q, {});
    if (hasVariable(q)) notes.steps.push(...got.steps);
    notes.say("לכן", `f_${v}${place(p)}=${numberTex(value)}`);
    slopes.push(value);
  }
  const [A, B] = slopes;
  notes.tell("**שלב 2: האם השגיאה של הקירוב הלינארי קטנה מספיק**");
  const linear = [...(c ? [numberTex(c)] : []), ...(A ? [w(scaledVar(A, "x"))] : []), ...(B ? [w(scaledVar(B, "y"))] : [])];
  const E = errorOf(p.F, c, A, B);
  notes.say("לפי ההגדרה, $f$ דיפרנציאבילית אם הגבול הזה הוא $0$", `\\lim_{(h,k)\\to(0,0)}\\frac{f(${a === "0" ? "h" : `${a}+h`},${b === "0" ? "k" : `${b}+k`})-f${place(p)}-f_x${place(p)}\\,h-f_y${place(p)}\\,k}{\\sqrt{h^2+k^2}}`);
  notes.say("מציבים", `\\frac{${w(p.F)}${linear.map((t) => (t.startsWith("-") ? `+${t.slice(1)}` : `-${t}`)).join("")}}{\\sqrt{h^2+k^2}}${hasVariable(E) ? `=${w(E)}` : "=0"}`);
  if (!hasVariable(E)) {
    notes.tell("הביטוי שווה לאפס בכל מקום, ולכן $f$ **דיפרנציאבילית**.");
    return done("דיפרנציאבילית");
  }
  notes.tell("זה גבול של שני משתנים. נסמן את הביטוי ב-$E(h,k)$ ונבדוק אותו:");
  const d = decide(E, names);
  notes.steps.push(...d.notes.steps.map((s) => ({ ...s, latex: s.latex?.replace(/(?<![\\a-zA-Z])f(?=[\\=\-,}]|\\right|$)/g, "E") })));
  const yes = d.limit === 0;
  notes.tell(yes ? `הגבול הוא $0$, ולכן $f$ **דיפרנציאבילית** ב-$${place(p)}$.` : `הגבול ${d.limit === null ? "לא קיים" : "אינו $0$"}, ולכן $f$ **לא דיפרנציאבילית** ב-$${place(p)}$, למרות שהנגזרות החלקיות קיימות.`);
  return { ...done(yes ? "דיפרנציאבילית" : "לא דיפרנציאבילית", d.verified), ways: yes ? waysOf(d.ways).map((x) => ({ ...x, compare: `לגבול של השלב השני. ${x.compare}` })) : [] };
}
/** h³/h² is h. */
const shortened = (e: Expr) => { const f = fold(e); const p = product(f); return !hasVariable(f) || isLongSum(f) || !same(p, f) ? f : p; };
const isLongSum = (e: Expr) => e.t === "bin" && /[+-]/.test(e.op);
const scaledVar = (c: number, v: string) => tidy(bin("*", constant(c), variable(v)));
