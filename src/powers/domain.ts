import { analyseSeries, type Verdict } from "../analysis/series";
import { constant, degree } from "../analysis/poly";
import { limitOf } from "../analysis/asymptotic";
import { bin, call, num, substitute, variable, type Expr } from "../investigate/expr";
import { written } from "../steps/radical";
import { close, isSumTex, Notes, NoWay, tex, type Solved } from "../steps/common";
import { baseOf, expression, linearExpr, sized, sumTex, termTex, timesPoly, type Coef, type Series } from "./term";

export interface Answer extends Solved { question: string }
export interface Domain extends Answer {
  /** In x. Infinity when it converges everywhere, 0 when only at the centre. */
  R: number;
  center: number;
  ends: { x: number; verdict: Verdict }[];
}
const r = String.raw;
/** A number as it's written by hand. */
export const N = (v: number) => tex(written(v).expr);
const signed = (v: number) => (v < 0 ? `\\left(${N(v)}\\right)` : N(v));
const next = bin("+", variable("n"), num(1));

/** |x − 2|, or |2x + 1| as it was written. */
export const sizeTex = (s: Series) => `\\left|${tex(baseOf(s))}\\right|`;
const centered = (c: number) => (c === 0 ? "|x|" : `\\left|x${c > 0 ? "-" : "+"}${N(Math.abs(c))}\\right|`);

interface Ratio { tex: string; L: number; root: boolean }
/** lim |c(n+1)/c(n)|, or the n-th root when everything is a power of n. */
function ratioOf(a: Coef): Ratio {
  const rooty = a.towers.length > 0 && a.facts.length === 0 && a.others.length === 0 && a.towers.every((t) => t.b === 0) && a.polys.length === 0;
  let L = Math.abs(a.T);
  let grow = 0;
  const up: Expr[] = [];
  const down: Expr[] = [];
  const put = (e: Expr, k: number) => { if (k) (k > 0 ? up : down).push(Math.abs(k) === 1 ? e : Math.abs(k) === 0.5 ? call("sqrt", e) : bin("^", e, constant(Math.abs(k)))); };
  const step = (e: Expr) => substitute(e, "n", next);
  const flat = (p: readonly number[]) => { const q = [0, 0].map((_, i) => p[i] ?? 0); return p.length <= 2 ? linearExpr(q[1], q[0]) : p.reduce<Expr>((s, c, i) => (c ? bin("+", bin("*", constant(c), i > 1 ? bin("^", variable("n"), num(i)) : i ? variable("n") : num(1)), s) : s), num(0)); };
  const after = (p: readonly number[]) => (p.length === 2 ? linearExpr(p[1], p[0] + p[1]) : step(flat(p)));
  if (Math.abs(a.T) !== 1) { const t = constant(Math.abs(a.T)); if (t.t === "bin" && t.op === "/") { if (!(t.a.t === "num" && t.a.v === 1)) up.push(t.a); down.push(t.b); } else up.push(t); }
  if (rooty) {
    for (const t of a.towers) {
      put(flat(t.p), t.a);
      L *= Math.abs(t.p[t.p.length - 1]) ** t.a;
      grow += degree(t.p) * t.a;
    }
  } else {
    for (const { p, power } of a.polys) { put(after(p), power); put(flat(p), -power); }
    for (const { e, power } of a.others) {
      put(step(e), power); put(e, -power);
      const limit = limitOf(bin("/", step(e), e), "n", { at: Infinity, whole: true });
      if (typeof limit !== "number") throw new NoWay("לא נמצא הגבול של מנת המקדמים");
      L *= Math.abs(limit) ** power;
    }
    for (const f of a.facts) for (let i = 1; i <= f.a; i++) { put(linearExpr(f.a, f.b + i), f.power); L *= f.a ** f.power; grow += f.power; }
    for (const t of a.towers) {
      // ((n+1)/n)ⁿ · (n+1)
      const d = degree(t.p);
      const quotient = t.a > 0 ? bin("/", after(t.p), flat(t.p)) : bin("/", flat(t.p), after(t.p));
      up.push(bin("^", quotient, linearExpr(Math.abs(t.a), t.a > 0 ? t.b : -t.b)));
      put(after(t.p), t.a);
      L *= Math.exp(d * t.a) * Math.abs(t.p[t.p.length - 1]) ** t.a;
      grow += d * t.a;
    }
  }
  if (Math.abs(grow) > 1e-9) L = grow > 0 ? Infinity : 0;
  // what stands both over the line and under it is taken away: (n+1) · … / (n+1)²
  for (let i = 0; i < up.length; i++) {
    const j = down.findIndex((x) => JSON.stringify(x) === JSON.stringify(up[i]));
    if (j >= 0) { up.splice(i--, 1); down.splice(j, 1); }
  }
  const product = (l: Expr[]) => (l.length ? l.reduce((x, y) => bin("*", x, y)) : num(1));
  return { tex: down.length ? tex(bin("/", product(up), product(down))) : up.length ? tex(product(up)) : "1", L, root: rooty };
}
/** Is it really the limit? From terms far away. */
function confirmed(a: Coef, L: number): boolean {
  const gap = (n: number) => sized(a, n + 1).ln - sized(a, n).ln;
  const [near, far] = [gap(400), gap(3000)];
  if (L === 0) return far < near && far < -2;
  if (L === Infinity) return far > near && far > 2;
  return Math.abs(far - Math.log(L)) < 0.01;
}

