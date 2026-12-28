import { constant, degree, fromPoly, hasVariable, polyAdd, polyMul, trim, type Poly } from "../analysis/poly";
import { cancel } from "../analysis/simplify";
import { bin, call, evaluate, num, type Expr } from "../investigate/expr";
import { at, gcd, Notes, NoWay, tex, writePoly, type Solved } from "../steps/common";
import { factored, solveEquation, solvePoly } from "../steps/equation";
import { solveInequality, type Relation } from "../steps/inequality";
import { written } from "../steps/radical";
import { between, sortRoots, writeSet, type Root } from "../steps/sets";
import { isIn, numbersIn, sameSpans, spansOf, toX, writeSpans, type Span } from "./inside";
import { readGiven, writeIn, type Given, type Sign } from "./read";

/** Questions about an equation or an inequality with a parameter. */
export type Task = "solve" | "count" | "signs" | "root" | "relation" | "always" | "never" | "bigger";
export type Where = "positive" | "negative" | "opposite" | "above" | "below" | "between";
export type Between = "squares" | "inverse" | "difference" | "ratio" | "sum" | "product";
export interface Ask { task: Task; where: Where; relation: Between; k: number }
export interface Answer extends Solved { question: string }

export const TASKS: Record<Task, string> = {
  solve: "לפתור לפי הפרמטר",
  count: "כמה פתרונות יש",
  signs: "סימני השורשים",
  root: "שורש נתון",
  relation: "קשר בין השורשים",
  bigger: "הפתרון גדול ממספר",
  always: "מתקיים לכל x",
  never: "לא מתקיים לאף x",
};

const minus = (p: Poly): Poly => p.map((c) => (c ? -c : 0));
const times = (p: Poly, k: number): Poly => p.map((c) => c * k);
const zero = (p: Poly) => !p.some((c) => Math.abs(c) > 1e-12);
const flip: Record<Relation, Relation> = { "<": ">", ">": "<", "\\le ": "\\ge ", "\\ge ": "\\le " };
const check = (rel: Sign, y: number) => (rel === "=" ? Math.abs(y) < 1e-9 : rel === "<" ? y < 0 : rel === ">" ? y > 0 : rel === "\\le " ? y <= 0 : y >= 0);

/** Which questions fit the exercise. */
export function tasksFor(g: Given): Task[] {
  if (g.rel !== "=") return g.c.length === 3 || g.inside ? ["always", "never", "solve"] : ["solve"];
  if (g.inside) return ["count"];
  return g.c.length === 3 ? ["count", "signs", "root", "relation", "solve"] : ["solve", "bigger"];
}

export function solveParameter(latex: string, ask: Ask): Answer {
  const g = readGiven(latex);
  const fits = tasksFor(g);
  const task = fits.includes(ask.task) ? ask.task : fits[0];
  return new Solver(g, { ...ask, task }).run();
}

interface Condition { points: Root[]; holds: (m: number) => boolean }

class Solver {
  notes = new Notes();
  private A: Poly;
  private B: Poly;
  private C: Poly;
  private D: Poly;
  /** The letter of the quadratic: x, or t after a substitution. */
  private x: string;
  constructor(private g: Given, private ask: Ask) {
    this.x = g.inside?.t ?? g.x;
    [this.C, this.B = [0], this.A = [0]] = g.c;
    this.D = trim(polyAdd(polyMul(this.B, this.B), times(polyMul(this.A, this.C), -4)));
    if (!this.D.length) this.D = [0];
  }
  private e = (p: Poly) => fromPoly(p, this.g.m);
  private w = (p: Poly) => writePoly(p, this.g.m);
  private n = (p: Poly, m: number) => p.reduceRight((s, c) => s * m + c, 0);
  private num = (k: number) => tex(num(k));

  run(): Answer {
    const { g, notes, ask } = this;
    const shown = `${tex(g.L)}${g.rel}${tex(g.R)}`;
    notes.say(g.rel === "=" ? "המשוואה" : "אי־השוויון", shown);
    if (g.inside) {
      notes.aside(`מציבים $${this.x}=${tex(g.inside.expr)}$`, `${writeIn(g.c, g.m, this.x)}${g.rel}0`);
      notes.tell(g.inside.why.replace(/\$t/g, `$${this.x}`) + ".");
    } else notes.say("מסדרים: הכול באגף אחד, לפי חזקות של הנעלם", `${writeIn(g.c, g.m, this.x)}${g.rel}0`);
    const out = g.inside && g.rel !== "=" ? (ask.task === "solve" ? this.solveInside() : this.everyT(ask.task === "never")) : this.quadratic() ? this.second() : this.first();
    return { question: `${g.rel === "=" ? "נתונה המשוואה" : "נתון אי־השוויון"} $\\displaystyle ${shown}$ ($${g.m}$ פרמטר).\n${this.question(ask)}`, ...out };
  }
  private quadratic = () => this.g.c.length === 3;

  private question({ task, where, relation, k }: Ask): string {
    const { m, x } = this.g;
    const K = this.num(k);
    const forWhich = `לאילו ערכי $${m}$`;
    if (task === "count") return `מצא כמה פתרונות יש למשוואה, לפי ערכי $${m}$.`;
    if (task === "solve") return this.g.rel === "=" ? `פתור את המשוואה לפי הפרמטר $${m}$.` : `פתור את אי־השוויון לפי הפרמטר $${m}$.`;
    if (task === "bigger") return `${forWhich} הפתרון של המשוואה גדול מ-$${K}$?`;
    if (task === "root") return `$${x}=${K}$ הוא פתרון של המשוואה. מצא את $${m}$ ואת הפתרון השני.`;
    if (task === "always") return `${forWhich} אי־השוויון מתקיים לכל $${x}$?`;
    if (task === "never") return `${forWhich} אין לאי־השוויון אף פתרון?`;
    if (task === "signs") return `${forWhich} ${{ positive: "יש למשוואה שני פתרונות שונים, ושניהם חיוביים", negative: "יש למשוואה שני פתרונות שונים, ושניהם שליליים", opposite: "יש למשוואה שני פתרונות בעלי סימנים שונים", above: `יש למשוואה שני פתרונות שונים, ושניהם גדולים מ-$${K}$`, below: `יש למשוואה שני פתרונות שונים, ושניהם קטנים מ-$${K}$`, between: `המספר $${K}$ נמצא בין שני הפתרונות של המשוואה` }[where]}?`;
    return `${x === "x" ? "$x_1$ ו-$x_2$" : `$${x}_1$ ו-$${x}_2$`} הם הפתרונות של המשוואה. מצא את $${m}$ אם נתון $${this.relationTex(relation, K)}$.`;
  }
  private relationTex(r: Between, K: string) {
    const [a, b] = [`${this.g.x}_1`, `${this.g.x}_2`];
    return { squares: `${a}^2+${b}^2=${K}`, inverse: `\\frac{1}{${a}}+\\frac{1}{${b}}=${K}`, difference: `\\left|${a}-${b}\\right|=${K}`, ratio: `${a}=${K}${b}`, sum: `${a}+${b}=${K}`, product: `${a}\\cdot ${b}=${K}` }[r];
  }

  // ---------- helpers ----------

