import { type Notes, NoWay, type Solved } from "../steps/common";
import { bin, variable } from "../investigate/expr";
import { bounded, cell, derived, digitsFor, equal, given, Lines, paren, plain, range, small, table, type Fn, type Given } from "./common";

/** An equation f(x) = 0 with a solution between a and b. Everything is solved up to the accuracy eps. */
export interface RootTask { g: Given; a: number; b: number; eps: number; x0?: number; x1?: number }
export interface Answer extends Solved { question: string; /** The approximations, for the drawing. */ xs: number[] }
const r = String.raw;
export const MOST = 60;
export type Method = "bisection" | "newton" | "secant" | "fixed";
export const METHODS: Record<Method, string> = { bisection: "חצייה", newton: "ניוטון-רפסון", secant: "מיתר (סקאנט)", fixed: "נקודת שבת, x = g(x)" };

const show = (g: Given) => g.v;
const f0 = (g: Given) => `${g.tex}=0`;
function checkEnds({ g, a, b, eps }: RootTask) {
  if (!(a < b)) throw new NoWay("צריך a < b");
  if (!(eps > 0 && eps < 1)) throw new NoWay("הדיוק צריך להיות מספר חיובי קטן, למשל 0.001");
  const [fa, fb] = [g.f(a), g.f(b)];
  if (!Number.isFinite(fa) || !Number.isFinite(fb)) throw new NoWay("הפונקציה לא מוגדרת באחד הקצוות");
  if (fa * fb > 0) throw new NoWay(`אין החלפת סימן בקטע: $f(${plain(a, 4)})${equal(fa, 4)}$ ו-$f(${plain(b, 4)})${equal(fb, 4)}$. צריך קטע שבקצותיו לפונקציה יש סימנים שונים`);
  for (let i = 0; i <= 400; i++) if (!Number.isFinite(g.f(a + ((b - a) * i) / 400))) throw new NoWay("הפונקציה לא רציפה בקטע, ולכן אי אפשר להסיק שיש בו פתרון");
  // where the sign changes the function has to be 0, and not to jump
  if (!(Math.abs(g.f(rootOf(g.f, a, b))) <= 1e-4 * (1 + Math.max(Math.abs(fa), Math.abs(fb))))) throw new NoWay("הפונקציה לא רציפה בקטע: הסימן מתחלף בקפיצה, ולא בנקודה שבה הפונקציה מתאפסת");
  return [fa, fb];
}
/** The solution itself, as exact as a computer gets. */
export function rootOf(f: Fn, a: number, b: number): number {
  let [lo, hi] = [a, b];
  if (f(lo) === 0) return lo;
  if (f(hi) === 0) return hi;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (m === lo || m === hi) break; if (f(m) === 0) return m; if (f(m) * f(lo) > 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
export interface Half { a: number; b: number; c: number; fc: number }
export function halves(f: Fn, a: number, b: number, count: number): Half[] {
  const out: Half[] = [];
  let [lo, hi] = [a, b];
  for (let i = 0; i < count; i++) {
    const c = (lo + hi) / 2;
    out.push({ a: lo, b: hi, c, fc: f(c) });
    if (f(c) === 0) break;
    if (f(c) * f(lo) > 0) lo = c; else hi = c;
  }
  return out;
}
export const halvingsNeeded = (a: number, b: number, eps: number) => Math.max(1, Math.ceil(Math.log2((b - a) / eps) - 1e-9));

/** The first line of every method: why there is a solution in the interval. */
function exists(n: Notes, { g, a, b }: RootTask, [fa, fb]: number[]) {
  const v = show(g);
  n.say("פותרים את המשוואה $f(x)=0$, כאשר", `f(${v})=${g.tex}`);
  n.aside("בקצות הקטע הסימנים שונים, והפונקציה רציפה. לפי משפט ערך הביניים יש פתרון בקטע", `f(${plain(a, 6)})${equal(fa, 4)},\\qquad f(${plain(b, 6)})${equal(fb, 4)}`);
}
const question = (t: RootTask, how: string) => `פתרו בקירוב את המשוואה $${f0(t.g)}$ בקטע $\\left[${plain(t.a, 6)},${plain(t.b, 6)}\\right]$ ${how}, בדיוק של $${small(t.eps)}$.`;

export function bisection(t: RootTask): Answer {
  const { g, a, b, eps } = t;
  const n = new Lines();
  exists(n, t, checkEnds(t));
  const d = digitsFor(eps);
  const need = halvingsNeeded(a, b, eps);
  const rows = halves(g.f, a, b, need);
  const [first] = rows;
  const left = first.fc * g.f(a) < 0;
  n.say("הצעד הראשון: האמצע של הקטע", `c_1=\\frac{${plain(a, 6)}+${paren(plain(b, 6))}}{2}=${plain(first.c, d)},\\qquad f(c_1)${equal(first.fc, 5)}`);
  if (first.fc === 0) n.tell("הגענו בדיוק לפתרון.");
  else n.tell(`הסימן של $f(c_1)$ ${left ? "הפוך" : "זהה"} לסימן של $f(a)$, ולכן הפתרון נמצא בחצי ה${left ? "שמאלי" : "ימני"}: ממשיכים עם $\\left[${plain(left ? a : first.c, d)},${plain(left ? first.c : b, d)}\\right]$.`);
  n.aside("חסם השגיאה: הפתרון נמצא בקטע, והקטע מתקצר פי 2 בכל צעד", r`\left|c_n-r\right|\le\frac{b-a}{2^{n}}=\frac{${plain(b - a, 6)}}{2^{n}}`);
  n.say("כמה צעדים צריך לדיוק הזה", r`\frac{${plain(b - a, 6)}}{2^{n}}\le ${small(eps)}\ \Longrightarrow\ n\ge\log_2\frac{${plain(b - a, 6)}}{${small(eps)}}\approx ${plain(Math.log2((b - a) / eps), 2)}\ \Longrightarrow\ n=${need}`);
  n.aside("הטבלה", table(["n", "a_n", "b_n", "c_n", "f(c_n)"], rows.map((q, i) => [String(i + 1), plain(q.a, d), plain(q.b, d), plain(q.c, d), cell(q.fc, d)])));
  const x = rows[rows.length - 1].c;
  const root = rootOf(g.f, a, b);
  n.say("התשובה", `${g.v}\\approx ${plain(x, d)}`);
  return { question: question(t, "בשיטת החצייה"), steps: n.steps, answer: `${g.v}\\approx ${plain(x, d)}`, verified: Math.abs(x - root) <= eps * (1 + 1e-9), xs: rows.map((q) => q.c) };
}

export interface Run { xs: number[]; ok: boolean; why?: string }
/** x₀, x₁, x₂… until two of them are closer than eps. */
export function iterate(next: (xs: readonly number[]) => number, start: readonly number[], eps: number, most = MOST): Run {
  const xs = [...start];
  for (let i = 0; i < most; i++) {
    const x = next(xs);
    if (!Number.isFinite(x)) return { xs, ok: false, why: "stop" };
    xs.push(x);
    if (Math.abs(x) > 1e8) return { xs, ok: false, why: "far" };
    if (Math.abs(x - xs[xs.length - 2]) < eps) return { xs, ok: true };
  }
  return { xs, ok: false, why: "long" };
}
export const newtonNext = (f: Fn, df: Fn) => (xs: readonly number[]) => { const x = xs[xs.length - 1]; const y = f(x); return y === 0 ? x : x - y / df(x); };
export const secantNext = (f: Fn) => (xs: readonly number[]) => { const [p, q] = xs.slice(-2); const [fp, fq] = [f(p), f(q)]; return fq === 0 ? q : q - (fq * (q - p)) / (fq - fp); };

/** An interval around the solution where f' isn't zero, inside [a, b]. */
function steep(f: Fn, df: Fn, a: number, b: number, around: readonly number[]): { a: number; b: number; m: number } | null {
  let [lo, hi] = [a, b];
  for (let i = 0; i < 12; i++) {
    const { min } = range(df, lo, hi);
    if (min > 1e-6 && around.every((x) => x >= lo - 1e-12 && x <= hi + 1e-12)) return { a: lo, b: hi, m: min };
    const c = (lo + hi) / 2;
    if (f(c) === 0) { [lo, hi] = [(lo + c) / 2, (c + hi) / 2]; continue; }
    if (f(c) * f(lo) > 0) lo = c; else hi = c;
  }
  return null;
}
/** |x − r| ≤ |f(x)|/m, and the first approximation that is close enough by it. */
function meanBound(n: Notes, t: RootTask, df: Given, xs: readonly number[], d: number) {
  const { g, a, b, eps } = t;
  const last = xs[xs.length - 1];
  const s = steep(g.f, df.f, a, b, [last]);
  if (!s) { n.tell("הנגזרת מתאפסת ליד הפתרון (הגרף נוגע בציר או משתטח עליו), ולכן החסם הזה לא עוזר כאן, וההתכנסות איטית יותר."); return; }
  const m = bounded(s.m, false);
  if (s.a !== a || s.b !== b) n.tell(`בקטע המקורי הנגזרת מתאפסת, ולכן מצמצמים אותו בעזרת החלפת הסימן ל-$\\left[${plain(s.a, 5)},${plain(s.b, 5)}\\right]$.`);
  n.aside("משפט הערך הממוצע, כאשר $r$ הוא הפתרון המדויק", r`f(x_n)-f(r)=f'(c)\left(x_n-r\right)`);
  n.aside("ולכן חסם השגיאה, כאשר $m$ הוא הערך הקטן ביותר של $\\left|f'\\right|$ בקטע", r`\left|x_n-r\right|\le\frac{\left|f(x_n)\right|}{m}`);
  n.aside(`בקטע הזה $\\left|f'\\right|\\ge ${m.tex}$, ולכן`, r`\left|x_{${xs.length - 1}}-r\right|\le\frac{${small(Math.abs(g.f(last)))}}{${m.tex}}\approx ${small(Math.abs(g.f(last)) / m.value)}`);
  const k = xs.findIndex((x) => x >= s.a && x <= s.b && Math.abs(g.f(x)) / m.value <= eps);
  if (k >= 0) n.tell(`לפי החסם, כבר $x_{${k}}=${plain(xs[k], d)}$ מדויק עד $${small(eps)}$.`);
}
function finish(n: Notes, t: RootTask, run: Run, d: number, how: string): Answer {
  const { g, a, b, eps } = t;
  const last = run.xs[run.xs.length - 1];
  const q = question(t, how);
  if (!run.ok) {
    n.tell(run.why === "stop" ? "הסדרה נעצרת: בצעד הבא יש חילוק באפס, או שהפונקציה לא מוגדרת. צריך נקודת התחלה אחרת." : run.why === "far" ? "הסדרה מתרחקת לאינסוף, ולכן השיטה לא מתכנסת מהנקודה הזאת. צריך נקודת התחלה אחרת." : `גם אחרי ${MOST} צעדים הסדרה לא מתייצבת. צריך נקודת התחלה אחרת, או שיטה אחרת.`);
    return { question: q, steps: n.steps, answer: "לא מתכנס מנקודת ההתחלה הזאת", verified: true, xs: run.xs };
  }
  const inside = last >= a && last <= b;
  if (!inside) n.tell(`שים לב: הסדרה התכנסה לפתרון שמחוץ לקטע $\\left[${plain(a, 5)},${plain(b, 5)}\\right]$. נקודת התחלה קרובה יותר לפתרון תיתן את זה שבקטע.`);
  n.say("התשובה", `${g.v}\\approx ${plain(last, d)}`);
  const w = Math.max(10 * eps, 1e-6);
  const near = g.f(last - w) * g.f(last + w) <= 0 || Math.abs(g.f(last)) < eps * eps;
  return { question: q, steps: n.steps, answer: `${g.v}\\approx ${plain(last, d)}`, verified: near, xs: run.xs };
}

export function newton(t: RootTask): Answer {
  const { g, a, b, eps } = t;
  const n = new Lines();
  exists(n, t, checkEnds(t));
  const df = derived(g);
  const d = digitsFor(eps);
  const x0 = t.x0 ?? b;
  n.say("הנגזרת", `f'(${g.v})=${df.tex}`);
  n.say("בכל צעד מחליפים את הגרף במשיק, ולוקחים את החיתוך של המשיק עם ציר x", r`x_{n+1}=x_n-\frac{f(x_n)}{f'(x_n)}`);
  if (!Number.isFinite(g.f(x0))) throw new NoWay("הפונקציה לא מוגדרת בנקודת ההתחלה");
  if (Math.abs(df.f(x0)) < 1e-12) throw new NoWay("הנגזרת בנקודת ההתחלה היא 0, והמשיק אופקי. צריך נקודת התחלה אחרת");
  const run = iterate(newtonNext(g.f, df.f), [x0], eps);
  const s0 = plain(x0, d);
  if (run.xs.length > 1) n.say(`הצעד הראשון, מ-$x_0=${s0}$`, r`x_1=${s0}-\frac{f(${s0})}{f'(${s0})}=${s0}-\frac{${plain(g.f(x0), d)}}{${plain(df.f(x0), d)}}${equal(run.xs[1], d)}`);
  n.aside(`הטבלה, עד ששני קירובים רצופים קרובים יותר מ-$${small(eps)}$`, table(["n", "x_n", "f(x_n)", "f'(x_n)", r`\left|x_n-x_{n-1}\right|`], run.xs.map((x, i) => [String(i), plain(x, d), small(g.f(x)), cell(df.f(x), 5), i ? small(Math.abs(x - run.xs[i - 1])) : ""])));
  if (run.ok) meanBound(n, { ...t, ...around(run, a, b, g) }, df, run.xs, d);
  return finish(n, t, run, d, `בשיטת ניוטון-רפסון, מנקודת ההתחלה $x_0=${s0}$`);
}
/** The interval for the bound: the given one, or one around the solution that was found outside it. */
function around(run: Run, a: number, b: number, g: Given): { a: number; b: number } {
  const x = run.xs[run.xs.length - 1];
  if (x >= a && x <= b) return { a, b };
  let w = 0.5;
  while (w > 1e-6 && !(g.f(x - w) * g.f(x + w) < 0)) w /= 2;
  return { a: x - w, b: x + w };
}
export function secant(t: RootTask): Answer {
  const { g, a, b, eps } = t;
  const n = new Lines();
  exists(n, t, checkEnds(t));
  const d = digitsFor(eps);
  const [x0, x1] = [t.x0 ?? a, t.x1 ?? b];
  if (x0 === x1) throw new NoWay("צריך שתי נקודות התחלה שונות");
  if (![x0, x1].every((x) => Number.isFinite(g.f(x)))) throw new NoWay("הפונקציה לא מוגדרת בנקודת ההתחלה");
  n.say("במקום המשיק לוקחים את המיתר דרך שני הקירובים האחרונים, ולכן לא צריך נגזרת", r`x_{n+1}=x_n-f(x_n)\cdot\frac{x_n-x_{n-1}}{f(x_n)-f(x_{n-1})}`);
  const run = iterate(secantNext(g.f), [x0, x1], eps);
  const [s0, s1] = [plain(x0, d), plain(x1, d)];
  if (run.xs.length > 2) n.say(`הצעד הראשון, מ-$x_0=${s0}$ ו-$x_1=${s1}$`, r`x_2=${s1}-${paren(plain(g.f(x1), d))}\cdot\frac{${s1}-${paren(s0)}}{${plain(g.f(x1), d)}-${paren(plain(g.f(x0), d))}}${equal(run.xs[2], d)}`);
  n.aside(`הטבלה, עד ששני קירובים רצופים קרובים יותר מ-$${small(eps)}$`, table(["n", "x_n", "f(x_n)", r`\left|x_n-x_{n-1}\right|`], run.xs.map((x, i) => [String(i), plain(x, d), small(g.f(x)), i ? small(Math.abs(x - run.xs[i - 1])) : ""])));
  if (run.ok) meanBound(n, { ...t, ...around(run, a, b, g) }, derived(g), run.xs, d);
  return finish(n, t, run, d, `בשיטת המיתר, מנקודות ההתחלה $x_0=${s0}$ ו-$x_1=${s1}$`);
}
/** x = g(x): `t.g` is g itself here. */
export function fixed(t: RootTask): Answer {
  const { g, a, b, eps } = t;
  const F = given(bin("-", g.e, variable(g.v)), g.v);
  checkEnds({ ...t, g: F });
  const n = new Lines();
  const d = digitsFor(eps);
  const x0 = t.x0 ?? (a + b) / 2;
  if (!Number.isFinite(g.f(x0))) throw new NoWay("הפונקציה לא מוגדרת בנקודת ההתחלה");
  n.say("המשוואה כתובה בצורה $x=g(x)$, כאשר", `g(${g.v})=${g.tex}`);
  n.aside("ההפרש $g(x)-x$ מחליף סימן בקטע, ולכן יש בו פתרון", `g(${plain(a, 5)})-${paren(plain(a, 5))}${equal(F.f(a), 4)},\\qquad g(${plain(b, 5)})-${paren(plain(b, 5))}${equal(F.f(b), 4)}`);
  const dg = derived(g);
  n.say("בודקים התכנסות בעזרת הנגזרת", `g'(${g.v})=${dg.tex}`);
  const root = rootOf(F.f, a, b);
  // the interval has to go into itself, and there g' is less than 1
  let zone: { a: number; b: number; L: number } | null = null;
  for (let w = 1; w > 0.01 && !zone; w /= 1.6) {
    const [p, q] = w === 1 ? [a, b] : [root - ((b - a) / 2) * w, root + ((b - a) / 2) * w].map((x) => Number(x.toFixed(3)));
    const { max } = range(dg.f, p, q);
    const ys = Array.from({ length: 201 }, (_, i) => g.f(p + ((q - p) * i) / 200));
    if (max < 0.995 && ys.every((y) => y >= p - 1e-12 && y <= q + 1e-12) && x0 >= p && x0 <= q) zone = { a: p, b: q, L: max };
  }
  const slope = Math.abs(dg.f(root));
  const top = zone ? bounded(zone.L, true) : null;
  // it goes on until its own bound is small enough, and not only until two approximations are close
  const run = iterate((xs) => g.f(xs[xs.length - 1]), [x0], top ? Math.min(eps, (eps * (1 - top.value)) / top.value) : eps, 400);
  if (zone) {
    const L = bounded(zone.L, true);
    n.tell(`בקטע $\\left[${plain(zone.a, 5)},${plain(zone.b, 5)}\\right]$ מתקיים $\\left|g'\\right|\\le ${L.tex}<1$, ו-$g$ מעבירה את הקטע לתוך עצמו. לכן הסדרה מתכנסת לפתרון היחיד שבו.`);
  } else n.tell(slope > 1 ? `ליד הפתרון $\\left|g'(r)\\right|\\approx ${plain(slope, 3)}>1$, ולכן כל צעד מרחיק מהפתרון והסדרה לא מתכנסת אליו. צריך לבודד את $x$ בדרך אחרת.` : `ליד הפתרון $\\left|g'(r)\\right|\\approx ${plain(slope, 3)}<1$, ולכן הסדרה מתכנסת אם מתחילים מספיק קרוב אליו.`);
  const s0 = plain(x0, d);
  n.say(`הצעד הראשון, מ-$x_0=${s0}$`, `x_{n+1}=g(x_n)\\ \\Longrightarrow\\ x_1=g(${s0})${equal(run.xs[1] ?? NaN, d)}`);
  if (zone && run.ok) {
    const L = bounded(zone.L, true);
    const step = Math.abs(run.xs[1] - x0);
    const bound = (k: number) => (L.value ** k / (1 - L.value)) * step;
    let need = 0;
    while (bound(need) > eps && need < 5000) need++;
    n.aside(`חסם השגיאה, עם $L=${L.tex}$`, r`\left|x_n-r\right|\le\frac{L^{n}}{1-L}\left|x_1-x_0\right|`);
    n.aside("כמה צעדים מספיקים לדיוק הזה", r`\frac{${paren(L.tex)}^{n}}{1-${paren(L.tex)}}\cdot ${plain(step, 5)}\le ${small(eps)}\ \Longrightarrow\ n\ge ${need}`);
  }
  n.aside(!run.ok ? "הטבלה" : zone ? `הטבלה, עד שהחסם לפי ההפרש האחרון קטן מ-$${small(eps)}$` : `הטבלה, עד ששני קירובים רצופים קרובים יותר מ-$${small(eps)}$`, table(["n", "x_n", r`\left|x_n-x_{n-1}\right|`], (run.ok ? run.xs : run.xs.slice(0, 9)).map((x, i) => [String(i), plain(x, d), i ? small(Math.abs(x - run.xs[i - 1])) : ""])));
  if (zone && run.ok) {
    const L = bounded(zone.L, true);
    const last = Math.abs(run.xs[run.xs.length - 1] - run.xs[run.xs.length - 2]);
    n.aside("ובפועל, לפי ההפרש האחרון", r`\left|x_{${run.xs.length - 1}}-r\right|\le\frac{L}{1-L}\left|x_{${run.xs.length - 1}}-x_{${run.xs.length - 2}}\right|\approx ${small((L.value / (1 - L.value)) * last)}`);
  }
  const out = finish(n, { ...t, g: F }, run, d, "");
  return { ...out, answer: run.ok ? `${g.v}\\approx ${plain(run.xs[run.xs.length - 1], d)}` : out.answer, question: `פתרו בקירוב את המשוואה $${g.v}=${g.tex}$ בקטע $\\left[${plain(a, 6)},${plain(b, 6)}\\right]$ בשיטת נקודת השבת, מנקודת ההתחלה $x_0=${s0}$, בדיוק של $${small(eps)}$.` };
}

/** All the methods on the same equation, one beside the other. */
export function compareRoots(t: RootTask): Answer {
  const { g, a, b, eps } = t;
  const n = new Lines();
  exists(n, t, checkEnds(t));
  const d = digitsFor(eps);
  const df = derived(g);
  const root = rootOf(g.f, a, b);
  const x0 = t.x0 ?? b;
  const M = df.f(x0);
  if (Math.abs(M) < 1e-12) throw new NoWay("הנגזרת בנקודת ההתחלה היא 0. צריך נקודת התחלה אחרת");
  const lists: [string, number[]][] = [
    ["חצייה", halves(g.f, a, b, MOST).map((q) => q.c)],
    ["ניוטון-רפסון", iterate(newtonNext(g.f, df.f), [x0], 1e-14, MOST).xs.slice(1)],
    ["מיתר", iterate(secantNext(g.f), [a, b], 1e-14, MOST).xs.slice(2)],
    ["נקודת שבת", iterate((xs) => { const x = xs[xs.length - 1]; return x - g.f(x) / M; }, [x0], 1e-14, MOST).xs.slice(1)],
  ];
  n.tell(`כל השיטות על אותה משוואה: חצייה ומיתר מתחילות מ-$${plain(a, 5)}$ ו-$${plain(b, 5)}$, וניוטון ונקודת השבת מ-$x_0=${plain(x0, 5)}$.`);
  n.aside("לשיטת נקודת השבת צריך לבודד את $x$. כאן, עם השיפוע הקבוע של נקודת ההתחלה", `g(x)=x-\\frac{f(x)}{f'(x_0)},\\qquad f'(x_0)=${plain(M, 5)}`);
  const at = (xs: readonly number[], i: number) => (xs.length ? xs[Math.min(i, xs.length - 1)] : NaN);
  const show = (v: number) => (Number.isFinite(v) && Math.abs(v) < 1e7 ? plain(v, d) : "-");
  const names = lists.map(([name]) => `\\text{${name}}`);
  n.aside("הקירובים", table(["n", ...names], Array.from({ length: 6 }, (_, i) => [String(i + 1), ...lists.map(([, xs]) => show(at(xs, i)))])));
  const err = (v: number) => (Number.isFinite(v) && Math.abs(v) < 1e7 ? (Math.abs(v - root) < 1e-13 ? "<10^{-13}" : small(Math.abs(v - root))) : "-");
  n.aside(`השגיאה בכל צעד, מול הפתרון $${plain(root, 10)}$`, table(["n", ...names], Array.from({ length: 6 }, (_, i) => [String(i + 1), ...lists.map(([, xs]) => err(at(xs, i)))])));
  const needed = lists.map(([name, xs]) => { let k = xs.length; while (k > 0 && Math.abs(xs[k - 1] - root) <= eps) k--; return { name, k: k < xs.length ? k + 1 : null }; });
  n.aside(`כמה צעדים עד לדיוק של $${small(eps)}$`, table(names, [needed.map((x) => (x.k === null ? `\\text{לא הגיעה}` : String(x.k)))]));
  const good = needed.filter((x) => x.k !== null).sort((p, q) => p.k! - q.k!);
  n.tell(`הכי מהירה כאן: ${good.filter((x) => x.k === good[0].k).map((x) => x.name).join(" ו")}. החצייה איטית, אבל היא היחידה שמובטחת תמיד כשיש החלפת סימן. ניוטון דורשת נגזרת ונקודת התחלה טובה, והמיתר מוותרת על הנגזרת.`);
  return { question: question(t, "בארבע שיטות, והשוו ביניהן"), steps: n.steps, answer: `${g.v}\\approx ${plain(root, d)}`, verified: needed[0].k !== null, xs: [] };
}
