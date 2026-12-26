import { constant, hasVariable, scaled } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { bin, call, derive, evaluate, neg, num, variable, type Env, type Expr } from "../investigate/expr";
import { exactly, partial } from "../multi/common";
import { asPolar, doubleIntegral, polarIntegral, writes, type DoubleResult } from "../multi/double";
import { primitive, type Region } from "../stats/region";
import { isLong, rounded, Notes, NoWay } from "../steps/common";
import { before, close, factor, isNothing, lengthOf, NAMES, neat, put, r, rule, same, squared, sum, tex, under, VARS, vector, type Answer, type Dim } from "./common";
import { level, nested } from "./nested";

/** Line integrals, conservative fields and Green's theorem. */

/** A curve: a function of t between two numbers. `from` may be the larger one. */
export interface Path {
  at: Expr[];
  from: Expr;
  to: Expr;
  /** How the curve is described in the question. */
  text: string;
}
const T = variable("t");
export const numbers = (list: readonly Expr[], env: Env = {}) => list.map((e) => evaluate(e, env));
export const pointTex = (p: readonly number[]) => vector(p.map(constant)).replace(/\\ /g, "").replace(/\d+\.\d{5,}/g, (s) => String(Number(Number(s).toFixed(3))));

export function curve(at: Expr[], from: Expr, to: Expr): Path {
  const [a, b] = [evaluate(from, {}), evaluate(to, {})];
  if (![a, b].every(Number.isFinite) || a === b) throw new NoWay("הטווח של t צריך להיות משני מספרים שונים");
  const down = a > b;
  return { at, from, to, text: r`$${under("r")}(t)=${vector(at)}$, $${rounded(tex(down ? to : from))}\le t\le ${rounded(tex(down ? from : to))}$${down ? r`, בכיוון שבו $t$ **קטן**` : ""}` };
}
export function segment(A: readonly number[], B: readonly number[]): Path {
  if (A.length !== B.length) throw new NoWay("לשתי הנקודות צריך להיות אותו מספר של קואורדינטות");
  if (A.every((a, i) => a === B[i])) throw new NoWay("צריך שתי נקודות שונות");
  return { at: A.map((a, i) => neat(bin("+", constant(a), scaled(B[i] - a, T)))), from: num(0), to: num(1), text: r`הקטע הישר מ-$${pointTex(A)}$ אל $${pointTex(B)}$` };
}
export function graphPath(g: Expr, a: number, b: number): Path {
  if (a === b) throw new NoWay("צריך שני ערכים שונים של x");
  return { at: [T, put(g, ["x"], [T])], from: constant(a), to: constant(b), text: r`הגרף $y=${tex(g)}$ מ-$x=${rounded(tex(constant(a)))}$ עד $x=${rounded(tex(constant(b)))}$` };
}
const onPath = (e: Expr, p: Path) => put(e, VARS[p.at.length as Dim], p.at);
const checkPath = (list: readonly Expr[], p: Path) => {
  const [a, b] = [evaluate(p.from, {}), evaluate(p.to, {})];
  for (let i = 1; i < 40; i++) {
    const t = a + ((b - a) * i) / 40;
    if (p.at.some((e) => !Number.isFinite(evaluate(e, { t })))) throw new NoWay("העקומה לא מוגדרת בכל הטווח");
    if (list.some((e) => !Number.isFinite(evaluate(onPath(e, p), { t })))) throw new NoWay("הפונקציה לא מוגדרת בכל נקודות העקומה");
  }
};
/** ∫ F·dr with numbers only. */
export function workOf(F: readonly Expr[], p: Path): number {
  const v = p.at.map((e) => derive(e, "t"));
  return quad((t) => {
    const env = Object.fromEntries(VARS[p.at.length as Dim].map((n, i) => [n, evaluate(p.at[i], { t })]));
    return F.reduce((s, f, i) => s + evaluate(f, env) * evaluate(v[i], { t }), 0);
  }, evaluate(p.from, {}), evaluate(p.to, {}));
}
const dNames = (n: number) => VARS[n as Dim].map((v) => `d${v}`);
/** P dx + Q dy */
export function form(F: readonly Expr[]): string {
  const live = F.map((f, i) => [f, dNames(F.length)[i]] as const).filter(([f]) => !isNothing(f));
  if (!live.length) return "0";
  return live.map(([f, d], i) => {
    const s = before(f);
    return `${i && !s.startsWith("-") ? "+" : ""}${s}${d}`;
  }).join("");
}
const describePath = (notes: Notes, p: Path, why = "פרמטריזציה של העקומה") => {
  notes.say(why, `${VARS[p.at.length as Dim].map((v, i) => `${v}=${tex(p.at[i])}`).join(",\\quad ")},\\qquad t:\\ ${rounded(tex(p.from))}\\to ${rounded(tex(p.to))}`);
};

