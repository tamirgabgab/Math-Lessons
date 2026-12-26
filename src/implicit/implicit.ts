import { factorsOf, tidy as tidyOne } from "../analysis/factors";
import { hasVariable, scaled, termsOf, total } from "../analysis/poly";
import { drawFigure } from "../analytic/figure";
import { inBrackets, lineTex, numTex, pointTex, throughTex, valueAt, type Value } from "../curves/common";
import { bin, call, evaluate, neg, num, variable, type Expr } from "../investigate/expr";
import { isNothing, partial, tex as written, tidy } from "../multi/common";
import { solvePoints } from "../multi/pair";
import type { Skeleton } from "../probability/shapes";
import { field, level } from "../sim/contour";
import { readIn } from "../stats/read";
import { Notes, NoWay } from "../steps/common";
import { derivativeOf, overOne } from "../steps/derivative";

/** Implicit differentiation: y is a function of x that is only given by an equation. */

const r = String.raw;
const tex = (e: Expr) => written(e).trim();
export interface Answer { question: string; steps: Notes["steps"]; verified: boolean; note?: string; picture?: Skeleton[] }
export interface Implicit { L: Expr; R: Expr; F: Expr; tex: string }
export function readImplicit(latex: string): Implicit {
  const sides = latex.split("=");
  if (sides.length !== 2 || !sides.every((s) => s.trim())) throw new NoWay("כותבים משוואה עם x ו-y, למשל x^2+y^2=25");
  const [L, R] = sides.map((s) => readIn(s, ["x", "y"], "none").e);
  const F = bin("-", L, R);
  if (isNothing(partial(F, "y"))) throw new NoWay("במשוואה אין y, ולכן אין מה לגזור");
  return { L, R, F, tex: `${tex(L)}=${tex(R)}` };
}
const at = (e: Expr, x: number, y: number) => evaluate(e, { x, y });
const minus = (e: Expr) => tidy(neg(e));
const signed = (t: string, i: number) => `${i && !t.startsWith("-") ? "+" : ""}${t}`;
const times = (e: Expr, letter: string) => {
  const t = tex(e);
  return t === "1" ? letter : t === "-1" ? `-${letter}` : `${inBrackets(t).replace(/^\\left\((-[^+]*)\\right\)$/, "$1")}\\,${letter}`;
};
/** One side after the derivative: y² → 2y·y'. */
function side(e: Expr, prime: string, extra = ""): string {
  const out: string[] = [];
  for (const t of termsOf(e)) {
    const [a, b] = [partial(t, "x"), partial(t, "y")];
    if (!isNothing(a)) out.push(extra ? times(a, extra) : tex(a));
    if (!isNothing(b)) out.push(times(b, prime));
  }
  return out.length ? out.map(signed).join("") : "0";
}
const PRIME = "y'";
/** The derivative as an expression in x and y, with the way to it. */
export function slopeSteps(n: Notes, { L, R, F }: Implicit): { g: Expr; P: Expr; Q: Expr } {
  n.say("גוזרים את שני האגפים לפי $x$. $y$ הוא פונקציה של $x$, ולכן כל נגזרת שלו מוכפלת ב-$y'$", `${side(L, PRIME)}=${side(R, PRIME)}`);
  const [P, Q] = [partial(F, "x"), partial(F, "y")];
  const top = minus(P);
  n.say("מעבירים לצד אחד את האיברים עם $y'$ ומוציאים גורם משותף", isNothing(P) ? `${times(Q, PRIME)}=0` : `${times(Q, PRIME)}=${tex(top)}`);
  const g = isNothing(P) ? num(0) : tidy(bin("/", top, Q));
  n.say("מחלקים", `y'=${tex(g)}`);
  return { g, P, Q };
}
/** The y values on the curve above x. */
export function above(F: Expr, x: number): number[] {
  const f = (y: number) => at(F, x, y);
  const out: number[] = [];
  const N = 4000;
  for (let i = 0; i < N; i++) {
    let [lo, hi] = [-20.0131 + (40 * i) / N, -20.0131 + (40 * (i + 1)) / N];
    const [p, q] = [f(lo), f(hi)];
    if (!Number.isFinite(p + q) || p * q > 0) continue;
    for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (f(m) * f(lo) > 0) lo = m; else hi = m; }
    if (Math.abs(f(lo)) < 1e-6 * (1 + Math.abs(p) + Math.abs(q))) out.push(Math.abs(lo) < 1e-9 ? 0 : lo);
  }
  return out;
}
export interface Spot { x: number; y: number }
/** The point of the question. An empty y is found from the equation when there is only one. */
export function spotOn(E: Implicit, x: number, y: number | null): Spot {
  if (y !== null) {
    const off = Math.abs(at(E.L, x, y) - at(E.R, x, y));
    if (!(off < 1e-6 * (1 + Math.abs(at(E.L, x, y))))) throw new NoWay(`הנקודה לא נמצאת על העקומה: באגף שמאל יוצא $${numTex(at(E.L, x, y))}$ ובאגף ימין $${numTex(at(E.R, x, y))}$`);
    return { x, y };
  }
  const ys = above(E.F, x);
  if (!ys.length) throw new NoWay("אין על העקומה נקודה עם x כזה");
  if (ys.length > 1) throw new NoWay(`יש על העקומה כמה נקודות עם x כזה: $y=${ys.slice(0, 6).map(numTex).join(",\\ ")}$. צריך לכתוב גם את y`);
  return { x, y: ys[0] };
}
const value = (e: Expr, p: Spot): Value => {
  const v = at(e, p.x, p.y);
  return valueAt(evaluateTo(v), "t", 0);
};
const evaluateTo = (v: number) => valueAt(num(v), "t", 0).expr;
/** The slope measured on the curve itself, by two close points. */
function measured(F: Expr, p: Spot): number | null {
  const near = (x: number) => {
    let y = p.y;
    for (let k = 0; k < 60; k++) {
      const h = 1e-6;
      const d = (at(F, x, y + h) - at(F, x, y - h)) / (2 * h);
      const next = y - at(F, x, y) / d;
      if (!Number.isFinite(next)) return null;
      if (Math.abs(next - y) < 1e-14) return next;
      y = next;
    }
    return Math.abs(at(F, x, y)) < 1e-9 ? y : null;
  };
  const h = 1e-4;
  const [a, b] = [near(p.x - h), near(p.x + h)];
  return a === null || b === null ? null : (b - a) / (2 * h);
}
const fits = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 1e-4 * (1 + Math.abs(b));
/** The curve near the point, by marching squares. */
export function implicitPicture(F: Expr, points: readonly { p: Spot; name: string }[] = [], slopes: readonly (number | null)[] = []): Skeleton[] | undefined {
  const f = (x: number, y: number) => at(F, x, y);
  let best: ReturnType<typeof level> = [];
  let size = 5;
  const reach = Math.max(2, ...points.map(({ p }) => Math.max(Math.abs(p.x), Math.abs(p.y)))) * 1.6;
  for (const s of [reach, 2 * reach, 5, 10]) {
    const chains = level(field(f, { left: -s, right: s, bottom: -s, top: s, nx: 90, ny: 90 }), 0).filter((c) => c.length > 3);
    // a closed curve that is whole is better than a piece of it
    const whole = chains.length > 0 && chains.flat().every(([x, y]) => Math.abs(x) < 0.97 * s && Math.abs(y) < 0.97 * s);
    if (!best.length || whole) { best = chains; size = s; }
    if (whole) break;
  }
  if (!best.length) return undefined;
  const lines = points.flatMap(({ p }, i) => {
    const m = slopes[i];
    if (m === undefined) return [];
    const k = (0.5 * size) / (m === null ? 1 : Math.hypot(1, m));
    return [{ ps: m === null ? [{ x: p.x, y: p.y - k }, { x: p.x, y: p.y + k }] : [{ x: p.x - k, y: p.y - k * m }, { x: p.x + k, y: p.y + k * m }], color: "#e03131" }];
  });
  return drawFigure({ curves: [], points: points.map(({ p, name }) => ({ p, name })), traces: [...best.map((c) => ({ ps: c.map(([x, y]) => ({ x, y })), color: "#1971c2" })), ...lines] });
}
const ofPoint = (p: Spot) => pointTex(evaluateToValue(p.x), evaluateToValue(p.y));
const evaluateToValue = (v: number) => valueAt(num(v), "t", 0);

