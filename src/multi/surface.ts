import { constant, hasVariable, scaled, termsOf, total } from "../analysis/poly";
import { simplify } from "../analysis/simplify";
import { bin, evaluate, num, substitute, variable, type Env, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { isLong, Notes, NoWay, rounded } from "../steps/common";
import { evenSign, flat, isNothing, partial, tex, tidy } from "./common";
import { pointTex, solvePoints, type Point } from "./pair";

/** Partial derivatives, the tangent plane, critical points and Lagrange multipliers, as they are written on a board. */

export interface Solution {
  steps: Step[];
  verified: boolean;
  note?: string;
}
/** "= 2" or "≈ 0.3127" */
const is = (v: number) => {
  const t = tex(constant(v));
  return isLong(t) ? `\\approx ${rounded(t)}` : `=${t}`;
};
const val = (v: number) => rounded(tex(constant(v)));
/** In a table, where there is no "=" before the number. */
const cell = (v: number) => `${isLong(tex(constant(v))) ? "\\approx " : ""}${val(v)}`;
const vector = (es: readonly Expr[]) => `\\left(${es.map(tex).join(",\\ ")}\\right)`;
const signed = (es: readonly Expr[]) => tex(total(es));

// ---------- partial derivatives ----------

export function partialSteps(f: Expr, vars: readonly string[], second: boolean): Solution {
  const notes = new Notes();
  const args = vars.join(",");
  const others = (v: string) => vars.filter((w) => w !== v).map((w) => `$${w}$`).join(" ו-");
  notes.say("הפונקציה", `f(${args})=${tex(f)}`);
  const first = vars.map((v) => partial(f, v));
  vars.forEach((v, i) => notes.say(`גוזרים לפי $${v}$, ומתייחסים אל ${others(v)} כאל ${vars.length > 2 ? "קבועים" : "קבוע"}`, `f_${v}=\\frac{\\partial f}{\\partial ${v}}=${tex(first[i])}`));
  notes.say("הגרדיאנט הוא וקטור הנגזרות החלקיות", `\\nabla f=${vector(first)}`);
  let good = vars.every((v, i) => checks(f, v, first[i]));
  if (second) {
    vars.forEach((v, i) => notes.say(`גוזרים את $f_${v}$ שוב לפי $${v}$`, `f_{${v}${v}}=${tex(partial(first[i], v))}`));
    vars.forEach((v, i) => vars.slice(i + 1).forEach((w, k) => {
      const [a, b] = [partial(first[i], w), partial(first[i + 1 + k], v)];
      good &&= isNothing(bin("-", a, b));
      notes.say(`הנגזרת המעורבת: גוזרים את $f_${v}$ לפי $${w}$. הנגזרות רציפות, ולכן הסדר לא משנה`, `f_{${v}${w}}=f_{${w}${v}}=${tex(a)}`);
    }));
  }
  return { steps: notes.steps, verified: good };
}
/** The difference quotient, at a few points. */
export function checks(f: Expr, v: string, d: Expr): boolean {
  let good = 0;
  for (const [x, y, z] of [[0.7, 1.3, 0.9], [1.9, 0.4, 2.2], [-0.8, 1.7, 1.1], [1.2, -0.65, 0.45], [0.3, 0.2, 0.4]]) {
    const env: Env = { x, y, z, w: z, t: x, u: x, v: y };
    const h = 1e-5;
    const q = (evaluate(f, { ...env, [v]: env[v] + h }) - evaluate(f, { ...env, [v]: env[v] - h })) / (2 * h);
    if (!Number.isFinite(q)) continue;
    if (Math.abs(q - evaluate(d, env)) > 1e-4 * (1 + Math.abs(q))) return false;
    good++;
  }
  return good > 0;
}

/** At a point: the value, the gradient, the tangent plane, and the derivative in a direction. */
export function pointSteps(f: Expr, vars: readonly string[], at: readonly number[], direction: readonly number[] | null): Solution {
  const notes = new Notes();
  const env: Env = Object.fromEntries(vars.map((v, i) => [v, at[i]]));
  const P = `(${at.map(val).join(",")})`;
  const f0 = evaluate(f, env);
  if (!Number.isFinite(f0)) throw new NoWay("הפונקציה לא מוגדרת בנקודה הזאת");
  const first = vars.map((v) => partial(f, v));
  const g = first.map((d) => evaluate(d, env));
  if (!g.every(Number.isFinite)) throw new NoWay("הנגזרות החלקיות לא קיימות בנקודה הזאת");
  notes.say("הערך בנקודה", `f${P}${is(f0)}`);
  vars.forEach((v, i) => notes.say(`הנגזרת לפי $${v}$, ומציבים את הנקודה`, `f_${v}=${tex(first[i])}\\ \\Rightarrow\\ f_${v}${P}${is(g[i])}`));
  const grad = `\\left(${g.map(val).join(",\\ ")}\\right)`;
  notes.say("הגרדיאנט בנקודה", `\\nabla f${P}=${grad}`);
  const shifted = vars.map((v, i) => tidyShift(v, at[i]));
  const terms = g.map((c, i) => (Math.abs(c) < 1e-12 ? null : `${c < 0 ? "-" : "+"}${Math.abs(Math.abs(c) - 1) < 1e-12 ? "" : val(Math.abs(c))}${at[i] ? `\\left(${shifted[i]}\\right)` : shifted[i]}`)).filter(Boolean).join("");
  if (vars.length === 2) {
    notes.say("המישור המשיק: $z=f(a,b)+f_x(a,b)(x-a)+f_y(a,b)(y-b)$", `z=${val(f0)}${terms}`);
    const plane = flat(total([constant(f0), ...vars.map((v, i) => scaled(g[i], bin("-", variable(v), constant(at[i]))))]));
    if (!isLong(tex(plane))) notes.say("פותחים סוגריים", `z=${tex(numberLast(plane))}`);
    notes.say("וקטור נורמל למשטח", `\\underline n=\\left(${val(g[0])},\\ ${val(g[1])},\\ -1\\right)`);
  } else if (g.some((c) => Math.abs(c) > 1e-12)) {
    notes.say(`הגרדיאנט מאונך למשטח הרמה $f(x,y,z)=${val(f0)}$ שעובר בנקודה. המישור המשיק לו`, `${terms.replace(/^\+/, "")}=0`);
    const all = vars.map((v, i) => scaled(g[i], variable(v)));
    notes.say("פותחים סוגריים", `${rounded(signed(all))}=${val(g.reduce((s, c, i) => s + c * at[i], 0))}`);
  }
  const size = Math.hypot(...g);
  if (direction) {
    const n2 = direction.reduce((s, c) => s + c * c, 0);
    if (!n2) throw new NoWay("וקטור הכיוון לא יכול להיות וקטור האפס");
    const D = g.reduce((s, c, i) => s + c * direction[i], 0) / Math.sqrt(n2);
    const unit = Math.abs(n2 - 1) < 1e-12;
    const v = `\\left(${direction.map(val).join(",\\ ")}\\right)`;
    if (!unit) notes.say("מנרמלים את וקטור הכיוון", `\\left|\\underline v\\right|${is(Math.sqrt(n2))},\\quad \\underline u=\\frac{1}{${val(Math.sqrt(n2))}}${v}`);
    notes.say("הנגזרת הכיוונית היא מכפלה סקלרית של הגרדיאנט בווקטור היחידה", `D_{\\underline u}f${P}=\\nabla f\\cdot\\underline u=${grad}\\cdot ${unit ? "" : `\\frac{1}{${val(Math.sqrt(n2))}}`}${v}${is(D)}`);
  }
  if (size > 1e-12) notes.say("הנגזרת הכיוונית הגדולה ביותר מתקבלת בכיוון הגרדיאנט, והיא שווה לאורך שלו", `\\max D_{\\underline u}f=\\left|\\nabla f${P}\\right|${is(size)}`);
  else notes.tell("הגרדיאנט הוא וקטור האפס: **זאת נקודה קריטית**, והנגזרת הכיוונית היא $0$ בכל כיוון.");
  return { steps: notes.steps, verified: vars.every((v, i) => checks(f, v, first[i])) };
}
/** 8x − y − 3 */
const numberLast = (e: Expr) => total([...termsOf(e).filter(hasVariable), ...termsOf(e).filter((t) => !hasVariable(t))]);
const tidyShift = (v: string, a: number) => rounded(tex(a ? bin(a < 0 ? "+" : "-", variable(v), constant(Math.abs(a))) : variable(v)));

// ---------- critical points ----------

export type Kind = "min" | "max" | "saddle" | "open";
export const KIND: Record<Kind, string> = { min: "מינימום מקומי", max: "מקסימום מקומי", saddle: "נקודת אוכף", open: "לא הוכרע" };
export interface Critical extends Point {
  value: number;
  kind: Kind;
}
const table = (heads: readonly string[], rows: readonly (readonly string[])[]) => `\\begin{array}{${heads.map(() => "c").join("|")}} ${heads.join(" & ")} \\\\ \\hline ${rows.map((r) => r.join(" & ")).join(" \\\\ ")} \\end{array}`;
const said = (s: string) => `\\text{${s}}`;
const zeroSystem = (rows: readonly string[]) => `\\begin{cases} ${rows.join(" \\\\ ")} \\end{cases}`;

/** Points of the whole plane where f is defined but its derivatives aren't, such as the tip of a cone. */
function corners(f: Expr, fx: Expr, fy: Expr): [number, number][] {
  const out: [number, number][] = [];
  for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) if (Number.isFinite(evaluate(f, { x, y })) && ![fx, fy].every((d) => Number.isFinite(evaluate(d, { x, y })))) out.push([x, y]);
  return out;
}