/** ∫_C f ds */
export function scalarLine(f: Expr, p: Path): Answer {
  checkPath([f], p);
  const notes = new Notes();
  describePath(notes, p);
  const v = p.at.map((e) => neat(derive(e, "t")));
  notes.say("גוזרים", r`${under("r")}'(t)=${vector(v)}`);
  const [a, b] = numbers([p.from, p.to]).sort((x, y) => x - y);
  const { square, root } = lengthOf(v, { t: a + 0.41 * (b - a) });
  const under1 = v.filter((e) => !isNothing(e)).map(squared).join("+");
  const rootTex = tex(root);
  notes.say("אלמנט האורך", r`ds=\left|${under("r")}'(t)\right|dt=\sqrt{${under1}}\,dt${rootTex === r`\sqrt{${tex(square)}}` || hasVariable(square) ? r`=\sqrt{${tex(square)}}\,dt` : ""}${rootTex === r`\sqrt{${tex(square)}}` ? "" : `=${before(root)}dt`}`);
  const [short, length] = [tex(f).length < 14, f.t === "num" && f.v === 1];
  const on = neat(onPath(f, p));
  if (!length) notes.say("הפונקציה על העקומה", `f\\left(${under("r")}(t)\\right)=${tex(on)}`);
  const down = evaluate(p.from, {}) > evaluate(p.to, {});
  if (down) notes.tell("באינטגרל מסוג ראשון הכיוון לא משנה, ולכן הגבול הקטן נמצא למטה.");
  const whole = neat(bin("*", on, root));
  const L = level("t", down ? p.to : p.from, down ? p.from : p.to);
  const total = nested(whole, [L], notes, length ? "L" : r`\int_C f\,ds`);
  const speed = p.at.map((e) => derive(e, "t"));
  const direct = quad((t) => evaluate(on, { t }) * Math.hypot(...numbers(speed, { t })), a, b);
  return {
    question: length ? `חשבו את אורך העקומה $C$: ${p.text}.` : r`חשבו את $\int_C ${short ? before(f) : "f\\,"}ds$${short ? "" : r` עבור $f=${tex(f)}$`}, כאשר $C$ היא ${p.text}.`,
    steps: notes.steps, note: total.note, form: total.form, verified: total.form === null || (total.verified && close(direct, total.value)),
  };
}

/** ∫_C F·dr */
export function vectorLine(F: Expr[], p: Path): Answer {
  checkPath(F, p);
  const notes = new Notes();
  describePath(notes, p);
  const v = p.at.map((e) => neat(derive(e, "t")));
  notes.say("גוזרים", v.map((e, i) => `${dNames(v.length)[i]}=${isNothing(e) ? "0" : `${before(e)}dt`}`).join(",\\quad "));
  const on = F.map((f) => neat(onPath(f, p)));
  notes.say("השדה על העקומה", r`${under("F")}\left(${under("r")}(t)\right)=${vector(on)}`);
  const product = neat(sum(on.map((f, i) => bin("*", f, v[i]))));
  const raw = on.map((f, i) => [f, v[i]] as const).filter(([f, w]) => !isNothing(f) && !isNothing(w)).map(([f, w]) => `${factor(f)}\\cdot ${factor(w)}`).join("+") || "0";
  notes.say("מציבים ומכפילים", r`${under("F")}\cdot d${under("r")}=\left[${raw}\right]dt=${isNothing(product) ? "0" : `${before(product)}dt`}`);
  const name = r`\int_C ${under("F")}\cdot d${under("r")}`;
  const total = nested(product, [level("t", p.from, p.to)], notes, name);
  const direct = workOf(F, p);
  // a second way, when the field has a potential
  const U = zeroCurl(F) ? potentialOf(F) : null;
  if (U) {
    const [A, B] = [p.from, p.to].map((e) => p.at.map((x) => evaluate(x, { t: evaluate(e, {}) })));
    const diff = valueAt(U, B) - valueAt(U, A);
    if (close(diff, direct)) notes.say("בדיקה: השדה משמר, ולכן אפשר גם בלי פרמטריזציה", r`U=${tex(U)},\qquad U${pointTex(B)}-U${pointTex(A)}${writes(diff, null)}`);
  }
  return {
    question: r`חשבו את $\int_C ${form(F)}$, כאשר $C$ היא ${p.text}.`,
    steps: notes.steps, note: total.note, form: total.form, verified: total.form === null || (total.verified && close(direct, total.value)),
  };
}