export function derivative(E: Implicit, p: Spot | null): Answer {
  const n = new Notes();
  const { g } = slopeSteps(n, E);
  let verified = true;
  let m: number | null = null;
  if (p) {
    const v = value(g, p);
    if (!Number.isFinite(v.value)) throw new NoWay("המכנה של y' מתאפס בנקודה הזאת. שם המשיק אנכי, או שאין משיק אחד");
    n.say(`מציבים את הנקודה $${ofPoint(p)}$`, `y'${v.equal}`);
    verified = fits(measured(E.F, p), v.value);
    m = v.value;
  } else verified = checkOnCurve(E.F, g);
  return {
    question: r`נתונה המשוואה $${E.tex}$. מצאו את $y'=\frac{dy}{dx}$${p ? `, וחשבו אותו בנקודה $${ofPoint(p)}$` : ""}.`, steps: n.steps, verified,
    picture: implicitPicture(E.F, p ? [{ p, name: "P" }] : [], p ? [m] : []),
  };
}
/** Points on the curve, for checks. */
export function onCurve(F: Expr): Spot[] {
  for (const s of [3, 6, 1.5, 12]) {
    const chains = level(field((x, y) => at(F, x, y), { left: -s, right: s * 1.03, bottom: -s * 1.01, top: s, nx: 60, ny: 60 }), 0);
    const ps = chains.flat().filter((_, i) => i % 7 === 3).map(([x, y]) => ({ x, y }));
    const own = ps.map((p) => { const y = above(F, p.x).sort((a, b) => Math.abs(a - p.y) - Math.abs(b - p.y))[0]; return y === undefined ? null : { x: p.x, y }; }).filter((q): q is Spot => q !== null);
    if (own.length > 4) return own.slice(0, 14);
  }
  return [];
}
function checkOnCurve(F: Expr, g: Expr): boolean {
  const tests = onCurve(F).map((p) => [measured(F, p), at(g, p.x, p.y)] as const).filter(([a, b]) => a !== null && Number.isFinite(b) && Math.abs(b) < 20);
  return tests.length > 2 && tests.filter(([a, b]) => Math.abs(a! - b) < 1e-3 * (1 + Math.abs(b))).length >= tests.length - 1;
}