  /** The values of m where p is zero. */
  private zeros(p: Poly, notes: Notes | null = null): Root[] {
    if (zero(p)) return [];
    const found = solvePoly(p, this.g.m, notes ?? new Notes());
    return found === "all" ? [] : sortRoots(found.filter((r) => Math.abs(this.n(p, r.value)) < 1e-6 * (1 + Math.abs(r.value))));
  }
  /** One condition on m, with the way to solve it. */
  private condition(title: string, E: Expr, rel: Relation): Condition {
    const { m } = this.g;
    if (!hasVariable(E)) {
      const yes = check(rel, evaluate(E, {}));
      this.notes.aside(`${title}. זה ${yes ? "מתקיים תמיד" : "לא מתקיים אף פעם"}`, `${tex(E)}${rel}0`);
      return { points: [], holds: () => yes };
    }
    const s = solveInequality(E, rel, num(0), m);
    this.notes.tell(`**${title}:**`);
    this.notes.steps.push(...s.steps);
    return { points: s.points, holds: s.holds };
  }
  /** All the conditions together. */
  private together(list: Condition[], extra: (m: number) => boolean = () => true, more: Root[] = []) {
    const points = sortRoots([...list.flatMap((c) => c.points), ...more]);
    const holds = (m: number) => list.every((c) => c.holds(m)) && extra(m);
    return { points, holds, set: writeSet(points, holds, this.g.m) };
  }
  /** Solutions of the original equation for one m, found only with numbers. */
  private seen(m: number): number[] {
    const f = (x: number) => this.g.value(x, m);
    const out: number[] = [];
    let [px, py] = [NaN, NaN];
    const N = 6000;
    const reach = 11;
    for (let i = 0; i <= N; i++) {
      const x = Math.sinh(-reach + (2 * reach * (i + 0.3713)) / N);
      const y = f(x);
      if (Number.isFinite(y) && Number.isFinite(py) && Math.sign(y) !== Math.sign(py) && y !== 0) {
        let [a, b] = [px, x];
        for (let k = 0; k < 60; k++) { const c = (a + b) / 2; if (Math.sign(f(c)) === Math.sign(f(a))) a = c; else b = c; }
        out.push((a + b) / 2);
      }
      [px, py] = [x, y];
    }
    return out;
  }
  /** Values of m inside every part between the points, not too near them. */
  private samples(points: readonly Root[]): number[] {
    const xs = points.map((p) => p.value);
    const inner = xs.slice(1).flatMap((x, i) => [0.18, 0.5, 0.81].map((t) => xs[i] + (x - xs[i]) * t));
    const [lo, hi] = xs.length ? [xs[0], xs[xs.length - 1]] : [0, 0];
    return [...inner, lo - 0.43, lo - 2.9, hi + 0.47, hi + 3.1];
  }
  private agrees(points: readonly Root[], test: (m: number, xs: number[]) => boolean) {
    return this.samples(points).every((m) => test(m, this.seen(m)));
  }
  private end(set: string, points: readonly Root[], verified: boolean, note?: string): Omit<Answer, "question"> {
    const { notes } = this;
    if (set === "\\varnothing") {
      notes.tell(`**אין ערך כזה של $${this.g.m}$.**`);
      return { steps: notes.steps, answer: "אין ערך מתאים", verified, note };
    }
    if (notes.steps[notes.steps.length - 1]?.latex !== set) notes.aside("התשובה", set);
    return { steps: notes.steps, answer: set, verified, note: points.some((p) => p.approx) ? "חלק מהערכים מעוגלים, כי אין להם צורה פשוטה." : note };
  }

  // ---------- ax + b ----------

  private first(): Omit<Answer, "question"> {
    const { notes, g, ask } = this;
    const [a, b] = [this.B, minus(this.C)];
    const { m, x } = g;
    if (g.rel !== "=") return this.linearInequality();
    if (g.inside) return this.countInside();
    notes.say("מבודדים את הנעלם", `${writeIn([[0], a], m, x)}=${this.w(b)}`);
    const value = this.short(b, a);
    if (ask.task === "bigger") {
      const k = ask.k;
      if (zero(a)) throw new NoWay("הנעלם מצטמצם");
      const aZero = this.zeros(a);
      if (aZero.length) notes.aside(`כדי שיהיה פתרון אחד, המקדם של $${x}$ צריך להיות שונה מאפס`, aZero.map((r) => `${m}\\ne ${tex(r.expr)}`).join(",\\ "));
      notes.aside("הפתרון", `${x}=${tex(value)}`);
      const s = this.condition(`הפתרון גדול מ-$${this.num(k)}$`, k ? bin("-", value, num(k)) : value, ">");
      const all = this.together([s], (v) => Math.abs(this.n(a, v)) > 1e-9, aZero);
      return this.end(all.set, all.points, this.agrees(all.points, (v, xs) => all.holds(v) === (xs.length === 1 && xs[0] > k)));
    }
    const lines: string[] = [];
    const bad = degree(a) < 1 ? [] : this.zeros(a, (notes.tell(`כדי לחלק במקדם של $${x}$ צריך שהוא לא יהיה אפס. בודקים מתי הוא אפס:`), notes));
    if (degree(a) >= 1 && !bad.length) notes.tell("המקדם לא מתאפס לאף ערך של הפרמטר.");
    const cases = bad.map((r) => `${m}\\ne ${tex(r.expr)}`).join(",\\ ");
    lines.push(`${cases ? `${cases}:\\quad ` : ""}${x}=${tex(value)}`);
    notes.aside(cases ? `כאשר $${cases}$ מחלקים במקדם` : "מחלקים במקדם", `${x}=${tex(value)}`);
    for (const r of bad) {
      const y = this.n(b, r.value);
      const none = Math.abs(y) > 1e-7;
      notes.aside(`כאשר $${m}=${tex(r.expr)}$: ${none ? "אין פתרון" : `כל $${x}$ הוא פתרון`}`, `0\\cdot ${x}=${none ? tex(num(Number(y.toFixed(6)))) : "0"}`);
      lines.push(`${m}=${tex(r.expr)}:\\quad ${none ? "\\varnothing" : `${x}\\in\\mathbb{R}`}`);
    }
    const ok = this.agrees(bad, (v, xs) => xs.length === 1 && Math.abs(xs[0] - at(value, m, v)) < 1e-5 * (1 + Math.abs(xs[0])));
    if (lines.length > 1) notes.aside("סיכום", lines.join(" \\\\ ").replace(/^(.*)$/s, "\\begin{array}{l}$1\\end{array}"));
    return { steps: notes.steps, answer: lines.join(";\\ "), verified: ok };
  }
  /** b/a after cancelling. */
  private short(b: Poly, a: Poly): Expr {
    if (degree(a) < 1) return fromPoly(b.map((c) => c / a[0]), this.g.m);
    if (zero(b)) return num(0);
    // the sign goes to the numerator, so the denominator starts with a plus
    const all = [...a, ...b];
    const s = (a[a.length - 1] < 0 ? -1 : 1) / (all.every(Number.isInteger) ? all.reduce((x, y) => gcd(x, y), 0) : 1);
    const e = cancel(bin("/", factored(times(b, s), this.g.m), factored(times(a, s), this.g.m)), this.g.m);
    return e;
  }