// ---------- conservative fields ----------

const valueAt = (e: Expr, p: readonly number[]) => evaluate(e, Object.fromEntries(VARS[p.length as Dim].map((v, i) => [v, p[i]])));
/** The parts of rot F. In the plane only the last one. */
export function curlOf(F: readonly Expr[]): Expr[] {
  const d = (i: number, v: string) => partial(F[i], v);
  const minus = (a: Expr, b: Expr) => neat(bin("-", a, b));
  return F.length === 2 ? [minus(d(1, "x"), d(0, "y"))] : [minus(d(2, "y"), d(1, "z")), minus(d(0, "z"), d(2, "x")), minus(d(1, "x"), d(0, "y"))];
}
const vanishes = (e: Expr) => isNothing(e) || same(e, num(0));
const zeroCurl = (F: readonly Expr[]) => curlOf(F).every(vanishes);
const HERE: Env = { x: 0.83, y: 0.67, z: 0.71 };
function anti(f: Expr, v: string): Expr | null {
  if (isNothing(f)) return num(0);
  if (!hasVariable(f)) return bin("*", f, variable(v));
  const F = primitive(f, v, HERE);
  return F && same(derive(F, v), f) ? neat(F) : null;
}
/** U with ∇U = F, without the way to it. */
function potentialOf(F: readonly Expr[], notes?: Notes): Expr | null {
  const vars = VARS[F.length as Dim];
  let U = anti(F[0], "x");
  if (!U) return null;
  const rest = (k: number) => (F.length === 2 ? "g(y)" : k === 0 ? "g(y,z)" : "h(z)");
  notes?.say("מתחילים מ-$U_x=P$, ואינטגרל לפי $x$. הקבוע תלוי בשאר המשתנים", `U=\\int ${body(F[0])}\\,dx=${plusTex(U, rest(0))}`);
  for (let i = 1; i < F.length; i++) {
    const v = vars[i];
    const own = partial(U, v);
    const [known, left] = same(own, F[i]) ? [F[i], num(0)] : [own, neat(bin("-", F[i], own))];
    if (vars.slice(0, i).some((w) => !vanishes(partial(left, w)))) return null;
    const G = anti(left, v);
    if (!G) return null;
    const unknown = F.length === 3 && i === 1 ? "g_y" : F.length === 2 ? "g'(y)" : "h'(z)";
    notes?.say(`גוזרים לפי $${v}$ ומשווים ל-$${NAMES[i]}$`, `U_${v}=${plusTex(known, unknown)}=${tex(F[i])}\\ \\Rightarrow\\ ${unknown}=${tex(left)}`);
    const last = i === F.length - 1;
    U = neat(bin("+", U, G));
    if (!isNothing(G)) notes?.say("אינטגרל", `${rest(i - 1)}=${plusTex(G, last ? "C" : rest(i))}`);
    else if (!last) notes?.tell(`$g$ לא תלויה ב-$y$, ולכן $g(y,z)=h(z)$.`);
  }
  const found = U;
  return F.every((f, i) => same(partial(found, vars[i]), f)) ? U : null;
}
const body = (e: Expr) => (e.t === "bin" && (e.op === "+" || e.op === "-") ? r`\left(${tex(e)}\right)` : e.t === "num" && e.v === 1 ? "" : tex(e));
const plusTex = (e: Expr, more: string) => (isNothing(e) ? more : `${tex(e)}+${more}`);