export function tangentLine(E: Implicit, p: Spot): Answer {
  const n = new Notes();
  const [x0, y0] = [evaluateToValue(p.x), evaluateToValue(p.y)];
  n.say("בודקים שהנקודה על העקומה: מציבים במשוואה", `${numTex(at(E.L, p.x, p.y))}=${numTex(at(E.R, p.x, p.y))}`);
  const { g, P, Q } = slopeSteps(n, E);
  const [a, b] = [at(P, p.x, p.y), at(Q, p.x, p.y)];
  if (Math.abs(a) < 1e-9 && Math.abs(b) < 1e-9) throw new NoWay("בנקודה הזאת המונה והמכנה של y' מתאפסים. העקומה חותכת שם את עצמה או שיש לה חוד, ואין משיק אחד");
  let verified = true;
  let m: number | null = null;
  if (Math.abs(b) < 1e-9) {
    n.say("בנקודה הזאת המכנה מתאפס והמונה לא: המשיק אנכי", `x=${x0.tex}`);
    const flipped = (y: number) => above2(E.F, y, p.x);
    const [u, w] = [flipped(p.y - 1e-4), flipped(p.y + 1e-4)];
    verified = u !== null && w !== null && Math.abs(u - w) < 1e-5;
    n.say("הנורמל (הישר המאונך למשיק) אופקי", `y=${y0.tex}`);
  } else {
    const v = value(g, p);
    m = v.value;
    n.say(`השיפוע בנקודה $${pointTex(x0, y0)}$`, `m=y'${v.equal}`);
    n.say("משוואת המשיק", `${throughTex(x0, y0, v)}\\ \\Longrightarrow\\ ${lineTex(x0, y0, v)}`);
    const back = Math.abs(m) < 1e-12 ? null : evaluateToValue(-1 / m);
    n.say("הנורמל (הישר המאונך למשיק) עם השיפוע $-\\frac1m$", lineTex(x0, y0, back));
    verified = fits(measured(E.F, p), m);
  }
  return { question: `מצאו את משוואת המשיק ואת משוואת הנורמל לעקומה $${E.tex}$ בנקודה $${pointTex(x0, y0)}$.`, steps: n.steps, verified, picture: implicitPicture(E.F, [{ p, name: "P" }], [m]) };
}
/** x on the curve at the height y, near x0. */
function above2(F: Expr, y: number, x0: number): number | null {
  let x = x0;
  for (let k = 0; k < 80; k++) {
    const h = 1e-6;
    const next = x - at(F, x, y) / ((at(F, x + h, y) - at(F, x - h, y)) / (2 * h));
    if (!Number.isFinite(next)) return null;
    if (Math.abs(next - x) < 1e-13) return next;
    x = next;
  }
  return x;
}