  private linearInequality(): Omit<Answer, "question"> {
    const { notes, g } = this;
    const { m, x } = g;
    const rel = g.rel as Relation;
    const [a, b] = [this.B, minus(this.C)];
    notes.say("משאירים את הנעלם באגף אחד", `${writeIn([[0], a], m, x)}${rel}${this.w(b)}`);
    const value = this.short(b, a);
    const bad = degree(a) < 1 ? [] : this.zeros(a);
    const lines: string[] = [];
    if (degree(a) < 1) {
      const r = a[0] < 0 ? flip[rel] : rel;
      notes.say(a[0] < 0 ? "מחלקים במספר שלילי, ולכן הסימן מתהפך" : "מחלקים במספר חיובי, ולכן הסימן נשאר", `${x}${r}${tex(value)}`);
      lines.push(`${x}${r}${tex(value)}`);
    } else {
      const s = this.condition(`הסימן של המקדם קובע אם אי־השוויון מתהפך. מתי הוא חיובי`, this.e(a), ">");
      const [up, down] = [writeSet(bad, s.holds, m), writeSet(bad, (v) => this.n(a, v) < -1e-9, m)];
      if (up !== "\\varnothing") { notes.aside(`כאשר $${up}$ המקדם חיובי, והסימן נשאר`, `${x}${rel}${tex(value)}`); lines.push(`${up}:\\quad ${x}${rel}${tex(value)}`); }
      if (down !== "\\varnothing") { notes.aside(`כאשר $${down}$ המקדם שלילי, והסימן מתהפך`, `${x}${flip[rel]}${tex(value)}`); lines.push(`${down}:\\quad ${x}${flip[rel]}${tex(value)}`); }
      for (const r of bad) {
        const y = this.n(b, r.value);
        const yes = check(rel, Math.abs(y) < 1e-9 ? 0 : -y);
        notes.aside(`כאשר $${m}=${tex(r.expr)}$ הנעלם נעלם, ומתקבל ביטוי ${yes ? `נכון: כל $${x}$ הוא פתרון` : "לא נכון: אין פתרון"}`, `0${rel}${tex(num(Number(y.toFixed(6)) + 0))}`);
        lines.push(`${m}=${tex(r.expr)}:\\quad ${yes ? `${x}\\in\\mathbb{R}` : "\\varnothing"}`);
      }
    }
    const ok = this.samples(bad).every((v) => [-7.3, -1.1, 0.4, 2.7, 9.1].every((q) => {
      const y = at(value, m, v) + q;
      const r = this.n(a, v) > 0 ? rel : flip[rel];
      return check(r, q) === check(rel, g.value(y, v));
    }));
    if (lines.length > 1) notes.aside("סיכום", `\\begin{array}{l}${lines.join(" \\\\ ")}\\end{array}`);
    return { steps: notes.steps, answer: lines.join(";\\ "), verified: ok };
  }

  // ---------- ax² + bx + c ----------

  private second(): Omit<Answer, "question"> {
    const { task } = this.ask;
    if (this.g.rel !== "=" && task !== "solve") return this.everywhere(task === "never");
    if (this.g.rel !== "=") return this.quadraticInequality();
    if (task === "root") return this.givenRoot();
    if (task === "relation") return this.relation();
    if (task === "signs") return this.signs();
    if (task === "solve") return this.roots();
    return this.g.inside ? this.countInside() : this.count();
  }