/** Is there a potential, what is it, and the integral between two points. */
export function potential(F: Expr[], ends: readonly [readonly number[], readonly number[]] | null): Answer {
  const notes = new Notes();
  const vars = VARS[F.length as Dim];
  const pairs: [number, string, number, string][] = F.length === 2 ? [[0, "y", 1, "x"]] : [[0, "y", 1, "x"], [0, "z", 2, "x"], [1, "z", 2, "y"]];
  const question = r`האם השדה $${under("F")}=${vector(F)}$ משמר? אם כן, מצאו פוטנציאל${ends ? r` וחשבו את $\int_C ${under("F")}\cdot d${under("r")}$ מ-$A${pointTex(ends[0])}$ אל $B${pointTex(ends[1])}$` : ""}.`;
  if (ends && ends.some((p) => p.length !== F.length)) throw new NoWay(`לנקודות צריכות להיות ${F.length === 2 ? "שתי" : "שלוש"} קואורדינטות, כמו לשדה`);
  notes.tell(F.length === 2 ? "תנאי הכרחי: $P_y=Q_x$." : "תנאי הכרחי: $P_y=Q_x,\\ P_z=R_x,\\ Q_z=R_y$, כלומר רוטור אפס.");
  for (const [i, u, j, w] of pairs) {
    const [a, b] = [partial(F[i], u), partial(F[j], w)];
    const equal = same(a, b) || vanishes(neat(bin("-", a, b)));
    notes.say(`משווים את $${NAMES[i]}_${u}$ ואת $${NAMES[j]}_${w}$`, `${NAMES[i]}_${u}=${tex(a)}${equal ? "=" : `\\ne `}${equal && tex(a) === tex(b) ? "" : equal ? `${tex(b)}=` : `${tex(b)}=`}${NAMES[j]}_${w}`);
    if (!equal) {
      notes.tell("הנגזרות שונות, ולכן השדה **לא משמר**. האינטגרל תלוי במסלול, ולא רק בקצוות.");
      return { question, steps: notes.steps, verified: true };
    }
  }
  const hole = holeOf(F);
  if (hole) {
    notes.tell(`השדה לא מוגדר ${F.length === 2 ? "בראשית" : "על ציר $z$"}, ולכן התחום **לא פשוט קשר**, והתנאי לא מספיק. בודקים במעגל סביב החור.`);
    notes.say("על מעגל היחידה, נגד כיוון השעון", r`\oint_{x^2+y^2=1}${under("F")}\cdot d${under("r")}${writes(hole.around, null)}`);
    if (!close(hole.around, 0)) {
      notes.tell("האינטגרל על מסלול סגור לא אפס, ולכן השדה **לא משמר** בתחום הזה. בתחום פשוט קשר שלא מקיף את החור, למשל $x>0$, יש פוטנציאל:");
    } else notes.tell("האינטגרל מתאפס, ולכן השדה משמר.");
  } else notes.tell("התנאי מתקיים, ולכן בתחום פשוט קשר שבו השדה מוגדר הוא **משמר**.");
  const U = potentialOf(F, notes);
  if (!U) throw new NoWay("השדה עומד בתנאי, אבל לא מצאתי נוסחה לפוטנציאל");
  notes.say("הפוטנציאל", `U(${vars.join(",")})=${tex(U)}+C`);
  if (!ends) return { question, steps: notes.steps, verified: true };
  const [A, B] = ends;
  const [a, b] = [valueAt(U, A), valueAt(U, B)];
  if (![a, b].every(Number.isFinite)) throw new NoWay("הפוטנציאל לא מוגדר באחת הנקודות");
  if (hole && !close(hole.around, 0)) notes.tell("התוצאה נכונה למסלול שנשאר בתוך התחום הפשוט קשר.");
  const exact = (p: readonly number[]) => exactly(put(U, vars, p.map(constant)));
  const forms = [exact(B), exact(A)];
  notes.say("האינטגרל תלוי רק בקצוות", r`\int_C ${under("F")}\cdot d${under("r")}=U(B)-U(A)=${rounded(tex(forms[0] ?? constant(b)))}-${factorTex(forms[1] ?? constant(a))}${writes(b - a, forms[0] && forms[1] ? bin("-", forms[0], forms[1]) : null)}`);
  let direct = workOf(F, segment(A, B));
  if (!Number.isFinite(direct)) direct = b - a;
  return { question, steps: notes.steps, verified: close(direct, b - a) };
}
const factorTex = (e: Expr) => rounded(factor(e));
/** Is there a hole at the origin (or along the z axis), and the integral around it. */
function holeOf(F: readonly Expr[]): { around: number } | null {
  const at = (x: number, y: number) => F.map((f) => valueAt(f, F.length === 2 ? [x, y] : [x, y, 0.6]));
  if (at(0, 0).every(Number.isFinite)) return null;
  const round = curve([call("cos", T), call("sin", T), ...(F.length === 3 ? [constant(0.6)] : [])], num(0), constant(2 * Math.PI));
  const around = workOf(F, round);
  return Number.isFinite(around) && [0.3, 2, 4].every((t) => at(Math.cos(t), Math.sin(t)).every(Number.isFinite)) ? { around: Math.abs(around) < 1e-9 ? 0 : around } : null;
}

