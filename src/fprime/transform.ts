import { hasVariable } from "../analysis/poly";
import { limitOf } from "../analysis/asymptotic";
import { bin, evaluate, substitute, variable, type Expr } from "../investigate/expr";
import { typed } from "../letters/cases";
import type { Step } from "../linalg/answers";
import { COLORS, type Skeleton } from "../probability/shapes";
import { Notes, NoWay, tex } from "../steps/common";
import { derivativeOf, tidyDerivative } from "../steps/derivative";
import { conditions, edges } from "../steps/equation";
import { sortRoots, type Root } from "../steps/sets";
import { readFun, rootAt, valueAt, zerosOf } from "../study/base";
import { drawSketch, windowOf } from "../study/sketch";
import { listOf, pointsOf, smooth } from "./shape";

/** g(x) = k·f(mx + p) + c: where every special point of f goes. f is a formula, or only its special points. */
export interface MoveAsk { way: "formula" | "points"; formula: string; max: string; min: string; bends: string; /** 4 units: no points of inflection. */ noBends?: boolean; zeros: string; verticals: string; levels: string; g: string }
interface Point { x: Root; y: Root }
export interface Moved {
  question: string; steps: Step[]; verified: boolean; sketch: Skeleton[]; answer: string;
  points: { kind: "max" | "min" | "bend" | "zero"; from: [number, number]; to: [number, number]; now: "max" | "min" | "bend" | "zero" | "point" }[];
}
const NAMES = { max: "מקסימום", min: "מינימום", bend: "פיתול", zero: "חיתוך עם ציר x", point: "נקודה על הגרף" };
const pt = (x: Root, y: Root) => `\\left(${tex(x.expr)},\\ ${tex(y.expr)}\\right)`;

/** "2f(x-3)+1" → k, m, p, c */
export function readMove(raw: string): { k: number; m: number; p: number; c: number; arg: Expr; latex: string } {
  const s = raw.trim().replace(/\\left|\\right|\\cdot|\s/g, "").replace(/^[a-zA-Z](\(x\))?=/, "").replace(/−/g, "-");
  const i = s.indexOf("f(");
  if (i < 0 || s.indexOf("f(", i + 1) >= 0) throw new NoWay("כותבים את הפונקציה החדשה בעזרת f, למשל 2f(x-3)+1 או f(2x)");
  let depth = 0;
  let end = -1;
  for (let j = i + 1; j < s.length; j++) { if (s[j] === "(") depth++; if (s[j] === ")" && --depth === 0) { end = j; break; } }
  if (end < 0) throw new NoWay("חסר סוגר בביטוי של הפונקציה החדשה");
  let before = s.slice(0, i).replace(/\*$/, "");
  const [inside, after] = [s.slice(i + 2, end), s.slice(end + 1)];
  // 3 - 2f(x): the number may stand first
  let front = "";
  depth = 0;
  for (let j = before.length - 1; j > 0; j--) {
    if (")}".includes(before[j])) depth++;
    if ("({".includes(before[j])) depth--;
    if (!depth && "+-".includes(before[j]) && !"*/^".includes(before[j - 1])) { [front, before] = [before.slice(0, j), before.slice(j)]; break; }
  }
  const constantOf = (t: string, what: string) => { const e = typed(t, what); if (hasVariable(e)) throw new NoWay(`${what} צריך להיות מספר`); return evaluate(e, {}); };
  const k = before === "" || before === "+" ? 1 : before === "-" ? -1 : constantOf(before, "המקדם של f");
  if (after && !/^[+-]/.test(after)) throw new NoWay("אחרי f(...) אפשר להוסיף או להחסיר מספר, למשל f(x)+3");
  const c = (after ? constantOf(after, "המספר שמוסיפים") : 0) + (front ? constantOf(front, "המספר שמוסיפים") : 0);
  const arg = typed(inside, "מה שבתוך f");
  const at = (x: number) => evaluate(arg, { x });
  const [p, m] = [at(0), at(1) - at(0)];
  if (![2, -3, 5.5].every((x) => Math.abs(at(x) - (m * x + p)) < 1e-9)) throw new NoWay("בתוך f צריך להיות ביטוי ממעלה ראשונה, למשל x-3 או 2x");
  if (Math.abs(m) < 1e-12 || Math.abs(k) < 1e-12) throw new NoWay("הפונקציה החדשה קבועה");
  const w = (v: number) => tex(rootAt(v).expr);
  const head = Math.abs(k - 1) < 1e-12 ? "" : Math.abs(k + 1) < 1e-12 ? "-" : w(k);
  return { k, m, p, c, arg, latex: `${head}f\\left(${tex(arg)}\\right)${c ? (c > 0 ? `+${w(c)}` : w(c)) : ""}` };
}