  /** The line of Δ. */
  private delta() {
    const { notes } = this;
    const { A, B, C, D } = this;
    notes.aside("המקדמים", `a=${this.w(A)},\\quad b=${this.w(B)},\\quad c=${this.w(C)}`);
    const inside = (p: Poly) => (p.filter(Boolean).length > 1 || p[p.length - 1] < 0 ? `\\left(${this.w(p)}\\right)` : this.w(p));
    notes.aside("הדיסקרימיננטה", `\\begin{aligned}\\Delta&=b^2-4ac=${inside(B)}^2-4\\cdot ${inside(A)}\\cdot ${inside(C)}\\\\ &=${this.w(D)}${this.product(D)}\\end{aligned}`);
  }
  private product = (p: Poly) => {
    const f = tex(factored(p, this.g.m));
    return degree(p) > 1 && f !== this.w(p) ? `=${f}` : "";
  };
  /** What happens where the coefficient of x² is zero. Returns those values. */
  private notQuadratic(quiet = false): Root[] {
    if (degree(this.A) < 1) return [];
    const { notes, x } = this;
    const { m } = this.g;
    const bad = this.zeros(this.A);
    if (quiet) return bad;
    if (!bad.length) { notes.aside(`המקדם של $${x}^2$ לא מתאפס, ולכן המשוואה תמיד ריבועית`, `${this.w(this.A)}\\ne 0`); return bad; }
    notes.aside(`המשוואה ריבועית רק כשהמקדם של $${x}^2$ שונה מאפס. את הערכים האחרים בודקים בנפרד`, `${this.w(this.A)}=0\\ \\Rightarrow\\ ${bad.map((r) => `${m}=${tex(r.expr)}`).join("\\ \\lor\\ ")}`);
    for (const r of bad) {
      const [b, c] = [this.n(this.B, r.value), this.n(this.C, r.value)].map((v) => Number(v.toFixed(9)));
      const left = writePoly([c, b], x);
      notes.aside(`כאשר $${m}=${tex(r.expr)}$ ${b ? "מתקבלת משוואה ממעלה ראשונה, ויש פתרון אחד" : c ? "אין פתרון" : "כל מספר הוא פתרון"}`, `${left}=0${b ? `\\ \\Rightarrow\\ ${x}=${tex(constant(-c / b))}` : ""}`);
    }
    return bad;
  }
  /** The solutions for x (or t) of the quadratic, for one m. "all" when it's 0 = 0. */
  private solutions(m: number): number[] | "all" {
    const [a, b, c] = [this.A, this.B, this.C].map((p) => { const y = this.n(p, m); return Math.abs(y) < 1e-9 ? 0 : y; });
    if (!a) return b ? [-c / b] : c ? [] : "all";
    const d = b * b - 4 * a * c;
    if (Math.abs(d) < 1e-9 * (1 + b * b)) return [-b / (2 * a)];
    return d < 0 ? [] : [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)].sort((p, q) => p - q);
  }
  private amount(m: number): number {
    const xs = this.solutions(m);
    if (xs === "all") return Infinity;
    const count = this.g.inside?.count;
    return count ? xs.reduce((s, t) => s + count(t), 0) : xs.length;
  }
  private summary(points: Root[]): Omit<Answer, "question"> {
    const { notes, g } = this;
    const values = [...between(points), ...points.map((p) => p.value)].map((m) => this.amount(m));
    const words = (n: number) => (n === Infinity ? "אינסוף פתרונות" : n === 0 ? "אין פתרון" : n === 1 ? "פתרון אחד" : n === 2 ? "שני פתרונות" : `${n} פתרונות`);
    notes.tell("**סיכום:**");
    const lines: string[] = [];
    for (const n of [...new Set(values)].sort((a, b) => b - a)) {
      const set = writeSet(points, (m) => this.amount(m) === n, g.m);
      notes.aside(words(n), set);
      lines.push(`\\text{${words(n)}: }${set}`);
    }
    return { steps: notes.steps, answer: lines.join(";\\ "), verified: this.agrees(points, (m, xs) => this.amount(m) === xs.length), note: points.some((p) => p.approx) ? "חלק מהערכים מעוגלים, כי אין להם צורה פשוטה." : undefined };
  }

  private count(): Omit<Answer, "question"> {
    const { notes } = this;
    const bad = this.notQuadratic();
    this.delta();
    notes.tell("מספר הפתרונות נקבע לפי הסימן של $\\Delta$: חיובי נותן שני פתרונות, אפס נותן פתרון אחד, שלילי לא נותן אף פתרון.");
    const c = this.condition("$\\Delta>0$", this.e(this.D), ">");
    return this.summary(sortRoots([...bad, ...c.points, ...this.zeros(this.D)]));
  }

  private countInside(): Omit<Answer, "question"> {
    const { notes, x, g } = this;
    const strict = g.inside!.positive;
    const linear = !this.quadratic();
    if (linear) {
      const value = this.short(minus(this.C), this.B);
      notes.aside("מבודדים", `${x}=${tex(value)}`);
      const bad = degree(this.B) < 1 ? [] : this.zeros(this.B);
      const c = strict === "no" ? null : this.condition(`מתי $${x}$ חיובי`, value, ">");
      return this.summary(sortRoots([...bad, ...(c?.points ?? []), ...this.zeros(this.C)]));
    }
    const bad = this.notQuadratic();
    this.delta();
    const c = this.condition("$\\Delta>0$: שני ערכים שונים של $" + x + "$", this.e(this.D), ">");
    if (strict === "no") return this.summary(sortRoots([...bad, ...c.points, ...this.zeros(this.D)]));
    const [S, P] = [this.short(minus(this.B), this.A), this.short(this.C, this.A)];
    notes.aside("הסימנים לפי נוסחאות וייטה", `${x}_1+${x}_2=-\\frac{b}{a}=${tex(S)},\\qquad ${x}_1\\cdot ${x}_2=\\frac{c}{a}=${tex(P)}`);
    const p = this.condition(`המכפלה חיובית: שני השורשים באותו סימן. שלילית: אחד חיובי ואחד שלילי`, P, ">");
    const s = this.condition("הסכום חיובי: אם הסימנים שווים, שניהם חיוביים", S, ">");
    const points = sortRoots([...bad, ...c.points, ...this.zeros(this.D), ...p.points, ...this.zeros(this.C), ...s.points, ...this.zeros(this.B)]);
    if (points.length && points.length <= 6) notes.aside("טבלה: הסימנים בכל תחום, וכמה פתרונות יוצאים מהם", this.table(points, S, P));
    return this.summary(points);
  }
  /** The signs of Δ, of the product and of the sum in every part, and the number of solutions. */
  private table(points: readonly Root[], S: Expr, P: Expr): string {
    const { m } = this.g;
    const { x } = this;
    const gaps = between(points);
    const cells = gaps.flatMap((v, i) => [{ v, name: "\\quad\\quad" }, ...(points[i] ? [{ v: points[i].value, name: tex(points[i].expr) }] : [])]);
    const sign = (f: (v: number) => number, real = false) => cells.map(({ v }) => {
      const y = f(v);
      if (!Number.isFinite(y) || Math.abs(this.n(this.A, v)) < 1e-9) return "\\times";
      // without solutions their signs mean nothing
      if (real && this.n(this.D, v) < -1e-9) return " ";
      return Math.abs(y) < 1e-9 ? "0" : y > 0 ? "+" : "-";
    });
    const rows = [
      [m, ...cells.map((c) => c.name)],
      ["\\Delta", ...sign((v) => this.n(this.D, v))],
      [`${x}_1${x}_2`, ...sign((v) => at(P, m, v), true)],
      [`${x}_1+${x}_2`, ...sign((v) => at(S, m, v), true)],
      ["\\text{פתרונות}", ...cells.map(({ v }) => { const n = this.amount(v); return n === Infinity ? "\\infty" : String(n); })],
    ];
    return `\\begin{array}{|c|${"c|".repeat(cells.length)}} \\hline ${rows.map((r) => r.join(" & ")).join(" \\\\ \\hline ")} \\\\ \\hline \\end{array}`;
  }

  private signs(): Omit<Answer, "question"> {
    const { notes, x } = this;
    const { m } = this.g;
    const { where, k } = this.ask;
    const bad = this.notQuadratic(true);
    if (bad.length) notes.aside(`כדי שיהיו שני פתרונות, המקדם של $${x}^2$ צריך להיות שונה מאפס`, bad.map((r) => `${m}\\ne ${tex(r.expr)}`).join(",\\ "));
    const [S, P] = [this.short(minus(this.B), this.A), this.short(this.C, this.A)];
    const test = { positive: (xs: number[]) => xs[0] > 0, negative: (xs: number[]) => xs[1] < 0, opposite: (xs: number[]) => xs[0] < 0 && xs[1] > 0, above: (xs: number[]) => xs[0] > k, below: (xs: number[]) => xs[1] < k, between: (xs: number[]) => xs[0] < k && xs[1] > k }[where];
    const list: Condition[] = [];
    const vieta = () => notes.aside("נוסחאות וייטה", `${x}_1+${x}_2=-\\frac{b}{a}=${tex(S)},\\qquad ${x}_1\\cdot ${x}_2=\\frac{c}{a}=${tex(P)}`);
    if (where === "opposite") {
      vieta();
      notes.tell("הסימנים שונים כשהמכפלה שלילית. אז $\\frac{c}{a}<0$, ולכן גם $\\Delta=b^2-4ac>0$ מעצמו.");
      list.push(this.condition("המכפלה שלילית", P, "<"));
    } else if (where === "positive" || where === "negative") {
      this.delta();
      list.push(this.condition("שני פתרונות שונים: $\\Delta>0$", this.e(this.D), ">"));
      vieta();
      list.push(this.condition("סימנים שווים: המכפלה חיובית", P, ">"), this.condition(where === "positive" ? "שניהם חיוביים: הסכום חיובי" : "שניהם שליליים: הסכום שלילי", S, where === "positive" ? ">" : "<"));
    } else {
      // f(k)/a = (x₁ − k)(x₂ − k)
      const K = this.num(k);
      const f = trim(polyAdd(polyAdd(times(this.A, k * k), times(this.B, k)), this.C));
      const ratio = this.short(f.length ? f : [0], this.A);
      if (where !== "between") {
        this.delta();
        list.push(this.condition("שני פתרונות שונים: $\\Delta>0$", this.e(this.D), ">"));
      }
      const shift = (i: number) => `\\left(${x}_${i}${k < 0 ? "+" : "-"}${this.num(Math.abs(k))}\\right)`;
      notes.aside(`מסמנים את אגף שמאל ב-$f(${x})$. לפי $f(${x})=a(${x}-${x}_1)(${x}-${x}_2)$`, `${shift(1)}${shift(2)}=\\frac{f(${K})}{a}=${tex(ratio)}`);
      if (where === "between") list.push(this.condition(`$${K}$ בין השורשים: ההפרשים בסימנים שונים, והמכפלה שלילית`, ratio, "<"));
      else {
        const sum = this.short(trim(polyAdd(minus(this.B), times(this.A, -2 * k))).length ? trim(polyAdd(minus(this.B), times(this.A, -2 * k))) : [0], this.A);
        notes.aside("סכום ההפרשים", `${shift(1)}+${shift(2)}=-\\frac{b}{a}${k < 0 ? "+" : "-"}${this.num(Math.abs(2 * k))}=${tex(sum)}`);
        list.push(this.condition("ההפרשים באותו סימן: המכפלה חיובית", ratio, ">"), this.condition(where === "above" ? "ושניהם חיוביים: הסכום חיובי" : "ושניהם שליליים: הסכום שלילי", sum, where === "above" ? ">" : "<"));
      }
    }
    const all = this.together(list, (v) => Math.abs(this.n(this.A, v)) > 1e-9, bad);
    if (list.length > 1 || bad.length) notes.tell("**כל התנאים צריכים להתקיים יחד, ולכן לוקחים את החיתוך.**");
    return this.end(all.set, all.points, this.agrees(all.points, (v, xs) => all.holds(v) === (xs.length === 2 && test(xs))));
  }

  private givenRoot(): Omit<Answer, "question"> {
    const { notes, x } = this;
    const { m } = this.g;
    const k = this.ask.k;
    const K = this.num(k);
    const p = trim(polyAdd(polyAdd(times(this.A, k * k), times(this.B, k)), this.C));
    notes.say(`$${x}=${K}$ הוא פתרון, ולכן הוא מקיים את המשוואה. מציבים`, `${this.w(p.length ? p : [0])}=0`);
    if (degree(p) < 1) {
      const all = !p.length || zero(p);
      notes.tell(all ? `זה נכון לכל $${m}$: המספר $${K}$ הוא תמיד פתרון.` : `זה לא נכון, ולכן $${K}$ לא יכול להיות פתרון.`);
      if (all) notes.aside("הפתרון השני, לפי המכפלה", `${x}_2=\\frac{c}{a\\cdot ${K}}`);
      return { steps: notes.steps, answer: all ? `${m}\\in\\mathbb{R}` : "אין ערך מתאים", verified: true };
    }
    const found = this.zeros(p, notes);
    const lines: string[] = [];
    let ok = true;
    for (const r of found) {
      const q = [this.C, this.B, this.A].map((c) => { const y = this.n(c, r.value); return Math.abs(y - Math.round(y)) < 1e-9 ? Math.round(y) + 0 : y; });
      notes.aside(`כאשר $${m}=${tex(r.expr)}$ המשוואה היא`, `${writePoly(q, x)}=0`);
      const sub = new Notes();
      const xs = solvePoly(trim(q), x, sub);
      notes.steps.push(...sub.steps);
      if (xs === "all") { lines.push(`${m}=${tex(r.expr)}`); continue; }
      const others = xs.filter((y) => Math.abs(y.value - k) > 1e-6);
      ok &&= xs.some((y) => Math.abs(y.value - k) < 1e-6) && Math.abs(this.g.value(k, r.value)) < 1e-6 && others.every((y) => Math.abs(this.g.value(y.value, r.value)) < 1e-6 * (1 + y.value * y.value));
      notes.tell(others.length ? `הפתרון השני: $${x}=${tex(others[0].expr)}$.` : "אין פתרון שני.");
      lines.push(`${m}=${tex(r.expr)}${others.length ? `,\\ ${x}_2=${tex(others[0].expr)}` : ""}`);
    }
    if (!found.length) notes.tell(`**אין ערך כזה של $${m}$.**`);
    else notes.aside("התשובה", lines.join("\\ \\lor\\ "));
    return { steps: notes.steps, answer: lines.join("\\ \\lor\\ ") || "אין ערך מתאים", verified: ok };
  }

  private relation(): Omit<Answer, "question"> {
    const { notes, x } = this;
    const { m } = this.g;
    const { relation, k } = this.ask;
    const [S, P] = [this.short(minus(this.B), this.A), this.short(this.C, this.A)];
    const [a, b] = [`${x}_1`, `${x}_2`];
    notes.aside("נוסחאות וייטה", `${a}+${b}=-\\frac{b}{a}=${tex(S)},\\qquad ${a}\\cdot ${b}=\\frac{c}{a}=${tex(P)}`);
    const sq = (e: Expr) => bin("^", e, num(2));
    const K = num(k);
    const ways: Record<Between, () => [string, string, Expr, Expr]> = {
      squares: () => ["כותבים את סכום הריבועים בעזרת הסכום והמכפלה", `${a}^2+${b}^2=\\left(${a}+${b}\\right)^2-2${a}${b}=${this.num(k)}`, bin("-", sq(S), bin("*", num(2), P)), K],
      inverse: () => ["עושים מכנה משותף", `\\frac{1}{${a}}+\\frac{1}{${b}}=\\frac{${a}+${b}}{${a}${b}}=${this.num(k)}`, S, bin("*", K, P)],
      difference: () => ["מעלים בריבוע וכותבים בעזרת הסכום והמכפלה", `\\left(${a}-${b}\\right)^2=\\left(${a}+${b}\\right)^2-4${a}${b}=${this.num(k * k)}`, bin("-", sq(S), bin("*", num(4), P)), num(k * k)],
      ratio: () => [`מציבים $${a}=${this.num(k)}${b}$: הסכום הוא $${this.num(k + 1)}${b}$ והמכפלה $${this.num(k)}${b}^2$`, `${this.num(k)}\\left(${a}+${b}\\right)^2=${this.num((k + 1) ** 2)}\\cdot ${a}${b}`, bin("*", K, sq(S)), bin("*", num((k + 1) ** 2), P)],
      sum: () => ["הסכום", `${a}+${b}=${this.num(k)}`, S, K],
      product: () => ["המכפלה", `${a}\\cdot ${b}=${this.num(k)}`, P, K],
    };
    if (relation === "difference" && k < 0) throw new NoWay("הפרש בערך מוחלט לא יכול להיות שלילי");
    const [why, line, L, R] = ways[relation]();
    notes.aside(why, line);
    if (!hasVariable(L) && !hasVariable(R)) throw new NoWay(`הקשר הזה לא תלוי ב-${m}`);
    const s = solveEquation(L, R, m);
    s.steps[0] = { ...s.steps[0], why: "מציבים את הסכום ואת המכפלה" };
    notes.steps.push(...s.steps);
    const found = (s.solutions ?? []).map((o) => o[m] as Root);
    const good: Root[] = [];
    const holds = (p: number, q: number) => Math.abs({ squares: p * p + q * q - k, inverse: 1 / p + 1 / q - k, difference: Math.abs(p - q) - k, ratio: Math.min(Math.abs(p - k * q), Math.abs(q - k * p)), sum: p + q - k, product: p * q - k }[relation]) < 1e-6 * (1 + Math.abs(k) + p * p + q * q);
    let ok = s.verified;
    if (found.length) notes.tell("בודקים שבאמת יש פתרונות: $\\Delta\\ge 0$, והמשוואה ריבועית.");
    for (const r of found) {
      const [d, lead] = [this.n(this.D, r.value), this.n(this.A, r.value)];
      const yes = d > -1e-9 && Math.abs(lead) > 1e-9;
      notes.aside(yes ? "מתאים" : Math.abs(lead) > 1e-9 ? "אין פתרונות ממשיים, ולכן הערך נפסל" : "המשוואה לא ריבועית, ולכן הערך נפסל", `${m}=${tex(r.expr)}:\\quad \\Delta=${tex(num(Number(d.toFixed(4)) + 0))}${yes ? "" : "\\ \\times"}`);
      if (!yes) continue;
      const xs = this.solutions(r.value) as number[];
      const [p, q] = xs.length === 2 ? xs : [xs[0], xs[0]];
      ok &&= holds(p, q);
      good.push(r);
    }
    if (!good.length) return this.end("\\varnothing", [], ok);
    return this.end(good.map((r) => `${m}=${tex(r.expr)}`).join("\\ \\lor\\ "), good, ok);
  }

  /** The square root of Δ, when it's a polynomial of m. */
  private rootOfDelta(): Poly | null {
    const D = this.D;
    const n = degree(D);
    if (n % 2 || D[n] < 0) return zero(D) ? [0] : null;
    const h = n / 2;
    const s: Poly = new Array<number>(h + 1).fill(0);
    s[h] = Math.sqrt(D[n]);
    for (let i = h - 1; i >= 0; i--) {
      let c = D[h + i];
      for (let j = i + 1; j < h; j++) c -= s[j] * s[h + i - j];
      s[i] = c / (2 * s[h]);
    }
    const back = polyMul(s, s);
    if (!D.every((c, i) => Math.abs(c - (back[i] ?? 0)) < 1e-9 * (1 + Math.abs(c)))) return null;
    return s.every((c) => Math.abs(c * 12 - Math.round(c * 12)) < 1e-9) ? s.map((c) => Math.round(c * 12) / 12) : null;
  }
  private pair(): [Expr, Expr] | null {
    const s = this.rootOfDelta();
    if (!s) return null;
    const two = times(this.A, 2);
    return [this.short(trim(polyAdd(minus(this.B), s)).length ? trim(polyAdd(minus(this.B), s)) : [0], two), this.short(trim(polyAdd(minus(this.B), minus(s))).length ? trim(polyAdd(minus(this.B), minus(s))) : [0], two)];
  }

  private roots(): Omit<Answer, "question"> {
    const { notes, x } = this;
    const { m } = this.g;
    const bad = this.notQuadratic();
    this.delta();
    const pair = this.pair();
    if (pair) {
      const s = this.rootOfDelta()!;
      if (degree(s) > 0) notes.aside("הדיסקרימיננטה היא ריבוע שלם, ולכן היא אף פעם לא שלילית", `\\Delta=\\left(${this.w(s)}\\right)^2\\ge 0`);
      notes.aside("נוסחת השורשים", `${x}_{1,2}=\\frac{-b\\pm\\sqrt{\\Delta}}{2a}=\\frac{${this.w(minus(this.B))}\\pm\\left(${this.w(s)}\\right)}{${this.w(times(this.A, 2))}}`);
      const line = `${x}_1=${tex(pair[0])},\\quad ${x}_2=${tex(pair[1])}`;
      notes.aside("הפתרונות", line);
      const same = this.zeros(this.D).filter((r) => !bad.some((b) => Math.abs(b.value - r.value) < 1e-9));
      for (const r of same) notes.aside("כאן שני הפתרונות מתלכדים", `${m}=${tex(r.expr)}:\\quad ${x}=${tex(num(Number(at(pair[0], m, r.value).toFixed(6))))}`);
      const ok = this.agrees(sortRoots([...bad, ...same]), (v, xs) => { const want = pair.map((e) => at(e, m, v)).sort((p, q) => p - q); return xs.length === 2 && xs.every((y, i) => Math.abs(y - want[i]) < 1e-5 * (1 + Math.abs(y))); });
      return { steps: notes.steps, answer: line, verified: ok };
    }
    const c = this.condition("יש פתרונות כאשר $\\Delta\\ge 0$", this.e(this.D), "\\ge ");
    // (2m ± √(12 − 8m))/(2m − 2) is written without the 2
    const half = this.B.every((c) => c % 2 === 0) && this.D.every((c) => c % 4 === 0) ? 2 : 1;
    const [top, under, bottom] = [times(minus(this.B), 1 / half), times(this.D, 1 / half ** 2), times(this.A, 2 / half)];
    const root = call("sqrt", this.e(under));
    const line = `${x}_{1,2}=${tex(bin("/", zero(this.B) ? root : bin("+", this.e(top), root), this.e(bottom))).replace(/\+?\s*\\sqrt/, "\\pm \\sqrt")}`;
    const set = writeSet(c.points, (v) => c.holds(v) && Math.abs(this.n(this.A, v)) > 1e-9, m);
    if (set === "\\varnothing") { notes.tell("**אין פתרון לאף ערך של הפרמטר.**"); return { steps: notes.steps, answer: "אין פתרון", verified: this.agrees(c.points, (_, xs) => !xs.length) }; }
    notes.aside(`נוסחת השורשים, כאשר $${set}$`, line);
    const points = sortRoots([...c.points, ...bad]);
    return { steps: notes.steps, answer: `${set}:\\ ${line}`, verified: this.agrees(points, (v, xs) => (c.holds(v) ? xs.length === 2 : !xs.length)) };
  }

  /** For which m does it hold for every x. */
  private everywhere(never: boolean): Omit<Answer, "question"> {
    const { notes, x } = this;
    const { m } = this.g;
    const asked = this.g.rel as Relation;
    const opposite: Record<Relation, Relation> = { "<": "\\ge ", ">": "\\le ", "\\le ": ">", "\\ge ": "<" };
    const rel = never ? opposite[asked] : asked;
    if (never) notes.aside(`אין אף פתרון כאשר ההפך נכון לכל $${x}$`, `${writeIn(this.g.c, m, x)}${rel}0`);
    const up = rel === ">" || rel === "\\ge ";
    const open = rel === ">" || rel === "<";
    notes.tell(`הפרבולה נמצאת כולה ${up ? "מעל" : "מתחת"} לציר $${x}$${open ? "" : " או נוגעת בו"} בשני תנאים: היא ${up ? "מחייכת ($a>0$)" : "בוכה ($a<0$)"}, ו${open ? "אין לה חיתוך עם הציר ($\\Delta<0$)" : "אין לה יותר מנקודה אחת עם הציר ($\\Delta\\le 0$)"}.`);
    const bad = this.notQuadratic(true);
    for (const r of bad) {
      const [b, c] = [this.n(this.B, r.value), this.n(this.C, r.value)].map((v) => Number(v.toFixed(9)) + 0);
      const yes = !b && check(rel, c);
      notes.aside(`כאשר $${m}=${tex(r.expr)}$ אין $${x}^2$, ובודקים בנפרד: ${yes ? "מתקיים" : "לא מתקיים"} לכל $${x}$`, `${writePoly([c, b], x)}${rel}0`);
    }
    const a = this.condition(up ? "$a>0$" : "$a<0$", this.e(this.A), up ? ">" : "<");
    this.delta();
    const d = this.condition(open ? "$\\Delta<0$" : "$\\Delta\\le 0$", this.e(this.D), open ? "<" : "\\le ");
    const points = sortRoots([...a.points, ...d.points, ...bad]);
    const flat = (v: number) => bad.some((r) => Math.abs(r.value - v) < 1e-9) && Math.abs(this.n(this.B, v)) < 1e-9 && check(rel, Number(this.n(this.C, v).toFixed(9)));
    const holds = (v: number) => (a.holds(v) && d.holds(v)) || flat(v);
    notes.tell("**שני התנאים צריכים להתקיים יחד, ולכן לוקחים את החיתוך.**");
    const probe = Array.from({ length: 400 }, (_, i) => Math.sinh(-7 + (14 * (i + 0.37)) / 400));
    const ok = this.samples(points).every((v) => holds(v) === [...probe, -this.n(this.B, v) / (2 * this.n(this.A, v))].every((y) => check(rel, this.g.value(y, v))));
    return this.end(writeSet(points, holds, m), points, ok);
  }

  /** The left side as a polynomial of t. */
  private inT = (t: number, m: number) => (this.n(this.A, m) * t + this.n(this.B, m)) * t + this.n(this.C, m);

  /** For which m does it hold for every x, when only some values of t are possible. */
  private everyT(never: boolean): Omit<Answer, "question"> {
    const { notes, x } = this;
    const { m } = this.g;
    const { positive, expr } = this.g.inside!;
    const asked = this.g.rel as Relation;
    const opposite: Record<Relation, Relation> = { "<": "\\ge ", ">": "\\le ", "\\le ": ">", "\\ge ": "<" };
    const rel = never ? opposite[asked] : asked;
    const range = { yes: `$${x}>0$`, zero: `$${x}\\ge 0$`, no: `$${x}$` }[positive];
    if (never) notes.aside(`אין אף פתרון כאשר ההפך נכון לכל ${range}`, `${writeIn(this.g.c, m, x)}${rel}0`);
    else notes.tell(`$${tex(expr)}$ עובר על כל הערכים האפשריים, ולכן צריך שאי־השוויון יתקיים לכל ${range}.`);
    const up = rel === ">" || rel === "\\ge ";
    const strict = rel === ">" || rel === "<";
    const above: Relation = up ? ">" : "<";
    /** With t = 0 in the domain a root there isn't allowed. */
    const touch = !strict || positive === "yes";
    const probe = [...Array.from({ length: 160 }, (_, i) => Math.exp(-14 + (28 * i) / 159)), ...(positive === "zero" ? [0] : positive === "no" ? Array.from({ length: 160 }, (_, i) => -Math.exp(-14 + (28 * i) / 159)) : [])];
    const everywhere = (v: number) => { const top = -this.n(this.B, v) / (2 * this.n(this.A, v)); return [...probe, ...(Number.isFinite(top) && (positive === "no" || top > 0) ? [top] : [])].every((t) => { const y = this.inT(t, v); return check(rel, Math.abs(y) < 1e-10 * (1 + t * t) ? 0 : y); }); };
    const bad = this.quadratic() ? this.notQuadratic(true) : [];
    for (const r of bad) {
      const [b, c] = [this.n(this.B, r.value), this.n(this.C, r.value)].map((v) => Number(v.toFixed(9)) + 0);
      notes.aside(`כאשר $${m}=${tex(r.expr)}$ אין $${x}^2$, ובודקים בנפרד: ${everywhere(r.value) ? "מתקיים" : "לא מתקיים"} לכל ${range}`, `${writePoly([c, b], x)}${rel}0`);
    }
    const loose: Relation = up ? "\\ge " : "\\le ";
    let points: Root[];
    let holds: (v: number) => boolean;
    if (!this.quadratic()) {
      if (positive === "no") {
        notes.tell(`זה ישר, ו-$${x}$ יכול להיות כל מספר. לכן השיפוע חייב להיות אפס, והמספר שנשאר מקיים את אי־השוויון.`);
        points = this.zeros(this.B, notes);
        holds = (v) => Math.abs(this.n(this.B, v)) < 1e-9 && check(rel, this.n(this.C, v));
      } else {
        notes.tell(`זה ישר, שמתחיל ב-$${x}=0$. הוא נשאר ${up ? "מעל" : "מתחת ל"}ציר כשהשיפוע לא ${up ? "שלילי" : "חיובי"}, וגם הערך ב-$${x}=0$ ${touch ? `לא ${up ? "שלילי" : "חיובי"}` : up ? "חיובי" : "שלילי"}.`);
        const all = this.together([this.condition("השיפוע", this.e(this.B), loose), this.condition(`הערך ב-$${x}=0$`, this.e(this.C), touch ? loose : above)], (v) => !strict || Math.abs(this.n(this.B, v)) + Math.abs(this.n(this.C, v)) > 1e-9, [...this.zeros(this.B), ...this.zeros(this.C)]);
        ({ points, holds } = all);
      }
    } else {
      const none: Relation = strict ? "<" : "\\le ";
      notes.tell(`הפרבולה צריכה להיות ${up ? "מחייכת ($a>0$)" : "בוכה ($a<0$)"}${positive === "no" ? `, בלי ${strict ? "חיתוך" : "יותר מנקודה אחת"} עם הציר` : `, ובנוסף אחת משתיים: ${strict ? "אין לה שורשים" : "אין לה שני שורשים שונים"}, או ששני השורשים ${touch ? "לא חיוביים" : "שליליים"}. אז החלק של ${range} נשאר ${up ? "מעל" : "מתחת ל"}ציר`}.`);
      const a = this.condition(up ? "$a>0$" : "$a<0$", this.e(this.A), above);
      this.delta();
      const first = this.condition(`${positive === "no" ? "" : "אפשרות א: "}$\\Delta${none}0$`, this.e(this.D), none);
      const ways = [first];
      if (positive !== "no") {
        const [sum, product] = [this.short(minus(this.B), this.A), this.short(this.C, this.A)];
        notes.aside(`אפשרות ב: $\\Delta\\ge 0$ ושני השורשים ${touch ? "לא חיוביים" : "שליליים"}. נוסחאות וייטה`, `${x}_1+${x}_2=-\\frac{b}{a}=${tex(sum)},\\qquad ${x}_1\\cdot ${x}_2=\\frac{c}{a}=${tex(product)}`);
        const second = this.together([
          this.condition("$\\Delta\\ge 0$", this.e(this.D), "\\ge "),
          this.condition(touch ? "הסכום לא חיובי" : "הסכום שלילי", sum, touch ? "\\le " : "<"),
          this.condition(touch ? "המכפלה לא שלילית" : "המכפלה חיובית", product, touch ? "\\ge " : ">"),
        ]);
        notes.aside("אפשרות ב, שלושת התנאים יחד", second.set);
        ways.push(second);
      }
      points = sortRoots([...a.points, ...ways.flatMap((w) => w.points), ...bad]);
      holds = (v) => (bad.some((r) => Math.abs(r.value - v) < 1e-9) ? everywhere(v) : a.holds(v) && ways.some((w) => w.holds(v)));
      notes.tell(positive === "no" ? "**שני התנאים צריכים להתקיים יחד.**" : `**לוקחים את האיחוד של שתי האפשרויות, ורק את הערכים שבהם ${up ? "$a>0$" : "$a<0$"}.**`);
    }
    const ok = this.samples(points).every((v) => holds(v) === everywhere(v)) && this.follows();
    return this.end(writeSet(points, holds, m), points, ok);
  }
  /** The polynomial of t is really the exercise. */
  private follows() {
    const { m, value, inside, x } = this.g;
    return [0.31, 1.7, 2.9].every((y) => [-2.3, 0.7, 4.1].every((v) => { const [p, q] = [value(y, v), this.inT(evaluate(inside!.expr, { [x]: y }), v)]; return Math.abs(p - q) < 1e-7 * (1 + Math.abs(q)); })) && !!m;
  }

  /** By the parameter, through t: the order of the roots and their signs decide. */
  private solveInside(): Omit<Answer, "question"> {
    const { notes, x } = this;
    const { m, inside } = this.g;
    const rel = this.g.rel as Relation;
    const { positive } = inside!;
    const bad = this.quadratic() ? this.notQuadratic(true) : [];
    let roots: Expr[];
    if (this.quadratic()) {
      this.delta();
      const pair = this.pair();
      if (!pair) throw new NoWay("השורשים כאן לא נכתבים בלי שורש של ביטוי עם הפרמטר. אפשר לשאול מתי אי־השוויון מתקיים לכל x, או מתי אין לו פתרון");
      roots = pair;
      notes.aside("השורשים של המשוואה המתאימה", `${x}_1=${tex(pair[0])},\\quad ${x}_2=${tex(pair[1])}`);
    } else {
      roots = [this.short(minus(this.C), this.B)];
      notes.aside("מתי יש שוויון", `${x}=${tex(roots[0])}`);
    }
    const points = sortRoots([...bad, ...this.zeros(this.D), ...(positive === "no" ? [] : this.zeros(this.C)), ...(this.quadratic() ? [] : this.zeros(this.B))]);
    if (points.length) notes.tell(`הסדר של השורשים, ${positive === "no" ? "" : "הסימנים שלהם, "}והכיוון של הפרבולה משתנים רק ב-$${points.map((p) => `${m}=${tex(p.expr)}`).join(",\\ ")}$. לכן בודקים כל תחום בנפרד${positive === "no" ? "" : `, וזוכרים ש-$${x}${positive === "yes" ? ">" : "\\ge "}0$`}.`.replace("של הפרבולה", this.quadratic() ? "של הפרבולה" : "של הישר"));
    const from = { yes: "open", zero: "closed", no: "none" }[positive] as "open" | "closed" | "none";
    const onRoot = rel === "\\le " || rel === "\\ge ";
    /** What holds for this m: in t and in x. At a special value the ends are numbers. */
    const cell = (v: number, special: boolean): { t: Span[]; x: Span[] } => {
      const found = special ? (() => { const s = this.solutions(v); return s === "all" ? [] : s.map((value) => ({ value, expr: written(Math.abs(value) < 1e-9 ? 0 : value).expr })); })() : roots.map((expr) => ({ expr, value: at(expr, m, v) }));
      const ends = found.map((e) => (Math.abs(e.value) < 1e-9 ? { ...e, value: 0 } : e)).filter((e) => positive === "no" || e.value > 0 || (e.value === 0 && positive === "zero")).sort((p, q) => p.value - q.value);
      const spans = spansOf(ends, from, (t) => check(rel, this.solutions(v) === "all" ? 0 : this.inT(t, v)), onRoot);
      return { t: spans, x: toX(spans, inside!) };
    };
    const gaps = between(points).map((v) => cell(v, false));
    const cells = gaps.flatMap((g, i) => {
      if (!points[i]) return [g];
      const own = cell(points[i].value, true);
      const env = { [m]: points[i].value };
      // what is written for the part beside it may be right here too
      const beside = [g, gaps[i + 1]].find((c) => sameSpans(numbersIn(c.x, env), numbersIn(own.x, env)));
      return [g, beside ?? own];
    });
    const unknown = this.g.x;
    const text = cells.map((c) => writeSpans(c.x, unknown));
    const indexOf = (v: number) => { const i = points.findIndex((p) => Math.abs(p.value - v) < 1e-9); return i >= 0 ? 2 * i + 1 : 2 * points.filter((p) => p.value < v).length; };
    const lines: string[] = [];
    for (const t of new Set(text)) {
      const set = writeSet(points, (v) => text[indexOf(v)] === t, m);
      const inT = writeSpans(cells[text.indexOf(t)].t, x);
      const all = set === `${m}\\in\\mathbb{R}`;
      const shown = positive === "yes" && inT === `${x}\\in\\mathbb{R}` ? `${x}>0` : positive === "zero" && inT === `${x}\\in\\mathbb{R}` ? `${x}\\ge 0` : inT;
      notes.aside(all ? "לכל ערך של הפרמטר" : `כאשר $${set}$`, t === "\\varnothing" ? t : `${shown}\\ \\Rightarrow\\ ${t}`);
      lines.push(all ? t : `${set}:\\quad ${t}`);
    }
    if (lines.length > 1) notes.aside("סיכום", `\\begin{array}{l}${lines.join(" \\\\ ")}\\end{array}`);
    const xs = Array.from({ length: 120 }, (_, i) => Math.sinh(-5 + (10 * (i + 0.37)) / 120));
    const ok = [...this.samples(points), ...points.map((p) => p.value)].every((v) => {
      const now = numbersIn(cells[indexOf(v)].x, { [m]: v });
      return xs.every((y) => { const f = this.g.value(y, v); return isIn(now, y) === (Number.isFinite(f) && check(rel, f)) || Math.abs(f) < 1e-7; });
    });
    return { steps: notes.steps, answer: lines.join(";\\ "), verified: ok, note: points.some((p) => p.approx) ? "חלק מהערכים מעוגלים, כי אין להם צורה פשוטה." : undefined };
  }

  /** The roots are written with m, so the answer depends on which of them is bigger. */
  private quadraticInequality(): Omit<Answer, "question"> {
    const { notes, x } = this;
    const { m } = this.g;
    const rel = this.g.rel as Relation;
    if (degree(this.A) > 0) throw new NoWay(`לפתור לפי $${m}$ אפשר כאן רק כשהמקדם של $${x}^2$ הוא מספר. אפשר לשאול מתי אי־השוויון מתקיים לכל $${x}$`.replace(/\$/g, ""));
    this.delta();
    const pair = this.pair();
    if (!pair) throw new NoWay("השורשים כאן לא נכתבים בלי שורש של ביטוי עם הפרמטר. אפשר לשאול מתי אי־השוויון מתקיים לכל x, או מתי אין לו פתרון");
    const [p, q] = pair;
    notes.aside("השורשים של המשוואה המתאימה", `${x}_1=${tex(p)},\\quad ${x}_2=${tex(q)}`);
    const inner = (this.A[0] > 0) === (rel === "<" || rel === "\\le ");
    notes.tell(`הפרבולה ${this.A[0] > 0 ? "מחייכת" : "בוכה"}, ולכן הפתרון הוא ${inner ? "בין השורשים" : "מחוץ לשורשים"}. צריך לדעת איזה שורש גדול יותר.`);
    const edge = rel === "<" || rel === ">" ? "<" : "\\le ";
    const write = (lo: Expr, hi: Expr) => (inner ? `${tex(lo)}${edge}${x}${edge}${tex(hi)}` : `${x}${edge}${tex(lo)}\\ \\lor\\ ${x}${edge === "<" ? ">" : "\\ge "}${tex(hi)}`);
    const lines: string[] = [];
    const gap = bin("-", p, q);
    const points = this.zeros(this.D);
    if (!points.length) {
      const [lo, hi] = at(gap, m, 0.37) > 0 ? [q, p] : [p, q];
      notes.aside("ההפרש בין השורשים קבוע, ולכן הסדר לא תלוי בפרמטר", write(lo, hi));
      lines.push(write(lo, hi));
    } else {
      const big = this.condition(`מתי $${x}_1>${x}_2$`, cancel(gap, m), ">");
      const [first, second] = [writeSet(points, big.holds, m), writeSet(points, (v) => at(gap, m, v) < -1e-9, m)];
      for (const [set, lo, hi] of [[first, q, p], [second, p, q]] as const) {
        if (set === "\\varnothing") continue;
        notes.aside(`כאשר $${set}$`, write(lo, hi));
        lines.push(`${set}:\\quad ${write(lo, hi)}`);
      }
      for (const r of points) {
        const at0 = tex(num(Number(at(p, m, r.value).toFixed(6))));
        const text = inner ? (edge === "<" ? "\\varnothing" : `${x}=${at0}`) : edge === "<" ? `${x}\\ne ${at0}` : `${x}\\in\\mathbb{R}`;
        notes.aside(`כאשר $${m}=${tex(r.expr)}$ השורשים שווים`, text);
        lines.push(`${m}=${tex(r.expr)}:\\quad ${text}`);
      }
      notes.aside("סיכום", `\\begin{array}{l}${lines.join(" \\\\ ")}\\end{array}`);
    }
    const ok = this.samples(points).every((v) => {
      const [lo, hi] = [at(p, m, v), at(q, m, v)].sort((s, t) => s - t);
      return [lo - 1.3, lo + (hi - lo) * 0.3, lo + (hi - lo) * 0.8, hi + 0.9].every((y) => check(rel, this.g.value(y, v)) === (inner === (y > lo && y < hi)));
    });
    return { steps: notes.steps, answer: lines.join(";\\ "), verified: ok };
  }
}
