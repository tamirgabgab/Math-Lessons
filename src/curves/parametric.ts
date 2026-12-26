import { limitOf } from "../analysis/asymptotic";
import { factorsOf } from "../analysis/factors";
import { constant, hasVariable, scaled, termsOf, toPoly, total } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { inverses } from "../analysis/simplify";
import { bin, call, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { factor, readPath, vector } from "../fields/common";
import { level, nested } from "../fields/nested";
import { writes } from "../multi/double";
import { isZero, Notes, NoWay } from "../steps/common";
import { before, checkRange, close, curvePicture, d, f, inBrackets, powerBase, lengthSteps, lineTex, throughTex, neat, numTex, pointTex, r, square, T, tex, times, valueAt, zeros, type Answer, type Range } from "./common";

export type ParamTask = "tangent" | "flat" | "length" | "area" | "cartesian" | "curvature";
export const PARAM_TASKS: [ParamTask, string][] = [["tangent", "משיק וקמירות בנקודה"], ["flat", "משיקים אופקיים ואנכיים"], ["length", "אורך העקומה"], ["area", "שטח"], ["cartesian", "משוואה בלי t"], ["curvature", "עקמומיות בנקודה"]];
export interface Param { at: Expr[]; range: Range }
export function readParam(latex: string, range: Range): Param {
  const at = readPath(latex, 2);
  checkRange(range, at, "t");
  return { at, range };
}
const xy = ({ at }: Param) => at.map((e) => f(e, "t"));
const rangeTex = ({ range }: Param) => `${numTex(range.from)}\\le t\\le ${numTex(range.to)}`;
const given = (p: Param) => `$x(t)=${tex(p.at[0])},\\ y(t)=${tex(p.at[1])}$`;
const picture = (p: Param, points: Parameters<typeof curvePicture>[1] = [], tangents: Parameters<typeof curvePicture>[2] = []) => {
  const [x, y] = xy(p);
  const closed = close(x(p.range.from), x(p.range.to), 1e-7) && close(y(p.range.from), y(p.range.to), 1e-7);
  return curvePicture([{ x, y, from: p.range.from, to: p.range.to, arrow: !closed }], points, tangents);
};
const inRange = ({ range }: Param, t: number) => { if (t < range.from - 1e-9 || t > range.to + 1e-9) throw new NoWay("הערך של t בנקודה צריך להיות בתוך הטווח"); };
/** dy/dx at t, also where both derivatives are zero. null: a vertical tangent. */
function slope(dx: Expr, dy: Expr, t: number): { value: number | null; singular: boolean } {
  const [a, b] = [f(dx, "t")(t), f(dy, "t")(t)];
  if (Math.abs(a) > 1e-9) return { value: b / a, singular: false };
  if (Math.abs(b) > 1e-9) return { value: null, singular: false };
  const q = bin("/", dy, dx);
  const sides = ([1, -1] as const).map((side) => limitOf(q, "t", { at: t, side }));
  if (sides.every((s) => typeof s === "number" && !Number.isFinite(s))) return { value: null, singular: true };
  if (sides.every((s) => typeof s === "number" && Number.isFinite(s)) && close(sides[0] as number, sides[1] as number, 1e-7)) return { value: sides[0] as number, singular: true };
  throw new NoWay("בנקודה הזאת שתי הנגזרות מתאפסות, ואין בה משיק אחד");
}
function derivatives(n: Notes, p: Param): [Expr, Expr] {
  const [dx, dy] = p.at.map((e) => d(e, "t"));
  if (isZero(dx) && isZero(dy)) throw new NoWay("זו נקודה אחת ולא עקומה");
  n.say("גוזרים כל רכיב לפי $t$", `x'(t)=${tex(dx)},\\qquad y'(t)=${tex(dy)}`);
  return [dx, dy];
}

export function tangent(p: Param, t0: number): Answer {
  inRange(p, t0);
  const n = new Notes();
  const [dx, dy] = derivatives(n, p);
  const [x0, y0, a, b] = [p.at[0], p.at[1], dx, dy].map((e) => valueAt(e, "t", t0));
  const at = numTex(t0);
  n.say(`הנקודה שמתאימה ל-$t=${at}$`, `x\\left(${at}\\right)${x0.equal},\\qquad y\\left(${at}\\right)${y0.equal}`);
  n.aside("השיפוע, לפי כלל השרשרת", r`\frac{dy}{dx}=\frac{y'(t)}{x'(t)}`);
  const s = slope(dx, dy, t0);
  const m = s.value === null ? null : valueAt(constant(s.value), "t", t0);
  const exact = m && !s.singular ? valueAt(bin("/", dy, dx), "t", t0) : m;
  if (s.singular) n.say("שתי הנגזרות מתאפסות בנקודה, ולכן מחשבים גבול", r`\lim_{t\to ${at}}\frac{${tex(dy)}}{${tex(dx)}}${m ? m.equal : r`=\pm\infty`}`);
  else if (!m) n.say("המכנה מתאפס והמונה לא: המשיק אנכי", `x'\\left(${at}\\right)=0,\\qquad y'\\left(${at}\\right)${b.equal}`);
  else n.say("מציבים", r`\frac{dy}{dx}=\frac{${b.tex}}{${a.tex}}${exact!.equal}`);
  const line = lineTex(x0, y0, exact);
  if (exact) n.say("הישר שעובר בנקודה עם השיפוע הזה", `${throughTex(x0, y0, exact)}\\ \\Longrightarrow\\ ${line}`);
  else n.say("משוואת המשיק", line);
  if (exact && !s.singular) {
    const q = neat(bin("/", dy, dx));
    const second = neat(bin("/", d(q, "t"), dx));
    const v = valueAt(second, "t", t0);
    n.aside("הנגזרת השנייה: גוזרים את השיפוע לפי $t$ ומחלקים שוב ב-$x'(t)$", r`\frac{d^2y}{dx^2}=\frac{\left(\frac{dy}{dx}\right)'_t}{x'(t)}=\frac{\left(${tex(q)}\right)'}{${tex(dx)}}=${tex(second)}`);
    n.say(Math.abs(v.value) < 1e-9 ? "בנקודה הזאת היא מתאפסת" : `בנקודה הזאת העקומה ${v.value > 0 ? "קמורה כלפי מעלה (מחייכת)" : "קעורה (בוכה)"}`, r`\frac{d^2y}{dx^2}${v.equal}`);
  }
  // the chord between two close points has nearly the same direction
  const [X, Y] = xy(p);
  const h = 1e-4;
  const [lo, hi] = [t0 - h, t0 + h];
  const chords = [[lo, t0], [t0, hi]].filter(([u, w]) => [X(u), Y(u), X(w), Y(w)].every(Number.isFinite)).map(([u, w]) => [X(w) - X(u), Y(w) - Y(u)]);
  const dir = m ? [1, m.value] : [0, 1];
  const verified = chords.length > 0 && chords.every(([u, w]) => Math.abs(u * dir[1] - w * dir[0]) < 2e-3 * Math.hypot(u, w) * Math.hypot(dir[0], dir[1]));
  return {
    question: `נתונה העקומה ${given(p)}. מצאו את משוואת המשיק לעקומה בנקודה שבה $t=${at}$${exact && !s.singular ? ", ובדקו אם היא קמורה שם" : ""}.`,
    steps: n.steps, verified, picture: picture(p, [{ x: x0.value, y: y0.value, name: "P" }], [{ x: x0.value, y: y0.value, dx: dir[0], dy: dir[1] }]),
  };
}

export function flat(p: Param): Answer {
  const n = new Notes();
  const [dx, dy] = derivatives(n, p);
  const { from, to } = p.range;
  const [X, Y] = xy(p);
  const [zx, zy] = [dx, dy].map((e) => (isZero(e) ? [] : zeros(f(e, "t"), from, to)));
  const both = zx.filter((t) => zy.some((u) => Math.abs(u - t) < 1e-6));
  const only = (list: number[]) => list.filter((t) => !both.some((u) => Math.abs(u - t) < 1e-6));
  const [level_, wall] = [only(zy), only(zx)];
  if (level_.length + wall.length + both.length > 24) throw new NoWay("יש יותר מדי נקודות בטווח הזה. אפשר לצמצם אותו");
  const points = (list: number[]) => {
    const seen: string[] = [];
    for (const t of list) { const s = pointTex(valueAt(p.at[0], "t", t), valueAt(p.at[1], "t", t)); if (!seen.includes(s)) seen.push(s); }
    return seen;
  };
  const roots = (list: readonly number[], name: string) => (list.length ? `t=${list.map(numTex).join(",\\ ")}` : r`\text{אין פתרון בטווח}`).replace(/^/, `${name}=0\\ \\Longrightarrow\\ `);
  n.aside("משיק אופקי כש-$y'(t)=0$ ו-$x'(t)\\ne0$, ואנכי כש-$x'(t)=0$ ו-$y'(t)\\ne0$", r`\frac{dy}{dx}=\frac{y'(t)}{x'(t)}`);
  if (!isZero(dy)) n.say("מאפסים את $y'$", roots(zy, tex(dy)));
  if (!isZero(dx)) n.say("מאפסים את $x'$", roots(zx, tex(dx)));
  const flats = [...level_];
  const walls = [...wall];
  for (const t of both) {
    let s: ReturnType<typeof slope> | null = null;
    try { s = slope(dx, dy, t); } catch { /* a corner */ }
    const at = numTex(t);
    if (!s) n.tell(`ב-$t=${at}$ שתי הנגזרות מתאפסות, ואין שם משיק אחד.`);
    else {
      n.say(`ב-$t=${at}$ שתי הנגזרות מתאפסות, ולכן בודקים את הגבול`, r`\lim_{t\to ${at}}\frac{${tex(dy)}}{${tex(dx)}}=${s.value === null ? r`\pm\infty` : numTex(s.value)}`);
      if (s.value === null) walls.push(t);
      else if (Math.abs(s.value) < 1e-9) flats.push(t);
    }
  }
  const [H, V] = [points(flats.sort((a, b) => a - b)), points(walls.sort((a, b) => a - b))];
  n.say("נקודות עם משיק אופקי", H.length ? H.join(",\\quad ") : r`\text{אין}`);
  n.say("נקודות עם משיק אנכי", V.length ? V.join(",\\quad ") : r`\text{אין}`);
  const good = [...flats.map((t) => [t, 1] as const), ...walls.map((t) => [t, 0] as const)].every(([t, k]) => {
    const h = 1e-4;
    return [-h, h].every((e) => { const [u, w] = [X(t + e) - X(t), Y(t + e) - Y(t)]; return !Number.isFinite(u + w) || Math.abs(k ? w : u) < 3e-3 * Math.hypot(u, w); });
  });
  return {
    question: `נתונה העקומה ${given(p)}, $${rangeTex(p)}$. באילו נקודות המשיק לעקומה אופקי, ובאילו הוא אנכי?`,
    steps: n.steps, verified: good, picture: picture(p, [...flats, ...walls].map((t) => ({ x: X(t), y: Y(t), name: "" }))),
  };
}

export function length(p: Param): Answer {
  const n = new Notes();
  const [dx, dy] = derivatives(n, p);
  const form = lengthSteps(n, [dx, dy], "t", p.range, r`L=\int_{\alpha}^{\beta}\sqrt{x'(t)^2+y'(t)^2}\,dt`, "נוסחת האורך");
  // the length of a line with many corners on the curve
  const [X, Y] = xy(p);
  const { from, to } = p.range;
  const N = 20000;
  let s = 0;
  for (let i = 0; i < N; i++) { const [u, w] = [i, i + 1].map((k) => from + ((to - from) * k) / N); s += Math.hypot(X(w) - X(u), Y(w) - Y(u)); }
  return {
    question: `חשבו את אורך העקומה ${given(p)}, $${rangeTex(p)}$.`, steps: n.steps,
    verified: form === null || (form !== undefined && close(evaluate(form, {}), s, 1e-5)), form: form ?? null, picture: picture(p),
    note: form === null ? "אין לכלי קדומה לאינטגרל הזה, ולכן האורך חושב מספרית." : undefined,
  };
}

export function area(p: Param): Answer {
  const n = new Notes();
  const { from, to } = p.range;
  const [X, Y] = xy(p);
  const closed = close(X(from), X(to), 1e-7) && close(Y(from), Y(to), 1e-7);
  const [dx, dy] = p.at.map((e) => d(e, "t"));
  let inside: Expr;
  if (closed) {
    n.say("גוזרים כל רכיב לפי $t$", `x'(t)=${tex(dx)},\\qquad y'(t)=${tex(dy)}`);
    inside = neat(scaled(0.5, bin("-", times(p.at[0], dy), times(p.at[1], dx))));
    const raw = neat(bin("-", times(p.at[0], dy), times(p.at[1], dx)));
    n.say("העקומה סגורה. השטח שבתוכה", r`S=\left|\frac12\int_{\alpha}^{\beta}\left(x\,y'-y\,x'\right)dt\right|`);
    n.say("מחשבים את האינטגרנד", `x\\,y'-y\\,x'=${factor(p.at[0])}\\cdot ${factor(dy)}-${factor(p.at[1])}\\cdot ${factor(dx)}=${tex(raw)}`);
  } else {
    if (zeros(f(dx, "t"), from, to).some((t) => t > from + 1e-5 && t < to - 1e-5 && f(dx, "t")(t - 1e-3) * f(dx, "t")(t + 1e-3) < 0)) throw new NoWay("בטווח הזה x חוזר אחורה, ולכן השטח שמתחת לעקומה לא מוגדר היטב. צריך טווח שבו x רק גדל או רק קטן, או עקומה סגורה");
    const s = zeros(Y, from, to).filter((t) => t > from + 1e-5 && t < to - 1e-5 && Y(t - 1e-3) * Y(t + 1e-3) < 0);
    if (s.length) throw new NoWay(`העקומה חוצה את ציר x בתוך הטווח, ב-t = ${s.map((t) => Number(t.toFixed(3))).join(", ")}. צריך לחלק שם את הטווח`);
    n.say("השטח בין העקומה לציר $x$: מחליפים את $dx$ ב-$x'(t)\\,dt$", r`S=\left|\int y\,dx\right|=\left|\int_{\alpha}^{\beta}y(t)\,x'(t)\,dt\right|,\qquad x'(t)=${tex(dx)}`);
    inside = neat(times(p.at[1], dx));
    n.say("האינטגרנד", `y(t)\\,x'(t)=${factor(p.at[1])}\\cdot ${factor(dx)}=${tex(inside)}`);
  }
  const all = nested(inside, [level("t", from, to)], n);
  const value = Math.abs(all.value);
  if (all.value < 0) n.tell(closed ? "יצא מספר שלילי כי העקומה מצוירת עם כיוון השעון. השטח הוא הערך המוחלט." : "יצא מספר שלילי, בגלל הכיוון שבו $x$ משתנה או כי העקומה מתחת לציר. השטח הוא הערך המוחלט.");
  const form = all.form && (all.value < 0 ? neat(scaled(-1, all.form)) : all.form);
  n.say("השטח", `S${writes(value, form)}`);
  // the same area by thin trapezoids or triangles
  const N = 8000;
  let s = 0;
  for (let i = 0; i < N; i++) {
    const [u, w] = [i, i + 1].map((k) => from + ((to - from) * k) / N);
    s += closed ? (X(u) * Y(w) - X(w) * Y(u)) / 2 : ((Y(u) + Y(w)) / 2) * (X(w) - X(u));
  }
  return {
    question: closed ? `חשבו את השטח שבתוך העקומה הסגורה ${given(p)}, $${rangeTex(p)}$.` : `חשבו את השטח שבין העקומה ${given(p)}, $${rangeTex(p)}$, לבין ציר $x$.`,
    steps: n.steps, verified: close(Math.abs(s), value, 1e-4), note: all.note, form, picture: picture(p),
  };
}

/** p + c·fn(u)^k */
function wave(e: Expr): { p: number; c: number; fn: string; u: Expr; k: number } | null {
  const ts = termsOf(e);
  const p = ts.filter((t) => !hasVariable(t)).reduce((s, t) => s + evaluate(t, {}), 0);
  const rest = ts.filter(hasVariable);
  if (rest.length !== 1) return null;
  const { c, items } = factorsOf(rest[0]);
  const [i] = items;
  return items.length === 1 && i.base.t === "call" && Number.isInteger(i.power) ? { p, c, fn: i.base.fn, u: i.base.args[0], k: i.power } : null;
}
const [Xv, Yv] = [variable("x"), variable("y")];
export function cartesian(p: Param): Answer {
  const n = new Notes();
  const { from, to } = p.range;
  const [X, Y] = xy(p);
  const ask = `נתונה העקומה ${given(p)}, $${rangeTex(p)}$. מצאו משוואה של העקומה ב-$x$ ו-$y$ בלי $t$.`;
  const samples = Array.from({ length: 41 }, (_, i) => from + ((to - from) * (i + 0.5)) / 41);
  const holds = (e: Expr) => samples.every((t) => Math.abs(evaluate(e, { x: X(t), y: Y(t) })) < 1e-7 * (1 + X(t) ** 2 + Y(t) ** 2));
  const [a, b] = p.at.map(wave);
  const pairOf = (fn: string, gn: string, k: number) => a && b && ((a.fn === fn && b.fn === gn) || (a.fn === gn && b.fn === fn)) && a.k === k && b.k === k && JSON.stringify(a.u) === JSON.stringify(b.u);
  const alone = (v: Expr, w: NonNullable<typeof a>) => neat(scaled(1 / w.c, bin("-", v, constant(w.p))));
  const show = (w: NonNullable<typeof a>) => tex(w.k > 1 ? bin("^", call(w.fn, w.u), num(w.k)) : call(w.fn, w.u));
  if (a && b && (pairOf("cos", "sin", 1) || pairOf("cos", "sin", 3) || pairOf("cosh", "sinh", 1))) {
    n.say("מבודדים את שתי הפונקציות", `${show(a)}=${tex(alone(Xv, a))},\\qquad ${show(b)}=${tex(alone(Yv, b))}`);
    const u = tex(a.u);
    const wide = (e: Expr, k: number): Expr => (k === 1 ? square(e) : bin("^", e, bin("/", num(2), num(3))));
    const squares = [wide(alone(Xv, a), a.k), wide(alone(Yv, b), b.k)];
    const hyper = a.fn.endsWith("h");
    const first = hyper && a.fn === "sinh" ? [squares[1], squares[0]] : squares;
    const written = [[Xv, a], [Yv, b]].map(([v, w]) => { const W = w as NonNullable<typeof a>; const top = tex(W.p ? neat(bin("-", v as Expr, constant(W.p))) : (v as Expr)); const base = W.p ? `\\left(${top}\\right)` : top; const q = Math.abs(W.c); return a.k === 3 ? (q === 1 ? `${base}^{\\frac23}` : `\\left(\\frac{${top}}{${numTex(q)}}\\right)^{\\frac23}`) : q === 1 ? `${base}^2` : `\\frac{${base}^2}{${numTex(q * q)}}`; });
    const order = hyper && a.fn === "sinh" ? [written[1], written[0]] : written;
    const one = hyper ? `\\cosh^2 ${u}-\\sinh^2 ${u}=1` : `\\sin^2 ${u}+\\cos^2 ${u}=1`;
    n.aside("משתמשים בזהות", one);
    const equal = a.k === 1 && !hyper && Math.abs(Math.abs(a.c) - Math.abs(b.c)) < 1e-12;
    const answer = equal ? `${written.map((s) => s.replace(/^\\frac\{(.*)\}\{[^{}]*\}$/, "$1")).join("+")}=${numTex(a.c * a.c)}` : `${order[0]}${hyper ? "-" : "+"}${order[1]}=1`;
    const kind = a.k === 3 ? (Math.abs(a.c) === Math.abs(b.c) ? "אסטרואידה" : "אסטרואידה מתוחה") : hyper ? "היפרבולה. מתקבל רק ענף אחד שלה" : equal ? "מעגל" : "אליפסה";
    n.say(a.k === 3 ? "מוציאים שורש שלישי, מעלים בריבוע ומחברים" : hyper ? "מעלים בריבוע ומחסרים" : "מעלים בריבוע ומחברים", answer);
    const turn = Math.abs(evaluate(a.u, { t: to }) - evaluate(a.u, { t: from }));
    n.tell(`זו ${kind}.${!hyper && turn < 2 * Math.PI - 1e-6 ? " בטווח הנתון מתקבל רק חלק ממנה." : ""}`);
    const check = a.k === 3 ? samples.every((t) => close(Math.cbrt((X(t) - a.p) / a.c) ** 2 + Math.cbrt((Y(t) - b.p) / b.c) ** 2, 1, 1e-8)) : holds(bin("-", hyper ? bin("-", first[0], first[1]) : bin("+", first[0], first[1]), num(1)));
    return { question: ask, steps: n.steps, verified: check, picture: picture(p) };
  }
  // t from one of the equations, into the other
  const order = [0, 1].sort((i, j) => (toPoly(p.at[i], "t")?.length ?? 9) - (toPoly(p.at[j], "t")?.length ?? 9));
  for (const i of order) {
    const own = [Xv, Yv][i];
    const name = ["x", "y"][i];
    const other = ["y", "x"][i];
    if (!hasVariable(p.at[i])) {
      n.say(`הרכיב הזה קבוע, ולכן זה ישר ${i ? "אופקי" : "אנכי"}`, `${name}=${tex(p.at[i])}`);
      return { question: ask, steps: n.steps, verified: true, picture: picture(p) };
    }
    let list: Expr[] = [];
    try { list = inverses(p.at[i], "t", own); } catch { continue; }
    const back = list.find((e) => samples.every((t) => close(evaluate(e, { x: X(t), y: Y(t) }), t, 1e-7)));
    if (!back) continue;
    const g = neat(substitute(p.at[1 - i], "t", back));
    if (!samples.every((t) => close(evaluate(g, { x: X(t), y: Y(t) }), [X, Y][1 - i](t), 1e-7))) continue;
    n.say(`מבודדים את $t$ מהמשוואה של $${name}$`, `${name}=${tex(p.at[i])}\\ \\Longrightarrow\\ t=${tex(neat(back))}`);
    n.say(`מציבים במשוואה של $${other}$`, `${other}=${tex(g)}`);
    const ends = [from, to].map([X, Y][i]).sort((s, t) => s - t);
    if (ends.every(Number.isFinite)) n.say(`הטווח של $${name}$, לפי הטווח של $t$`, `${numTex(ends[0])}\\le ${name}\\le ${numTex(ends[1])}`);
    return { question: ask, steps: n.steps, verified: true, picture: picture(p) };
  }
  throw new NoWay("הכלי לא מצא דרך להיפטר מ-t. הוא יודע לבודד את t מאחת המשוואות, או להשתמש ב-sin²+cos²=1 וב-cosh²−sinh²=1");
}

export function curvature(p: Param, t0: number): Answer {
  inRange(p, t0);
  const n = new Notes();
  const [dx, dy] = derivatives(n, p);
  const [ax, ay] = [dx, dy].map((e) => d(e, "t"));
  n.say("גוזרים שוב", `x''(t)=${tex(ax)},\\qquad y''(t)=${tex(ay)}`);
  const at = numTex(t0);
  const [a, b, u, w] = [dx, dy, ax, ay].map((e) => valueAt(e, "t", t0));
  if (Math.hypot(a.value, b.value) < 1e-9) throw new NoWay("בנקודה הזאת שתי הנגזרות מתאפסות, והעקמומיות לא מוגדרת");
  n.aside("נוסחת העקמומיות", r`\kappa=\frac{\left|x'y''-y'x''\right|}{\left(x'^2+y'^2\right)^{3/2}}`);
  n.say(`הערכים ב-$t=${at}$`, `x'${a.equal},\\quad y'${b.equal},\\quad x''${u.equal},\\quad y''${w.equal}`);
  const top = valueAt(neat(bin("-", times(a.expr, w.expr), times(b.expr, u.expr))), "t", 0);
  const low = valueAt(neat(bin("+", square(a.expr), square(b.expr))), "t", 0);
  const k = Math.abs(top.value) / low.value ** 1.5;
  const K = valueAt(constant(k), "t", 0);
  n.say("מציבים", r`\kappa=\frac{\left|${inBrackets(a.tex)}\cdot ${inBrackets(w.tex)}-${inBrackets(b.tex)}\cdot ${inBrackets(u.tex)}\right|}{\left(${powerBase(a.tex)}^2+${powerBase(b.tex)}^2\right)^{3/2}}=\frac{${valueAt(constant(Math.abs(top.value)), "t", 0).tex}}{${powerBase(low.tex)}^{3/2}}${K.equal}`);
  const R = k > 1e-12 ? valueAt(constant(1 / k), "t", 0) : null;
  if (R) n.say("רדיוס העקמומיות, כלומר הרדיוס של המעגל שהכי צמוד לעקומה בנקודה", `R=\\frac{1}{\\kappa}${R.equal}`);
  else n.tell("העקמומיות היא 0: בנקודה הזאת העקומה כמעט ישרה.");
  // the circle through three close points
  const [X, Y] = xy(p);
  const h = 1e-3;
  const [A, B, C] = [t0 - h, t0, t0 + h].map((t) => [X(t), Y(t)]);
  const len = (P: number[], Q: number[]) => Math.hypot(P[0] - Q[0], P[1] - Q[1]);
  const near = (2 * Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]))) / (len(A, B) * len(B, C) * len(A, C));
  const x0 = valueAt(p.at[0], "t", t0);
  const y0 = valueAt(p.at[1], "t", t0);
  const side = Math.sign(top.value);
  const v = Math.hypot(a.value, b.value);
  const centre = R && [x0.value - (side * b.value * R.value) / v, y0.value + (side * a.value * R.value) / v];
  const base = picture(p, [{ x: x0.value, y: y0.value, name: "P" }]);
  const [cx, cy] = centre || [0, 0];
  const round = centre && 1 / k < 50 ? curvePicture([{ x: X, y: Y, from: p.range.from, to: p.range.to }, { x: (t) => cx + Math.cos(t) / k, y: (t) => cy + Math.sin(t) / k, from: 0, to: 2 * Math.PI, color: "#e8590c" }], [{ x: x0.value, y: y0.value, name: "P" }]) : base;
  return {
    question: `מצאו את העקמומיות של העקומה ${given(p)} בנקודה שבה $t=${at}$.`, steps: n.steps,
    verified: !Number.isFinite(near) || close(near, k, 1e-3), picture: round ?? base,
  };
}
export const speedOf = (p: Param) => { const v = p.at.map((e) => d(e, "t")); return (t: number) => Math.hypot(...v.map((e) => evaluate(e, { t }))); };
export const lengthNumber = (p: Param) => quad(speedOf(p), p.range.from, p.range.to);
export { T, before, total, vector };