export function criticalPoints(f: Expr): Solution & { points: Critical[] } {
  const notes = new Notes();
  const [fx, fy] = [partial(f, "x"), partial(f, "y")];
  notes.say("הפונקציה", `f(x,y)=${tex(f)}`);
  notes.say("הנגזרות החלקיות", `f_x=${tex(fx)},\\qquad f_y=${tex(fy)}`);
  notes.say("בנקודה קריטית שתיהן שוות לאפס", zeroSystem([`${tex(fx)}=0`, `${tex(fy)}=0`]));
  const sharp = corners(f, fx, fy);
  const remark = sharp.length ? `הנגזרות לא קיימות ${sharp.length < 3 ? `גם ב-$${sharp.map(([a, b]) => `(${a},${b})`).join(",")}$` : "בחלק מהנקודות"}, למרות שהפונקציה מוגדרת שם. גם נקודות כאלה חשודות, ובודקים אותן לפי ההגדרה.` : undefined;
  if (isNothing(fx) && isNothing(fy)) throw new NoWay("הפונקציה קבועה");
  const found = solvePoints(fx, fy, notes);
  if (found.curves.length) {
    notes.tell(`יש אינסוף נקודות קריטיות: כל הנקודות על $${found.curves.map((c) => `${tex(c)}=0`).join("$ ועל $")}$. בנקודות כאלה $D=0$, ומבחן הנגזרת השנייה לא מכריע.`);
  }
  if (!found.points.length) {
    if (!found.curves.length) notes.tell("**אין נקודות קריטיות**, ולכן אין קיצון מקומי בנקודות שבהן הפונקציה גזירה.");
    return { steps: notes.steps, points: [], verified: found.verified && !found.curves.length, note: remark };
  }
  const list = found.points.map((p) => pointTex(p)).join(",\\quad ");
  notes.say(found.points.length > 1 ? "הנקודות הקריטיות" : "הנקודה הקריטית", list);
  const [xx, xy, yy] = [partial(fx, "x"), partial(fx, "y"), partial(fy, "y")];
  notes.say("הנגזרות השניות", `f_{xx}=${tex(xx)},\\quad f_{xy}=${tex(xy)},\\quad f_{yy}=${tex(yy)}`);
  notes.say("הדטרמיננטה של מטריצת הסה (Hessian)", "D=f_{xx}f_{yy}-f_{xy}^2");
  let decided = true;
  const rows: string[][] = [];
  const late: (() => void)[] = [];
  const points = found.points.map((p): Critical => {
    const env = { x: p.x.value, y: p.y.value };
    const [a, b, c] = [xx, xy, yy].map((e) => evaluate(e, env));
    const D = a * c - b * b;
    const flatD = Math.abs(D) < 1e-7 * (1 + a * a + b * b + c * c);
    let kind: Kind = flatD ? "open" : D < 0 ? "saddle" : a > 0 ? "min" : "max";
    rows.push([pointTex(p), cell(a), cell(b), cell(c), flatD ? "0" : cell(D), said(flatD ? "המבחן לא מכריע" : KIND[kind])]);
    if (flatD) {
      const [k, tell] = byHand(f, p);
      kind = k;
      late.push(tell);
      if (k === "open") decided = false;
    }
    return { ...p, value: evaluate(f, env), kind };
  });
  notes.say("בודקים כל נקודה: $D<0$ אוכף. $D>0$ קיצון, ואז $f_{xx}>0$ מינימום ו-$f_{xx}<0$ מקסימום", table(["(x,y)", "f_{xx}", "f_{xy}", "f_{yy}", "D", said("סוג")], rows));
  late.forEach((t) => t());
  notes.tell(points.map((p) => `$${pointTex(p)}$: **${KIND[p.kind]}**, $f${is(p.value)}$.`).join("\n"));
  return { steps: notes.steps, points, verified: found.verified && decided && !found.curves.length, note: [remark, found.approx ? "הערכים מקורבים." : ""].filter(Boolean).join(" ") || undefined };

  /** D = 0: two directions with opposite signs prove a saddle. */
  function byHand(f: Expr, p: Point): [Kind, () => void] {
    const t = variable("t");
    const f0 = evaluate(f, { x: p.x.value, y: p.y.value });
    const ways: [Expr, Expr][] = [[t, num(0)], [num(0), t], [t, t], [t, scaled(-1, t)], [t, bin("^", t, num(2))], [bin("^", t, num(2)), t], [t, scaled(2, bin("^", t, num(2)))], [t, scaled(1.5, bin("^", t, num(2)))]];
    const signs = ways.map(([dx, dy]) => {
      const [x, y] = [total([p.x.expr, dx]), total([p.y.expr, dy])];
      const side = (h: number) => {
        const d = evaluate(f, { x: p.x.value + evaluate(dx, { t: h }), y: p.y.value + evaluate(dy, { t: h }) }) - f0;
        return Math.abs(d) < 1e-15 ? 0 : Math.sign(d);
      };
      const e = substitute(substitute(f, "x", x), "y", y);
      return { x, y, e, plus: side(0.01), minus: side(-0.01) };
    });
    const up = signs.find((s) => s.plus > 0 || s.minus > 0);
    const down = signs.find((s) => s.plus < 0 || s.minus < 0);
    const along = (s: (typeof signs)[number]) => `f\\left(${tex(s.x)},\\,${tex(s.y)}\\right)=${tex(tidyT(s.e))}`;
    if (up && down) {
      const sentence = up === down
        ? `לאורך הקו הזה הסימן של $f-f_0$ מתחלף כש-$t$ עובר את $0$: $${along(up)}$.`
        : `הולכים לאורך שני קווים שעוברים בנקודה: $${along(up)}$ גדול מ-$${val(f0)}$, ואילו $${along(down)}$ קטן ממנו ליד $t=0$${up.plus !== up.minus || down.plus !== down.minus ? " (מצד אחד)" : ""}.`;
      return ["saddle", () => notes.tell(`**בודקים את $${pointTex(p)}$ לפי ההגדרה.** ${sentence} לכן זאת נקודת אוכף.`)];
    }
    // around the point f − f₀ is a sum of even powers
    const moved = flat(bin("-", substitute(substitute(f, "x", bin("+", variable("x"), p.x.expr)), "y", bin("+", variable("y"), p.y.expr)), constant(f0)));
    const sign = evenSign(moved);
    if (sign) {
      const zero = p.x.value === 0 && p.y.value === 0;
      const shown = zero ? `f(x,y)-f(0,0)=${tex(moved)}` : `f\\left(${val(p.x.value)}+h,\\,${val(p.y.value)}+k\\right)-f${pointTex(p)}=${tex(moved).replace(/x/g, "h").replace(/y/g, "k")}`;
      return [sign > 0 ? "min" : "max", () => notes.tell(`**בודקים את $${pointTex(p)}$ לפי ההגדרה.** $${shown}$, וכל האיברים ${sign > 0 ? "אי-שליליים" : "לא חיוביים"}. לכן זה ${sign > 0 ? "מינימום" : "מקסימום"}.`)];
    }
    // the same sign all around
    let [more, less] = [0, 0];
    for (const r of [0.05, 0.01, 0.002]) for (let k = 0; k < 360; k++) {
      const d = evaluate(f, { x: p.x.value + r * Math.cos((k * Math.PI) / 180), y: p.y.value + r * Math.sin((k * Math.PI) / 180) }) - f0;
      if (d > 1e-15) more++;
      if (d < -1e-15) less++;
    }
    const looks = more && !less ? "מינימום" : less && !more ? "מקסימום" : null;
    return ["open", () => notes.tell(`ב-$${pointTex(p)}$ מתקיים $D=0$, וצריך לבדוק לפי ההגדרה את הסימן של $f(x,y)-f${pointTex(p)}$ ליד הנקודה. ${looks ? `לפי בדיקה מספרית זה **${looks}**, ואת זה צריך להוכיח.` : "הבדיקה המספרית לא הראתה תשובה ברורה."}`)];
  }
}
const tidyT = (e: Expr) => {
  const x = flat(e);
  return simplify(x, { t: 0.5 });
};