export function second(E: Implicit, p: Spot | null): Answer {
  const n = new Notes();
  const { g } = slopeSteps(n, E);
  const whole = overOne(g, "#");
  // −x/y is (−x)/y
  const one = whole.t === "neg" && whole.a.t === "bin" && whole.a.op === "/" ? bin("/", minus(whole.a.a), whole.a.b) : whole;
  const quotient = one.t === "bin" && one.op === "/" && hasVariable(one.b);
  const inner = (e: Expr) => { const s = side(e, PRIME); return /[+-]/.test(s.slice(1)) || s.startsWith("-") ? `\\left(${s}\\right)` : s; };
  if (quotient) n.say("גוזרים שוב לפי $x$, בכלל המנה. גם כאן כל $y$ נותן $y'$", r`y''=\frac{${inner(one.a)}\cdot ${inBrackets(tex(one.b))}-${inBrackets(tex(one.a))}\cdot ${inner(one.b)}}{${/^[a-z]$/.test(tex(one.b)) ? tex(one.b) : `\\left(${tex(one.b)}\\right)`}^2}`);
  else n.say("גוזרים שוב לפי $x$. גם כאן כל $y$ נותן $y'$", `y''=${side(g, PRIME)}`);
  const y2 = tidy(bin("+", partial(g, "x"), bin("*", partial(g, "y"), g)));
  const long = tex(y2).length > 150;
  const fractioned = overOne(y2, "#");
  const points = onCurve(E.F);
  const raw = fractioned;
  const over = raw.t === "neg" && raw.a.t === "bin" && raw.a.op === "/" ? bin("/", neg(raw.a.a), raw.a.b) : raw;
  let same = false;
  let simple = y2;
  if (over.t === "bin" && over.op === "/" && hasVariable(over.a) && points.length > 3) {
    const ks = points.map((q) => at(over.a, q.x, q.y)).filter(Number.isFinite);
    if (ks.length > 3 && ks.every((k) => Math.abs(k - ks[0]) < 1e-6 * (1 + Math.abs(k)))) {
      same = true;
      n.say(`מציבים $y'=${tex(g)}$ ומפשטים`, `y''=${tex(fractioned)}`);
      simple = bin("/", valueAt(num(Number(ks[0].toFixed(9))), "t", 0).expr, over.b);
      n.say(`המונה הוא קבוע על העקומה, לפי המשוואה $${E.tex}$`, `y''=${tex(tidy(simple))}`);
    }
  }
  if (!same && long && p) n.tell("כדי לקבל ערך בנקודה לא צריך לפשט: מציבים בביטוי הזה את הנקודה ואת הערך של $y'$ בה.");
  else if (!same) n.say(`מציבים $y'=${tex(g)}$ ומפשטים`, `y''=${tex(y2)}`);
  const h = 1e-3;
  const curved = (q: Spot): number | null => {
    const near = (x: number) => above(E.F, x).sort((a, b) => Math.abs(a - q.y) - Math.abs(b - q.y))[0];
    const [a, b] = [near(q.x - h), near(q.x + h)];
    return a === undefined || b === undefined ? null : (a + b - 2 * q.y) / (h * h);
  };
  let verified: boolean;
  if (p) {
    const v = value(y2, p);
    if (!Number.isFinite(v.value)) throw new NoWay("הנגזרת השנייה לא מוגדרת בנקודה הזאת: המשיק שם אנכי, או שאין משיק אחד");
    n.say(`מציבים את הנקודה $${ofPoint(p)}$`, `y'${value(g, p).equal},\\qquad y''${v.equal}`);
    n.tell(Math.abs(v.value) < 1e-9 ? "הנגזרת השנייה מתאפסת בנקודה." : `לכן ליד הנקודה הגרף ${v.value > 0 ? "קמור (מחייך)" : "קעור (בוכה)"}.`);
    const c = curved(p);
    verified = c !== null && Math.abs(c - v.value) < 2e-2 * (1 + Math.abs(v.value));
  } else {
    const tests = points.map((q) => [curved(q), at(y2, q.x, q.y)] as const).filter(([a, b]) => a !== null && Number.isFinite(b) && Math.abs(b) < 8);
    verified = tests.length > 2 && tests.filter(([a, b]) => Math.abs(a! - b) < 3e-2 * (1 + Math.abs(b))).length >= tests.length - 1;
  }
  return { question: `נתונה המשוואה $${E.tex}$. מצאו את $y'$ ואת $y''$${p ? ` וחשבו אותם בנקודה $${ofPoint(p)}$` : ""}.`, steps: n.steps, verified, picture: implicitPicture(E.F, p ? [{ p, name: "P" }] : [], p ? [at(g, p.x, p.y)] : []) };
}