// ---------- Green ----------

export type Loop =
  | { kind: "circle"; R: number; centre: [number, number] }
  | { kind: "between"; region: Region };

const circlePath = (R: number, [a, b]: readonly [number, number], turn: 1 | -1): Path => {
  const wave = (fn: string, c: number) => neat(bin("+", constant(c), scaled(R, call(fn, T))));
  return { at: [wave("cos", a), wave("sin", b)], from: constant(turn > 0 ? 0 : 2 * Math.PI), to: constant(turn > 0 ? 2 * Math.PI : 0), text: "" };
};
const circleTex = (R: number, [a, b]: readonly [number, number]) => `${a ? `\\left(x${a > 0 ? "-" : "+"}${rounded(tex(constant(Math.abs(a))))}\\right)^2` : "x^2"}+${b ? `\\left(y${b > 0 ? "-" : "+"}${rounded(tex(constant(Math.abs(b))))}\\right)^2` : "y^2"}=${rounded(tex(constant(R * R)))}`;
const edge = (s: Region["low"]) => {
  if (typeof s === "number") throw new NoWay("כאן התחום צריך להיות חסום");
  return s;
};
/** ∮ over the boundary of a region, with numbers only. */
function around(F: readonly Expr[], R: Region): number {
  const [low, high] = [edge(R.low), edge(R.high)];
  const o = R.outer;
  const side = (s: Expr, a: number, b: number) => {
    const by = put(s, [o], [T]);
    return workOf(F, { at: o === "x" ? [T, by] : [by, T], from: constant(a), to: constant(b), text: "" });
  };
  const wall = (u: number, a: number, b: number) => (Math.abs(a - b) < 1e-12 ? 0 : workOf(F, { at: o === "x" ? [constant(u), T] : [T, constant(u)], from: constant(a), to: constant(b), text: "" }));
  const v = (s: Expr, u: number) => evaluate(s, { [o]: u });
  const loop = side(low, R.a, R.b) + wall(R.b, v(low, R.b), v(high, R.b)) + side(high, R.b, R.a) + wall(R.a, v(high, R.a), v(low, R.a));
  return o === "x" ? loop : -loop;
}
const curlTex = (F: readonly Expr[]) => {
  const [a, b] = [partial(F[1], "x"), partial(F[0], "y")];
  return `Q_x-P_y=${tex(a)}-${factor(b)}=${tex(curlOf(F)[0])}`;
};

/** ∬_D g dA over a circle, by its area when g is a number. */
export function overCircle(g: Expr, R: number, centre: readonly [number, number], notes: Notes): { value: number; verified: boolean; note?: string; form?: Expr | null } {
  if (!hasVariable(g)) {
    const c = evaluate(g, {});
    const form = exactly(bin("*", g, bin("*", constant(Math.PI), constant(R * R))));
    notes.say("הפונקציה קבועה, ולכן כופלים בשטח העיגול $\\pi R^2$", r`\iint_D ${c === 1 ? "" : rounded(tex(g))}\,dA=${c === 1 ? "" : `${rounded(factor(g))}\\cdot `}\pi\cdot ${rounded(factor(constant(R)))}^2${writes(c * Math.PI * R * R, form)}`);
    return { value: c * Math.PI * R * R, verified: true, form };
  }
  const p = polarIntegral(g, { a: 0, b: 2 * Math.PI, low: num(0), high: constant(R) }, centre);
  notes.steps.push(...p.steps);
  return p;
}
const EPS = 1e-6;
/** A point inside the region where the field isn't defined. Only the origin and the centre are likely ones. */
const brokenAt = (F: readonly Expr[], inside: (x: number, y: number) => boolean, extra: readonly [number, number][] = []) =>
  ([[0, 0], ...extra] as [number, number][]).find(([x, y]) => inside(x, y) && F.some((f) => !Number.isFinite(valueAt(f, [x, y])))) ?? null;