const VERDICTS: Record<Verdict, string> = { converges: "מתכנס", absolute: "מתכנס בהחלט", conditional: "מתכנס בתנאי", diverges: "מתבדר", unknown: "לא הוכרע" };
/** The series of numbers at an end of the interval, without what cancels. */
export function atEnd(s: Series, u: number): Expr {
  const T = s.coef.T * u ** s.k;
  const near = close(Math.abs(T), 1) ? Math.sign(T) : T;
  return expression({ ...s.coef, c: s.coef.c * u ** s.m, T: near });
}

/** The radius and the interval, with the ends. `short` leaves out the ratio and says only what is found. */
export function domain(s: Series): Domain {
  const n = new Notes();
  const center = -s.beta / s.alpha + 0;
  const { tex: ratio, L, root } = ratioOf(s.coef);
  const size = sizeTex(s);
  const pow = s.k === 1 ? size : `${size}^{${s.k}}`;
  n.say(center ? `טור חזקות סביב $x_0=${N(center)}$. האיבר הכללי` : "טור חזקות סביב $0$. האיבר הכללי", `u_n(x)=${termTex(s)}`);
  const left = root ? r`\sqrt[n]{\left|u_n(x)\right|}` : r`\left|\frac{u_{n+1}(x)}{u_n(x)}\right|`;
  const product = ratio === "1" ? pow : `${isSumTex(ratio) ? `\\left(${ratio}\\right)` : ratio}\\cdot ${pow}`;
  if (root && s.m) n.aside("גורם קבוע לא משפיע, כי השורש ה-$n$־י שלו שואף ל-1", r`\sqrt[n]{\left|c\right|}\to1`);
  const ok = confirmed(s.coef, L);
  const ends: Domain["ends"] = [];
  const done = (R: number, answer: string): Domain => ({ question: `מצאו את רדיוס ההתכנסות ואת תחום ההתכנסות של הטור $${sumTex(s)}$.`, steps: n.steps, answer, verified: ok && ends.every((e) => e.verdict !== "unknown"), R, center, ends });
  const test = root ? "מבחן השורש: כל האיבר הוא חזקה עם $n$ במעריך" : s.k > 1 ? "מבחן המנה על האיבר כולו, עם $x$, כי חסרות חזקות" : "מבחן המנה";
  if (L === 0 || L === Infinity) {
    n.say(test, `${left}=${product}\\xrightarrow[n\\to\\infty]{}${L === 0 ? "0" : `\\infty\\quad\\left(x\\ne ${N(center)}\\right)`}`);
    if (L === 0) {
      n.tell("הגבול קטן מ-1 לכל $x$, ולכן הטור מתכנס בהחלט לכל $x$.");
      n.say("התשובה", r`R=\infty,\qquad x\in\mathbb{R}`);
      return done(Infinity, r`R=\infty`);
    }
    n.tell(`הגבול גדול מ-1 לכל $x\\ne ${N(center)}$, ולכן הטור מתכנס רק במרכז.`);
    n.say("התשובה", `R=0,\\qquad x=${N(center)}`);
    return done(0, "R=0");
  }
  const limit = close(L, 1) ? pow : `${N(L)}\\cdot ${pow}`;
  n.say(test, ratio === N(L) || (ratio === "1" && close(L, 1)) ? `${left}=${product}` : `${left}=${product}\\xrightarrow[n\\to\\infty]{}${limit}`);
  const rho = (1 / L) ** (1 / s.k);
  const R = rho / Math.abs(s.alpha);
  const parts = [`${limit}<1`, ...(s.k > 1 || !close(L, 1) ? [`${size}<${N(rho)}`] : []), ...(close(Math.abs(s.alpha), 1) ? [] : [`${centered(center)}<${N(R)}`])];
  n.say("הטור מתכנס בהחלט כשהגבול קטן מ-1, ומתבדר כשהוא גדול מ-1", parts.join(r`\iff `));
  const [a, b] = [center - R, center + R];
  n.say("רדיוס ההתכנסות, והקטע הפתוח", `R=${N(R)},\\qquad ${N(a)}<x<${N(b)}`);
  let before = "";
  for (const x of [b, a]) {
    const u = s.alpha * x + s.beta;
    const e = atEnd(s, u);
    const t = tex(e);
    if (t === before) {
      const { verdict } = ends[0];
      n.tell(`בקצה $x=${N(x)}$ מתקבל אותו טור, ולכן גם שם הוא **${VERDICTS[verdict]}**.`);
      ends.push({ x, verdict });
      continue;
    }
    before = t;
    const result = analyseSeries(e, s.from);
    n.say(`הקצה $x=${N(x)}$: מציבים ובודקים טור של מספרים`, `\\sum_{n=${s.from}}^{\\infty}${/^\{?-/.test(t) ? `\\left(${t}\\right)` : t}`);
    // only the tests that decide
    const why = result.answers.filter((y) => !["partial", "verdict"].includes(y.id) && !(y.id === "need" && result.verdict !== "diverges") && !/אין מסקנה/.test(y.answer) && !(y.id === "need" && result.answers.some((z) => !["partial", "verdict", "need", "ratio"].includes(z.id))));
    for (const y of why) n.tell(`**${y.title}.** ${y.answer}`);
    n.tell(`בקצה $x=${N(x)}$ הטור **${VERDICTS[result.verdict]}**.`);
    ends.push({ x, verdict: result.verdict });
  }
  const has = (x: number) => ["converges", "absolute", "conditional"].includes(ends.find((e) => e.x === x)!.verdict);
  const answer = `${has(a) ? "\\left[" : "\\left("}${N(a)},${N(b)}${has(b) ? "\\right]" : "\\right)"}`;
  if (ends.every((e) => e.verdict !== "unknown")) n.say("תחום ההתכנסות", `x\\in${answer}`);
  else n.tell("באחד הקצוות לא הוכרע אם הטור מתכנס, בדוק ידנית.");
  return done(R, answer);
}
/** [−1, 1), and x ∈ ℝ */
export const placeTex = (d: Domain) => (d.R === Infinity ? r`x\in\mathbb{R}` : d.R === 0 ? `x=${N(d.center)}` : `x\\in${d.answer}`);