/** Where the tangent is horizontal, and where it is vertical. */
export function flatPoints(E: Implicit): Answer {
  const n = new Notes();
  const { P, Q } = slopeSteps(n, E);
  const F = tidy(E.F);
  const spots: { p: Spot; slope: number | null }[] = [];
  let verified = true;
  for (const [own, other, title] of [[P, Q, "אופקי"], [Q, P, "אנכי"]] as const) {
    n.aside(own === P ? "משיק **אופקי**: המונה של $y'$ מתאפס, והמכנה לא. פותרים יחד עם משוואת העקומה" : "משיק **אנכי**: המכנה של $y'$ מתאפס, והמונה לא. פותרים יחד עם משוואת העקומה", r`\left\{\begin{array}{l}${tex(own)}=0\\${E.tex}\end{array}\right.`);
    if (!hasVariable(own)) { n.tell(`הביטוי הזה אף פעם לא מתאפס, ולכן אין משיק ${title}.`); continue; }
    const found = solvePoints(own, F, n);
    if (!found.verified) verified = false;
    const good = found.points.filter((q) => Math.abs(at(other, q.x.value, q.y.value)) > 1e-7);
    const bad = found.points.filter((q) => !good.includes(q));
    const write = (list: typeof good) => list.map((q) => r`\left(${tex(q.x.expr)},\ ${tex(q.y.expr)}\right)`).join(",\\quad ");
    n.say(`הנקודות עם משיק ${title}`, good.length ? write(good) : r`\text{אין}`);
    if (bad.length) n.say("בנקודות האלה גם המונה וגם המכנה מתאפסים, ואין שם משיק אחד", write(bad));
    spots.push(...good.map((q) => ({ p: { x: q.x.value, y: q.y.value }, slope: own === P ? 0 : null })));
  }
  return { question: `באילו נקודות על העקומה $${E.tex}$ המשיק אופקי, ובאילו הוא אנכי?`, steps: n.steps, verified, picture: implicitPicture(E.F, spots.slice(0, 8).map((s) => ({ p: s.p, name: "" })), spots.slice(0, 8).map((s) => s.slope)) };
}