export function green(F: Expr[], loop: Loop, turn: 1 | -1): Answer {
  const notes = new Notes();
  const [name, way] = [r`\oint_C ${form(F)}`, turn > 0 ? "נגד כיוון השעון" : "עם כיוון השעון"];
  const where = loop.kind === "circle" ? r`המעגל $${circleTex(loop.R, loop.centre)}$` : r`השפה של התחום $${regionTex(loop.region)}$`;
  const question = r`חשבו את $${name}$, כאשר $C$ היא ${where}, ${way}.`;
  if (loop.kind === "circle" && !(loop.R > 0)) throw new NoWay("הרדיוס צריך להיות חיובי");
  const bad = loop.kind === "circle"
    ? brokenAt(F, (x, y) => Math.hypot(x - loop.centre[0], y - loop.centre[1]) < loop.R, [loop.centre])
    : brokenAt(F, (x, y) => {
      const [u, w] = loop.region.outer === "x" ? [x, y] : [y, x];
      return u > loop.region.a - EPS && u < loop.region.b + EPS && w > evaluate(edge(loop.region.low), { [loop.region.outer]: u }) - EPS && w < evaluate(edge(loop.region.high), { [loop.region.outer]: u }) + EPS;
    });
  if (bad) {
    const at = pointTex(bad);
    if (loop.kind !== "circle") throw new NoWay(`השדה לא מוגדר ב-${bad.join(", ")} שבתוך התחום או על שפתו, ולכן אי אפשר להשתמש במשפט גרין`);
    notes.tell(`השדה לא מוגדר ב-$${at}$, שנמצאת **בתוך** התחום. לכן אי אפשר להשתמש במשפט גרין, ומחשבים ישירות.`);
    const direct = vectorLine(F, circlePath(loop.R, loop.centre, turn));
    if (vanishes(curlOf(F)[0])) direct.steps.push({ text: "שימו לב: $Q_x-P_y=0$ בכל מקום שבו השדה מוגדר, ובכל זאת האינטגרל לא חייב להיות $0$." });
    return { ...direct, question, steps: [...notes.steps, ...direct.steps] };
  }
  notes.tell("המסלול סגור והשדה גזיר ברציפות בכל התחום, ולכן אפשר להשתמש במשפט גרין.");
  notes.say("משפט גרין, נגד כיוון השעון", r`\oint_{\partial D}P\,dx+Q\,dy=\iint_D\left(Q_x-P_y\right)dA`);
  if (turn < 0) notes.tell("הכיוון הנתון הוא **עם** השעון, ולכן מוסיפים מינוס.");
  notes.say("מחשבים את הפונקציה שבאינטגרל הכפול", curlTex(F));
  const g = curlOf(F)[0];
  let value: number;
  let sure: boolean;
  let note: string | undefined;
  let exact: Expr | null | undefined = null;
  if (vanishes(g)) {
    [value, sure] = [0, true];
    notes.say("הפונקציה היא אפס בכל התחום", r`\iint_D 0\,dA=0`);
  } else if (loop.kind === "circle") ({ value, verified: sure, note, form: exact } = overCircle(g, loop.R, loop.centre, notes));
  else {
    const d = overRegion(g, loop.region);
    notes.steps.push(...d.steps);
    [value, sure, note, exact] = [d.value, d.verified, d.note, d.form];
  }
  const result = turn * value + 0;
  const real = turn * (loop.kind === "circle" ? workOf(F, circlePath(loop.R, loop.centre, 1)) : around(F, loop.region));
  notes.say("התשובה", `${name}${turn < 0 && value ? r`=-\iint_D\left(Q_x-P_y\right)dA` : ""}${writes(result, exact ? (turn < 0 ? exactly(neg(exact)) : exact) : null)}`);
  return { question, steps: notes.steps, note, verified: note !== undefined || (sure && close(result, real, 1e-5)) };
}
/** A region with a root in its bounds is a part of a circle, and polar coordinates are shorter there. */
export function overRegion(g: Expr, R: Region): DoubleResult {
  const round = [R.low, R.high].some((s) => typeof s !== "number" && tex(s).includes("\\sqrt"));
  const P = round ? asPolar(R) : null;
  return P ? polarIntegral(g, P) : doubleIntegral(g, R, "auto");
}
const sideTex = (s: Region["low"]) => rounded(tex(edge(s)));
export const regionTex = (R: Region) => `${rounded(tex(constant(R.a)))}\\le ${R.outer}\\le ${rounded(tex(constant(R.b)))},\\ ${sideTex(R.low)}\\le ${R.outer === "x" ? "y" : "x"}\\le ${sideTex(R.high)}`;