// ---------- Lagrange multipliers ----------

export interface Candidate extends Point {
  value: number;
  /** null when the gradient of the constraint is zero there. */
  lambda: number | null;
  where: "edge" | "inside";
}
/** Points of g = c on a large circle. None: the constraint is bounded. */
function farPoints(G: Expr, r: number): [number, number][] {
  const out: [number, number][] = [];
  const at = (k: number): [number, number] => [r * Math.cos(k), r * Math.sin(k)];
  const h = (k: number) => evaluate(G, { x: at(k)[0], y: at(k)[1] });
  const n = 1440;
  for (let i = 0; i < n; i++) {
    let [a, b] = [(2 * Math.PI * (i + 0.137)) / n, (2 * Math.PI * (i + 1.137)) / n];
    if (!(h(a) * h(b) < 0)) continue;
    const s = Math.sign(h(a));
    for (let k = 0; k < 50; k++) {
      const m = (a + b) / 2;
      if (Math.sign(h(m)) === s) a = m;
      else b = m;
    }
    out.push(at((a + b) / 2));
  }
  return out;
}
/** The points of g = c next to p, one on each side. */
function beside(G: Expr, gx: Expr, gy: Expr, p: { x: number; y: number }, d: number): [number, number][] {
  const [a, b] = [evaluate(gx, p), evaluate(gy, p)];
  const n = Math.hypot(a, b);
  if (n < 1e-9) return [];
  return [1, -1].map((s) => {
    let [x, y] = [p.x - (s * d * b) / n, p.y + (s * d * a) / n];
    for (let k = 0; k < 8; k++) {
      const [u, v] = [evaluate(gx, { x, y }), evaluate(gy, { x, y })];
      const t = evaluate(G, { x, y }) / (u * u + v * v || 1);
      x -= t * u;
      y -= t * v;
    }
    return [x, y];
  });
}