/** y = f(x)^g(x), or a long product: first ln, then the derivative. */
export function logarithmic(latex: string): Answer {
  const body = latex.replace(/^\s*(?:y|[a-z]\s*(?:\\left)?\(\s*x\s*(?:\\right)?\))\s*=/, "");
  if (/=/.test(body)) throw new NoWay("כאן צריך פונקציה של x, למשל y=x^x");
  const f = readIn(body, ["x"], "none").e;
  if (!hasVariable(f)) throw new NoWay("הפונקציה קבועה, והנגזרת שלה 0");
  const n = new Notes();
  const ln = (e: Expr): Expr => call("ln", e);
  let parts: Expr[];
  if (f.t === "bin" && f.op === "^" && hasVariable(f.b)) parts = f.a.t === "var" && f.a.name === "e" ? [f.b] : [bin("*", f.b, ln(f.a))];
  else {
    const { c, items } = factorsOf(f);
    if (items.length < 2 && Math.abs(c - 1) < 1e-12) throw new NoWay("לפונקציה הזאת נגזרת רגילה פשוטה יותר. הדרך הזאת מתאימה לחזקה כמו x^x או למכפלה של כמה גורמים");
    parts = [...(Math.abs(Math.abs(c) - 1) > 1e-12 ? [ln(num(Math.abs(c)))] : []), ...items.map((i) => (i.base.t === "bin" && i.base.op === "^" && hasVariable(i.base.b) ? scaled(i.power, bin("*", i.base.b, ln(i.base.a))) : scaled(i.power, ln(i.base))))];
  }
  const t = tex(f);
  const right = total(parts);
  n.say("מפעילים $\\ln$ על שני האגפים (בתחום שבו הביטויים חיוביים) ומשתמשים בחוקי הלוגריתמים", r`\ln y=\ln\left(${t}\right)=${tex(right)}`);
  const d = parts.map((e) => derivativeOf(e, "x"));
  const sum = total(d.filter((e) => hasVariable(e) || Math.abs(evaluate(e, {})) > 1e-12));
  n.say("גוזרים. באגף שמאל $\\left(\\ln y\\right)'=\\frac{y'}{y}$, כי $y$ הוא פונקציה של $x$", r`\frac{y'}{y}=${tex(sum)}`);
  const short = tidyOne(sum, "x");
  const nice = tex(short).length <= tex(sum).length ? short : sum;
  n.say("כופלים ב-$y$ ומציבים אותו חזרה", r`y'=y\left(${tex(nice)}\right)=${inBrackets(t)}\left(${tex(nice)}\right)`);
  const points = [0.4, 0.8, 1.3, 2.1, 2.7].map((x) => {
    const h = 1e-5;
    const [y, a, b] = [0, -h, h].map((e) => evaluate(f, { x: x + e }));
    return [(b - a) / (2 * h), y * evaluate(sum, { x })] as const;
  }).filter(([a, b]) => Number.isFinite(a + b));
  return { question: `גזרו את הפונקציה $y=${t}$ בעזרת גזירה לוגריתמית.`, steps: n.steps, verified: points.length > 1 && points.every(([a, b]) => Math.abs(a - b) < 1e-4 * (1 + Math.abs(b))) };
}
export { side as differentiated };
export const X = variable("x");