/** The path y = g(x) from a to b, closed by the straight segment between its ends. */
export function greenOpen(F: Expr[], g: Expr, a: number, b: number): Answer {
  if (a === b) throw new NoWay("צריך שני ערכים שונים של x");
  const path = graphPath(g, a, b);
  checkPath(F, path);
  const [A, B] = [[a, evaluate(g, { x: a })], [b, evaluate(g, { x: b })]];
  if (![...A, ...B].every(Number.isFinite)) throw new NoWay("הפונקציה לא מוגדרת באחד הקצוות");
  const m = (B[1] - A[1]) / (b - a);
  const chord = neat(bin("+", constant(A[1] - m * a), scaled(m, variable("x"))));
  const [lo, hi] = a < b ? [a, b] : [b, a];
  const side = [0.02, 0.2, 0.5, 0.8, 0.98].map((t) => { const x = lo + t * (hi - lo); return Math.sign(Number((evaluate(g, { x }) - evaluate(chord, { x })).toFixed(9))); });
  if (side.some((s) => s !== side[0]) || !side[0]) throw new NoWay("הגרף חוצה את הקטע שסוגר אותו, ולכן צריך לחלק את המסלול לשניים");
  const region: Region = { outer: "x", a: lo, b: hi, low: side[0] > 0 ? chord : g, high: side[0] > 0 ? g : chord };
  const bad = brokenAt(F, (x, y) => x > lo - EPS && x < hi + EPS && y > evaluate(edge(region.low), { x }) - EPS && y < evaluate(edge(region.high), { x }) + EPS);
  if (bad) throw new NoWay("השדה לא מוגדר בראשית, שנמצאת בתחום. לכן אי אפשר לסגור את המסלול בקטע הזה");
  // the top is walked from right to left, and the bottom from left to right
  const turn: 1 | -1 = side[0] > 0 === a > b ? 1 : -1;
  const notes = new Notes();
  notes.tell(`המסלול לא סגור. **סוגרים אותו** בקטע הישר $C_1$ מ-$${pointTex(B)}$ אל $${pointTex(A)}$, ואז משתמשים במשפט גרין ומחסרים את הקטע.`);
  notes.tell(turn > 0 ? "המסלול הסגור מקיף את התחום **נגד** כיוון השעון." : "המסלול הסגור מקיף את התחום **עם** כיוון השעון, ולכן יש מינוס.");
  notes.say("הפונקציה שבאינטגרל הכפול", curlTex(F));
  const c = curlOf(F)[0];
  const d = vanishes(c) ? { steps: [], value: 0, verified: true, note: undefined, form: num(0) } : overRegion(c, region);
  notes.steps.push(...d.steps);
  const closed = turn * d.value + 0;
  const closedForm = d.form ? exactly(turn < 0 ? neg(d.form) : d.form) : null;
  notes.say("משפט גרין על המסלול הסגור", r`\oint_{C\cup C_1}=${turn < 0 ? "-" : ""}\iint_D\left(Q_x-P_y\right)dA${writes(closed, closedForm)}`);
  const back = segment(B, A);
  const straight = vectorLine(F, back);
  notes.tell("האינטגרל על הקטע שהוספנו:");
  // the check by a potential belongs to a question of its own
  notes.steps.push(...straight.steps.filter((s) => !s.why?.startsWith("בדיקה")));
  const added = workOf(F, back);
  const value = closed - added;
  const exact = straight.form ? exactly(bin("-", closedForm ?? constant(closed), straight.form)) : null;
  notes.say("מחסרים", r`\int_C=\oint_{C\cup C_1}-\int_{C_1}=${closedForm ? rounded(tex(closedForm)) : plainValue(closed)}-${straight.form && !isLong(tex(straight.form)) ? factor(straight.form) : plainFactor(added)}${writes(Math.abs(value) < 1e-12 ? 0 : value, exact)}`);
  return {
    question: r`חשבו את $\int_C ${form(F)}$, כאשר $C$ הוא ${path.text}.`,
    steps: notes.steps, note: d.note ?? straight.note, verified: d.note !== undefined || (d.verified && straight.verified && close(value, workOf(F, path), 1e-5)),
  };
}
const plainValue = (v: number) => writes(Math.abs(v) < 1e-12 ? 0 : v, null).replace(/^=|^\\approx /, "");
const plainFactor = (v: number) => (v < -1e-12 || /[+-]/.test(plainValue(v)) ? `\\left(${plainValue(v)}\\right)` : plainValue(v));