export interface LagrangeResult extends Solution {
  points: Candidate[];
  max: number | null;
  min: number | null;
}
/** The extreme values of f on g = c, or on the whole region g ≤ c. */
export function lagrange(f: Expr, g: Expr, c: number, whole: boolean): LagrangeResult {
  const notes = new Notes();
  const G = bin("-", g, constant(c));
  const C = val(c);
  notes.say(whole ? "הפונקציה והתחום" : "הפונקציה והאילוץ", `f(x,y)=${tex(f)},\\qquad ${tex(g)}${whole ? "\\le " : "="}${C}`);
  const [fx, fy, gx, gy] = [partial(f, "x"), partial(f, "y"), partial(g, "x"), partial(g, "y")];
  const far = [30, 100, 300].map((r) => farPoints(G, r));
  const bounded = far.every((l) => !l.length);
  const holdsFar = whole && [0, 1, 2, 3, 4, 5, 6, 7].some((k) => evaluate(G, { x: 100 * Math.cos(k * 0.785 + 0.1), y: 100 * Math.sin(k * 0.785 + 0.1) }) <= 0);
  const compact = bounded && !holdsFar;
  if (compact) notes.tell(`${whole ? "התחום סגור וחסום" : "האילוץ הוא קבוצה סגורה וחסומה"} ו-$f$ רציפה, ולכן לפי ויירשטראס יש ל-$f$ מקסימום ומינימום.`);

  const inside: Point[] = [];
  let good = true;
  if (whole) {
    notes.tell("**בתוך התחום:** מחפשים נקודות קריטיות של $f$.");
    notes.say("הגרדיאנט מתאפס", zeroSystem([`f_x=${tex(fx)}=0`, `f_y=${tex(fy)}=0`]));
    const found = solvePoints(fx, fy, notes);
    if (found.curves.length) throw new NoWay("ל-f יש קו שלם של נקודות קריטיות, והכלי לא מטפל במקרה הזה");
    good &&= found.verified;
    for (const p of found.points) {
      const inIt = evaluate(G, { x: p.x.value, y: p.y.value }) < -1e-9;
      notes.tell(`$${pointTex(p)}$ ${inIt ? "בתוך התחום." : "לא בתוך התחום, ולכן לא לוקחים אותה."}`);
      if (inIt) inside.push(p);
    }
    if (!found.points.length) notes.tell("אין נקודות קריטיות בתוך התחום.");
    notes.tell(`**על השפה** $${tex(g)}=${C}$: כופלי לגרנז'.`);
  }
  notes.say("בנקודת קיצון תחת אילוץ הגרדיאנטים מקבילים", "\\nabla f=\\lambda\\nabla g");
  notes.say("רושמים את המערכת", zeroSystem([`${tex(fx)}=\\lambda${times(gx)}`, `${tex(fy)}=\\lambda${times(gy)}`, `${tex(g)}=${C}`]));
  const E = flat(bin("-", bin("*", fx, gy), bin("*", fy, gx)));
  if (isNothing(E)) throw new NoWay("הגרדיאנטים מקבילים בכל נקודה, ולכן f קבועה לאורך האילוץ");
  notes.say("כדי להיפטר מ-$\\lambda$ כופלים את הראשונה ב-$g_y$ ואת השנייה ב-$g_x$. אגפי ימין שווים, ולכן גם אגפי שמאל", `${product(fx, gy)}=${product(fy, gx)}`);
  notes.say("מעבירים אגף ומפשטים", `${tex(tidy(E))}=0`);
  const found = solvePoints(E, G, notes);
  if (found.curves.length) throw new NoWay("יש אינסוף נקודות חשודות: f קבועה לאורך חלק מהאילוץ");
  good &&= found.verified;
  if (!found.points.length) {
    notes.tell("**אין נקודות חשודות** על האילוץ.");
    if (!inside.length) return { steps: notes.steps, points: [], max: null, min: null, verified: good };
  }
  const candidates: Candidate[] = [
    ...inside.map((p) => ({ ...p, lambda: null, where: "inside" as const, value: evaluate(f, { x: p.x.value, y: p.y.value }) })),
    ...found.points.map((p) => {
      const env = { x: p.x.value, y: p.y.value };
      const [a, b, u, v] = [fx, fy, gx, gy].map((e) => evaluate(e, env));
      const lambda = Math.abs(u) > 1e-9 ? a / u : Math.abs(v) > 1e-9 ? b / v : null;
      return { ...p, lambda, where: "edge" as const, value: evaluate(f, env) };
    }),
  ];
  const odd = candidates.filter((p) => p.where === "edge" && p.lambda === null);
  if (odd.length) notes.tell(`ב-$${odd.map(pointTex).join(",")}$ מתקיים $\\nabla g=0$. גם נקודה כזאת חשודה, למרות שאין לה $\\lambda$.`);
  // next to each point, along the constraint
  const local = (p: Candidate): string => {
    const env = { x: p.x.value, y: p.y.value };
    const near = beside(G, gx, gy, env, 1e-3).map(([x, y]) => evaluate(f, { x, y }) - p.value);
    return near.length === 2 && near.every((d) => d > 1e-13) ? "מינימום מקומי" : near.length === 2 && near.every((d) => d < -1e-13) ? "מקסימום מקומי" : "לא קיצון";
  };
  const values = candidates.map((p) => p.value);
  const [hi, lo] = [Math.max(...values), Math.min(...values)];
  const top = (v: number) => Math.abs(v - hi) < 1e-9 * (1 + Math.abs(hi));
  const bottom = (v: number) => Math.abs(v - lo) < 1e-9 * (1 + Math.abs(lo));
  if (compact) {
    notes.say("מחשבים את $f$ בכל הנקודות החשודות ומשווים", table(["(x,y)", "\\lambda", "f(x,y)", ""], candidates.map((p) => [pointTex(p), p.where === "inside" ? said("בפנים") : p.lambda === null ? "-" : cell(p.lambda), cell(p.value), top(p.value) ? said("מקסימום") : bottom(p.value) ? said("מינימום") : ""])));
    const where = (test: (v: number) => boolean) => candidates.filter((p) => test(p.value)).map((p) => `$${pointTex(p)}$`).join(", ");
    notes.tell(`**המקסימום** הוא $${val(hi)}$, ב-${where(top)}.\n**המינימום** הוא $${val(lo)}$, ב-${where(bottom)}.`);
    return { steps: notes.steps, points: candidates, max: hi, min: lo, verified: good, note: found.approx ? "הערכים מקורבים." : undefined };
  }
  if (whole) throw new NoWay("התחום לא חסום, ולכן לא מובטח שיש מקסימום ומינימום. אפשר לפתור רק על האילוץ עצמו");
  notes.say("מחשבים את $f$ בנקודות החשודות, ובודקים את הערכים לידן לאורך האילוץ", table(["(x,y)", "\\lambda", "f(x,y)", ""], candidates.map((p) => [pointTex(p), p.lambda === null ? "-" : cell(p.lambda), cell(p.value), said(local(p))])));
  // far away along the constraint: does f leave every bound?
  const ends = far.map((l) => l.map(([x, y]) => evaluate(f, { x, y })).filter(Number.isFinite));
  const most = ends.map((l) => Math.max(...l));
  const least = ends.map((l) => Math.min(...l));
  const grows = most[0] < most[1] && most[1] < most[2] && most[2] > hi;
  const falls = least[0] > least[1] && least[1] > least[2] && least[2] < lo;
  const max = grows || Math.max(...most) > hi ? null : hi;
  const min = falls || Math.min(...least) < lo ? null : lo;
  notes.tell(`האילוץ לא חסום, ולכן ויירשטראס לא מבטיח מקסימום ומינימום. לאורך האילוץ, רחוק מהראשית: ${grows ? "$f$ גדלה בלי חסם, ולכן **אין מקסימום**" : max !== null ? `$f$ לא עוברת את $${val(hi)}$, וזה **המקסימום**` : "לא ברור אם יש מקסימום"}. ${falls ? "$f$ קטנה בלי חסם, ולכן **אין מינימום**" : min !== null ? `$f$ לא יורדת מתחת ל-$${val(lo)}$, וזה **המינימום**` : "לא ברור אם יש מינימום"}.`);
  return { steps: notes.steps, points: candidates, max, min, verified: good, note: ["ההתנהגות רחוק מהראשית נבדקה מספרית, וצריך לנמק אותה.", found.approx ? "הערכים מקורבים." : ""].filter(Boolean).join(" ") };
}
const times = (e: Expr) => (e.t === "num" && e.v === 1 ? "" : e.t === "var" || (e.t === "num" && e.v > 0) ? (e.t === "num" ? `\\cdot ${tex(e)}` : ` ${tex(e)}`) : /^[^+-]*$/.test(tex(e)) ? `\\cdot ${tex(e)}` : `\\left(${tex(e)}\\right)`);
const wrap = (e: Expr) => (e.t === "neg" || (e.t === "num" && e.v < 0) || (e.t === "bin" && (e.op === "+" || e.op === "-")) ? `\\left(${tex(e)}\\right)` : tex(e));
const product = (a: Expr, b: Expr) => (!hasVariable(a) && evaluate(a, {}) === 0 || !hasVariable(b) && evaluate(b, {}) === 0 ? "0" : `${wrap(a)}\\cdot ${wrap(b)}`);