// ---------- term by term ----------
/** f′ and ∫f, term by term. The first term of the derivative is gone when it was a constant. */
export function derivativeOf(s: Series): Series {
  return { ...s, coef: timesPoly({ ...s.coef, c: s.coef.c * s.alpha }, [s.m, s.k], 1), m: s.m - 1, from: s.k * s.from + s.m === 0 ? s.from + 1 : s.from };
}
export function integralOf(s: Series): Series {
  return { ...s, coef: timesPoly({ ...s.coef, c: s.coef.c / s.alpha }, [s.m + 1, s.k], -1), m: s.m + 1 };
}
export function termwise(s: Series): Answer {
  const n = new Notes();
  const [d, i, f] = [derivativeOf(s), integralOf(s), domain(s)];
  if (f.R === 0) throw new NoWay("הטור מתכנס רק במרכז, ולכן אין מה לגזור");
  const [dd, di] = [domain(d), domain(i)];
  const u = tex(baseOf(s));
  const power = (e: Expr) => { const t = tex(e); return t === "0" ? "1" : t === "1" ? u : `${s.beta || s.alpha !== 1 ? `\\left(${u}\\right)` : u}^{${t}}`; };
  n.say("הסכום", `f(x)=${sumTex(s)}`);
  n.say("הטור של $f$ מתכנס בתחום", placeTex(f));
  n.tell("בתוך רדיוס ההתכנסות מותר לגזור ולבצע אינטגרציה איבר־איבר, והרדיוס לא משתנה.");
  const e = linearExpr(s.k, s.m);
  n.say("גוזרים כל חזקה לפי $x$", `\\left(${power(e)}\\right)'=${s.alpha === 1 ? "" : `${signed(s.alpha)}\\cdot `}${tex(e)}${tex(e) === "1" ? "" : `\\cdot ${power(linearExpr(s.k, s.m - 1))}`}`.replace(/\+?(\d*n[^\\]*?)\\cdot/, (_, x: string) => `${/[+-]/.test(x) ? `\\left(${x}\\right)` : x}\\cdot`));
  if (d.from !== s.from) n.tell(`האיבר הראשון קבוע והנגזרת שלו $0$, ולכן הסכום מתחיל מ-$n=${d.from}$.`);
  n.say("הנגזרת", `f'(x)=${sumTex(d)}`);
  n.say("מבצעים אינטגרציה של כל חזקה, מהמרכז ועד $x$", `\\int_{${N(f.center)}}^{x}${s.beta || s.alpha !== 1 ? power(e).replace(/x/g, "t") : power(e).replace(/x/g, "t")}\\,dt=\\frac{${power(linearExpr(s.k, s.m + 1))}}{${s.alpha === 1 ? "" : `${signed(s.alpha)}\\cdot `}${s.alpha === 1 ? tex(linearExpr(s.k, s.m + 1)) : `\\left(${tex(linearExpr(s.k, s.m + 1))}\\right)`}}`);
  n.say("האינטגרל", `\\int_{${N(f.center)}}^{x}f(t)\\,dt=${sumTex(i)}`);
  if (f.R === Infinity) n.tell("גם שני הטורים החדשים מתכנסים לכל $x$.");
  else {
    n.say("הקטע הפתוח נשאר, והקצוות נבדקים מחדש. הנגזרת מתכנסת בתחום", placeTex(dd));
    n.say("והאינטגרל מתכנס בתחום", placeTex(di));
    if (dd.answer !== f.answer || di.answer !== f.answer) n.tell("הגזירה מגדילה את המקדמים ועלולה לקלקל קצה, והאינטגרציה מקטינה אותם ועשויה להוסיף קצה.");
  }
  const shape = (x: Series, u0: number) => { let t = 0; for (let k = x.from; k < x.from + 40; k++) { const { ln, sign } = sized(x.coef, k); if (ln > -Infinity) t += sign * Math.exp(ln) * u0 ** (x.k * k + x.m); } return t; };
  // the derivative of a partial sum, against the partial sum of the derivative
  const rho = Math.min(1, f.R === Infinity ? 1 : f.R * Math.abs(s.alpha)) * 0.4;
  const h = 1e-5 * rho;
  const slope = (x: Series) => ((shape(x, rho + h) - shape(x, rho - h)) / (2 * h)) * s.alpha;
  const same = (p: number, q: number) => Math.abs(p - q) < 1e-5 * (1 + Math.abs(q));
  return { question: `גזרו את $f(x)=${sumTex(s)}$ ובצעו אינטגרציה איבר־איבר. מה קורה לתחום ההתכנסות?`, steps: n.steps, answer: `f'(x)=${sumTex(d)}`, verified: f.verified && dd.verified && di.verified && same(slope(s), shape(d, rho)) && same(slope(i), shape(s, rho)) };
}