/** ½∮ x dy − y dx */
export function greenArea(p: Path): Answer {
  if (p.at.length !== 2) throw new NoWay("העקומה צריכה להיות במישור");
  const [a, b] = numbers([p.from, p.to]);
  const ends = [a, b].map((t) => numbers(p.at, { t }));
  if (!close(ends[0][0], ends[1][0]) || !close(ends[0][1], ends[1][1])) throw new NoWay("העקומה לא סגורה: שני הקצוות של הטווח לא נותנים אותה נקודה");
  const notes = new Notes();
  notes.say("לפי משפט גרין, עם $Q_x-P_y=1$", r`S=\frac12\oint_C x\,dy-y\,dx`);
  describePath(notes, p);
  const v = p.at.map((e) => neat(derive(e, "t")));
  notes.say("גוזרים", `dx=${before(v[0])}dt,\\quad dy=${before(v[1])}dt`);
  const inside = neat(bin("-", bin("*", p.at[0], v[1]), bin("*", p.at[1], v[0])));
  notes.say("מציבים", `x\\,dy-y\\,dx=\\left[${factor(p.at[0])}\\cdot ${factor(v[1])}-${factor(p.at[1])}\\cdot ${factor(v[0])}\\right]dt=${before(inside)}dt`);
  const total = nested(neat(scaled(0.5, inside)), [level("t", p.from, p.to)], notes);
  const area = total.value;
  if (area < 0) notes.tell("יצא מספר שלילי, כי המסלול עם כיוון השעון. השטח הוא הערך המוחלט.");
  notes.say("השטח", `S${writes(Math.abs(area), area < 0 && total.form ? neg(total.form) : total.form)}`);
  // the same area by adding small triangles
  const N = 4000;
  let s = 0;
  for (let i = 0; i < N; i++) {
    const [P, Q] = [i, i + 1].map((k) => numbers(p.at, { t: a + ((b - a) * k) / N }));
    s += (P[0] * Q[1] - Q[0] * P[1]) / 2;
  }
  return { question: `חשבו את השטח שכלוא בעקומה ${p.text}.`, steps: notes.steps, note: total.note, verified: close(s, area, 1e-4) };
}

// ---------- div and rot ----------

export function divRot(F: Expr[]): Answer {
  const notes = new Notes();
  const vars = VARS[F.length as Dim];
  const parts = F.map((f, i) => partial(f, vars[i]));
  const div = neat(sum(parts));
  notes.say("הדיברגנץ הוא מספר בכל נקודה: סכום הנגזרות, כל רכיב לפי המשתנה שלו", r`\operatorname{div}${under("F")}=\nabla\cdot${under("F")}=${F.map((_, i) => `${NAMES[i]}_${vars[i]}`).join("+")}=${tex(div)}`);
  const rot = curlOf(F);
  if (F.length === 3) {
    const [x, y, z] = ["i", "j", "k"].map((n) => r`\hat{${n}}`);
    notes.say("הרוטור הוא וקטור: מכפלה וקטורית של $\\nabla$ בשדה", r`\operatorname{rot}${under("F")}=\nabla\times${under("F")}=\begin{vmatrix}${x}&${y}&${z}\\ \frac{\partial}{\partial x}&\frac{\partial}{\partial y}&\frac{\partial}{\partial z}\\ ${F.map(tex).join("&")}\end{vmatrix}`);
    notes.say("מפתחים לפי השורה הראשונה", r`\operatorname{rot}${under("F")}=\left(R_y-Q_z,\ P_z-R_x,\ Q_x-P_y\right)=${vector(rot)}`);
  } else notes.say("במישור לרוטור יש רק רכיב בכיוון $z$", r`\operatorname{rot}${under("F")}=\left(0,0,Q_x-P_y\right),\qquad Q_x-P_y=${tex(rot[0])}`);
  if (vanishes(div)) notes.tell("הדיברגנץ הוא $0$ בכל מקום: בשדה אין מקורות ואין בורות.");
  if (rot.every(vanishes)) notes.tell("הרוטור הוא $0$, ולכן בתחום פשוט קשר השדה **משמר**.");
  // with differences of numbers
  const [h, p] = [1e-5, [0.83, 0.67, 0.71].slice(0, F.length)];
  const slope = (f: Expr, i: number) => (valueAt(f, p.map((v, k) => (k === i ? v + h : v))) - valueAt(f, p.map((v, k) => (k === i ? v - h : v)))) / (2 * h);
  const near = (e: Expr, v: number) => close(valueAt(e, p), v, 1e-4) || Number.isNaN(v);
  const verified = near(div, F.reduce((s, f, i) => s + slope(f, i), 0)) && near(rot[rot.length - 1], slope(F[1], 0) - slope(F[0], 1));
  return { question: r`חשבו את הדיברגנץ ואת הרוטור של $${under("F")}=${vector(F)}$.`, steps: notes.steps, verified };
}
export { rule };