export function move(ask: MoveAsk): Moved {
  const { k, m, p, c, arg, latex } = readMove(ask.g);
  const notes = new Notes();
  const w = (v: number) => tex(rootAt(v).expr);
  let given: { max: Point[]; min: Point[]; bend: Point[]; zero: Point[] };
  let verticals: Root[];
  let levels: Root[];
  let f: (x: number) => number;
  let shown = "";
  let formula: Expr | null = null;
  if (ask.way === "formula") {
    const fun = readFun(ask.formula);
    const { v } = fun;
    formula = v === "x" ? fun.f : substitute(fun.f, v, variable("x"));
    shown = `$\\displaystyle f(x)=${tex(formula)}$`;
    f = (x) => (fun.defined(x) ? fun.value(x) : NaN);
    const d1 = tidyDerivative(derivativeOf(fun.f, v), v);
    const turns = (e: Expr, d: (x: number) => number) => (hasVariable(e) ? zerosOf(e, fun, new Notes()).roots : []).filter((r) => fun.defined(r.value)).map((x) => { const h = 1e-4 * (1 + Math.abs(x.value)); return { x, l: Math.sign(d(x.value - h)), r: Math.sign(d(x.value + h)) }; });
    const s1 = turns(d1, (x) => evaluate(d1, { [v]: x }));
    const d2 = tidyDerivative(derivativeOf(d1, v), v);
    const s2 = turns(d2, (x) => evaluate(d2, { [v]: x }));
    const make = (x: Root): Point => ({ x, y: valueAt(fun.f, v, x) });
    given = {
      max: s1.filter((t) => t.l > 0 && t.r < 0).map((t) => make(t.x)), min: s1.filter((t) => t.l < 0 && t.r > 0).map((t) => make(t.x)), bend: ask.noBends ? [] : s2.filter((t) => t.l * t.r < 0).map((t) => make(t.x)),
      zero: zerosOf(fun.f, fun, new Notes()).roots.filter((r) => fun.defined(r.value)).map((x) => ({ x, y: rootAt(0) })),
    };
    verticals = (edges(conditions(fun.f), v) ?? []).filter((r) => [1, -1].some((s) => Math.abs(fun.value(r.value + s * 1e-9)) > 1e3 || fun.value(r.value + s * 1e-9) < -15));
    levels = sortRoots(([1, -1] as const).flatMap((s) => { try { const y = limitOf(fun.f, v, { at: s * Infinity, side: s }); return typeof y === "number" && Number.isFinite(y) ? [rootAt(y)] : []; } catch { return []; } }));
  } else {
    given = { max: pointsOf(ask.max, "נקודות המקסימום"), min: pointsOf(ask.min, "נקודות המינימום"), bend: ask.noBends ? [] : pointsOf(ask.bends, "נקודות הפיתול"), zero: listOf(ask.zeros, "נקודות החיתוך").map((x) => ({ x, y: rootAt(0) })) };
    verticals = listOf(ask.verticals, "האסימפטוטות האנכיות");
    levels = listOf(ask.levels, "האסימפטוטות האופקיות");
    const nodes = [...given.max.map((q) => ({ x: q.x.value, y: q.y.value, flat: true })), ...given.min.map((q) => ({ x: q.x.value, y: q.y.value, flat: true })), ...given.bend.map((q) => ({ x: q.x.value, y: q.y.value })), ...given.zero.map((q) => ({ x: q.x.value, y: 0 }))].sort((a, b) => a.x - b.x).filter((q, i, all) => !i || q.x - all[i - 1].x > 1e-9);
    f = nodes.length > 1 && !verticals.length ? ends(nodes) : () => NaN;
    const say = [["מקסימום", given.max], ["מינימום", given.min], ["פיתול", given.bend]].filter(([, l]) => (l as Point[]).length).map(([word, l]) => `נקודות ${word}: ${(l as Point[]).map((q) => `$${pt(q.x, q.y)}$`).join(", ")}`);
    if (given.zero.length) say.push(`חיתוך עם ציר $x$: $x=${given.zero.map((q) => tex(q.x.expr)).join(",\\ ")}$`);
    if (verticals.length) say.push(`אסימפטוטות אנכיות: $${verticals.map((q) => `x=${tex(q.expr)}`).join(",\\ ")}$`);
    if (levels.length) say.push(`אסימפטוטות אופקיות: $${levels.map((q) => `y=${tex(q.expr)}`).join(",\\ ")}$`);
    if (!say.length) throw new NoWay("צריך לכתוב לפחות נקודה אחת או אסימפטוטה אחת של f");
    shown = `פונקציה $f(x)$ שהגרף שלה מקיים: ${say.join("; ")}`;
  }

  // ---------- what is done to the graph, in the order in which it is done ----------
  const abs = Math.abs(m);
  const one = (v: number) => Math.abs(v - 1) < 1e-12;
  notes.tell(`משווים את $g(x)=${latex}$ ל-$f(x)$. מה שבתוך הסוגריים משנה את $x$, ומה שמחוץ להם משנה את $y$.`);
  if (one(m) && p) notes.tell(`$x${p > 0 ? "+" : "-"}${w(Math.abs(p))}$ בתוך הסוגריים: הגרף זז **${units(Math.abs(p))} ${p > 0 ? "שמאלה" : "ימינה"}** (הפוך מהסימן).`);
  if (!one(m)) {
    if (!one(abs)) notes.tell(`$${m < 0 ? "-" : ""}${w(abs)}x$ בתוך הסוגריים: הגרף ${abs > 1 ? `**מתכווץ** לרוחב פי $${w(abs)}$` : `**נמתח** לרוחב פי $${w(1 / abs)}$`}.`);
    if (m < 0) notes.tell("המקדם של $x$ שלילי: הגרף **משתקף ביחס לציר $y$**.");
    if (p) notes.tell(`בגלל המספר שבתוך הסוגריים יש גם הזזה. הכי בטוח לפתור לכל נקודה את המשוואה $${tex(arg)}=x_0$.`);
  }
  if (!one(Math.abs(k))) notes.tell(`הכפל ב-$${w(Math.abs(k))}$ מחוץ לסוגריים: כל ערך $y$ ${Math.abs(k) > 1 ? "**גדל**" : "**קטן**"} פי $${w(Math.abs(k) > 1 ? Math.abs(k) : 1 / Math.abs(k))}$.`);
  if (k < 0) notes.tell("המינוס מחוץ לסוגריים: הגרף **משתקף ביחס לציר $x$**, ולכן מקסימום הופך למינימום ולהפך.");
  if (c) notes.tell(`$${c > 0 ? "+" : ""}${w(c)}$ בסוף: הגרף זז **${units(Math.abs(c))} ${c > 0 ? "למעלה" : "למטה"}**.`);
  const X = (x: Root) => rootAt((x.value - p) / m);
  const Yv = (y: Root) => rootAt(k * y.value + c);
  notes.aside("לכל נקודה: פותרים מה צריך להיות $x$, ומחשבים את $y$ החדש", `\\left(x_0,\\ y_0\\right)\\ \\to\\ \\left(${rule()},\\ ${ruleY()}\\right)`);

  const out: Moved["points"] = [];
  for (const kind of ["max", "min", "bend", "zero"] as const) for (const q of given[kind]) {
    const [x, y] = [X(q.x), Yv(q.y)];
    const now = kind === "zero" ? (Math.abs(y.value) < 1e-10 ? "zero" : "point") : kind === "bend" ? "bend" : k > 0 ? kind : kind === "max" ? "min" : "max";
    out.push({ kind, from: [q.x.value, q.y.value], to: [x.value, y.value], now });
    notes.aside(kind === "zero" && now === "point" ? "נקודת חיתוך עם ציר $x$ של $f$ כבר לא על הציר" : `${NAMES[kind]}${now !== kind ? ` → ${NAMES[now]}` : ""}`, `${pt(q.x, q.y)}\\ \\to\\ ${pt(x, y)}`);
  }
  for (const v of verticals) notes.aside("אסימפטוטה אנכית: רק מה שבתוך הסוגריים משפיע", `x=${tex(v.expr)}\\ \\to\\ x=${tex(X(v).expr)}`);
  for (const y of levels) notes.aside("אסימפטוטה אופקית: רק מה שמחוץ לסוגריים משפיע", `y=${tex(y.expr)}\\ \\to\\ y=${tex(Yv(y).expr)}`);
  if (c && given.zero.length) notes.aside("נקודות החיתוך של $g$ עם ציר $x$ הן הנקודות שבהן", `f\\left(${tex(arg)}\\right)=${w(-c / k)}`);
  notes.aside("והנגזרת: כלל השרשרת", `g'(x)=${one(k * m) ? "" : Math.abs(k * m + 1) < 1e-12 ? "-" : w(k * m)}f'\\left(${tex(arg)}\\right)`);
  if (formula) notes.aside("הפונקציה עצמה", `g(x)=${tex(assembled(formula))}`);

  // ---------- both graphs ----------
  const g = (x: number) => k * f(m * x + p) + c;
  const drawable = [0.1, 0.5, 1, 2, -1].some((x) => Number.isFinite(f(x)));
  const label = (x: number, y: number) => `(${short(x)}, ${short(y)})`;
  const shape = {
    curves: drawable ? [{ f, color: COLORS.grid, dashed: true, name: "f" }, { f: g, color: COLORS.sets[0], name: "g" }] : [],
    points: out.flatMap((q) => [
      { x: q.from[0], y: q.from[1], color: COLORS.grid },
      ...(q.now === "point" ? [] : [{ x: q.to[0], y: q.to[1], color: q.now === "bend" ? COLORS.sets[2] : COLORS.sets[1], label: q.now === "zero" ? undefined : label(q.to[0], q.to[1]), below: q.now === "min" }]),
    ]),
    verticals: verticals.map((v) => X(v).value), levels: levels.map((y) => Yv(y).value),
  };
  const verified = !drawable || out.every((q) => {
    if (Math.abs(g(q.to[0]) - q.to[1]) > 1e-6 * (1 + Math.abs(q.to[1]))) return false;
    if (q.now !== "max" && q.now !== "min") return true;
    const h = 1e-3 / Math.abs(m);
    const near = [g(q.to[0] - h), g(q.to[0] + h)];
    return near.every((y) => !Number.isFinite(y) || (q.now === "max" ? y <= q.to[1] + 1e-9 : y >= q.to[1] - 1e-9));
  });
  const answer = out.filter((q) => q.now === "max" || q.now === "min").map((q) => `\\${q.now}${pt(rootAt(q.to[0]), rootAt(q.to[1]))}`).join(",\\ ");
  return {
    question: `נתונה ${shown}.\nהפונקציה $g$ מוגדרת על ידי $g(x)=${latex}$.\nמצא את נקודות הקיצון של $g$ וקבע את סוגן${given.bend.length ? ", את נקודות הפיתול" : ""}${verticals.length + levels.length ? ", ואת האסימפטוטות" : ""}, ושרטט את הגרף שלה.`,
    steps: notes.steps, verified, answer, points: out, sketch: drawSketch({ ...shape, box: windowOf(shape) }),
  };

  function units(v: number) { return Math.abs(v - 1) < 1e-12 ? "יחידה אחת" : `$${w(v)}$ יחידות`; }
  function rule() {
    const top = p ? `x_0${p > 0 ? "-" : "+"}${w(Math.abs(p))}` : "x_0";
    return one(m) ? top : Math.abs(m + 1) < 1e-12 ? (p ? `-\\left(${top}\\right)` : "-x_0") : `\\frac{${top}}{${w(m)}}`;
  }
  function ruleY() { return `${one(k) ? "" : Math.abs(k + 1) < 1e-12 ? "-" : w(k)}y_0${c ? (c > 0 ? `+${w(c)}` : w(c)) : ""}`; }
  function assembled(e: Expr): Expr {
    const inside = one(m) && !p ? e : substitute(e, "x", arg);
    const times = one(k) ? inside : Math.abs(k + 1) < 1e-12 ? ({ t: "neg", a: inside } as Expr) : bin("*", rootAt(k).expr, inside);
    return c ? bin(c > 0 ? "+" : "-", times, rootAt(Math.abs(c)).expr) : times;
  }
}
const short = (v: number) => String(Number(v.toFixed(2))).replace("-", "−");
/** The graph goes on after its last points: down from a maximum, and up from a minimum. */
function ends(nodes: { x: number; y: number; flat?: boolean }[]): (x: number) => number {
  const span = nodes[nodes.length - 1].x - nodes[0].x;
  const tall = Math.max(...nodes.map((q) => q.y)) - Math.min(...nodes.map((q) => q.y)) || 1;
  const [a, b] = [nodes[0], nodes[nodes.length - 1]];
  const list = [...nodes];
  if (a.flat) list.unshift({ x: a.x - span * 0.35, y: a.y - Math.sign(a.y - nodes[1].y) * tall * 0.5 });
  if (b.flat) list.push({ x: b.x + span * 0.35, y: b.y - Math.sign(b.y - nodes[nodes.length - 2].y) * tall * 0.5 });
  return smooth(list);
}
