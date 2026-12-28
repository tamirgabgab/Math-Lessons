import { constant, total } from "../analysis/poly";
import { bin, evaluate, neg, num, type Env, type Expr } from "../investigate/expr";
import { namesIn, niceSamples, readConditions, samplesOf, typed, writeSign } from "../letters/cases";
import { plainText } from "../letters/plain";
import { exists, solveFor, type Zero } from "../letters/solve";
import { writeEnv } from "../letters/study";
import { eliminate, valuesOf, type Equation, type Found } from "../letters/system";
import { ONE, World, type Frac } from "../letters/world";
import type { Step } from "../linalg/answers";
import { Notes, NoWay, tex } from "../steps/common";
import { sortRoots, writeSet } from "../steps/sets";
import { at, curveOf as anyCurve, on, same, X, Y, type Curve, type Pt, type Quad } from "./curve";
import type { Figure } from "./figure";

/**
 * Analytic geometry with up to four letters. A curve is Ax² + By² + Cx + Dy + E = 0, and the five numbers are
 * fractions in the letters. Three kinds of questions: finding the letters, answering with the letters, and the
 * relative position by the value of a letter.
 */
export interface LetterAnswer {
  question: string;
  steps: Step[];
  figure: Figure;
  verified: boolean;
  /** For what values the picture was drawn. */
  example: string;
}
type Five = [Frac, Frac, Frac, Frac, Frac];
interface Point { x: Frac; y: Frac }
interface Shape { q: Five; latex: string }

const r = String.raw;
export type FactKind = "point" | "tangent" | "axisX" | "axisY" | "centre" | "radius" | "chord" | "distance" | "slope" | "area" | "focus" | "relation";
export interface Fact { kind: FactKind; text: string; value: string }
export const FACTS: readonly (readonly [FactKind, string, string, string?])[] = [
  ["point", "עובר בנקודה", "(3, 4)"],
  ["tangent", "משיק לישר", "y=2x+5"],
  ["axisX", "משיק לציר x", ""],
  ["axisY", "משיק לציר y", ""],
  ["centre", "המרכז על הישר", "y=x"],
  ["radius", "הרדיוס", "5"],
  ["chord", "חותך מיתר בישר", "y=x+1", "אורך המיתר"],
  ["distance", "המרחק מהנקודה", "(1, 2)", "המרחק"],
  ["slope", "השיפוע", "2"],
  ["area", "שטח המשולש עם הצירים", "6"],
  ["focus", "מוקד בנקודה", "(2, 0)"],
  ["relation", "קשר בין הפרמטרים", "a+b=5"],
];

// ---------- reading ----------

const sidesOf = (text: string) => {
  const s = text.trim().replace(/[.,;]\s*$/, "").split("=");
  if (s.length !== 2 || s.some((x) => !x.trim())) throw new NoWay("צריך משוואה אחת עם סימן שוויון, למשל (x-a)^2+y^2=b^2");
  return s.map((x) => typed(x, "המשוואה"));
};
const inner = (text: string, name: string) => {
  const parts = text.trim().replace(/\\left|\\right/g, "").replace(/^[A-Za-z]?\s*\(([\s\S]*)\)$/, "$1").split(/[,;]/);
  if (parts.length !== 2) throw new NoWay(`הנקודה ${name} צריכה להיות מהצורה (a, 2b)`);
  return parts.map((p) => typed(p, `הנקודה ${name}`));
};
/** Every letter except x and y. */
function lettersOf(list: readonly Expr[]): string[] {
  const out = [...new Set(list.flatMap(namesIn))].filter((n) => n !== "x" && n !== "y").sort();
  return out;
}

/** The letters, the conditions on them, and everything that is asked again and again. */
class Plane {
  W: World;
  notes = new Notes();
  known: string;
  private holds: (env: Env) => boolean;
  constructor(public letters: string[], assumptions: string) {
    this.W = new World("x", letters);
    const list = readConditions(assumptions);
    const other = list.flatMap((c) => c.letters).find((l) => !letters.includes(l));
    if (other) throw new NoWay(`בתנאי מופיעה האות ${other}, שלא נמצאת בשאלה`);
    this.holds = (env) => list.every((c) => c.holds(env));
    this.W.samples = letters.length ? samplesOf(letters, this.holds) : [{}];
    if (!this.W.samples.length) throw new NoWay("אין ערכים של הפרמטרים שמקיימים את התנאים");
    this.known = list.map((c) => c.latex).join(",\\ ");
  }
  allowed = (env: Env) => this.holds(env);
  read = (e: Expr): Frac => this.W.read(e);
  tex = (f: Frac) => this.W.tex(f);
  /** In brackets when it's a sum or begins with a minus. */
  paren = (f: Frac) => { const s = this.tex(f); return /^-/.test(s) || /[+-]/.test(s.replace(/\{[^{}]*(\{[^{}]*\}[^{}]*)*\}/g, "").replace(/\\left\(.*?\\right\)/g, "")) ? r`\left(${s}\right)` : s; };
  sum = (...list: Frac[]) => list.reduce((a, b) => this.W.add(a, b));
  sq = (a: Frac) => this.W.mul(a, a);
  neg = (a: Frac) => this.W.times(a, -1);
  num = (n: number) => this.W.num(n);
  point = (p: Point) => r`\left(${this.tex(p.x)},\ ${this.tex(p.y)}\right)`;
  readPoint = (text: string, name: string): Point => { const [x, y] = inner(text, name).map(this.read); return { x, y }; };

  /** The five coefficients of an expression in x and y. */
  five(e: Expr): Five {
    const { W } = this;
    type Poly = Map<string, Frac>;
    const free = (x: Expr) => !namesIn(x).some((n) => n === "x" || n === "y");
    const mono = (k: string, f: Frac): Poly => new Map([[k, f]]);
    const add = (a: Poly, b: Poly, k: number): Poly => {
      const out = new Map(a);
      for (const [key, f] of b) { const s = W.add(out.get(key) ?? W.zero, f, k); if (W.isZero(s)) out.delete(key); else out.set(key, s); }
      return out;
    };
    const mul = (a: Poly, b: Poly): Poly => {
      let out: Poly = new Map();
      for (const [p, f] of a) for (const [q, g] of b) { const [i, j] = p.split(",").map(Number); const [k, l] = q.split(",").map(Number); out = add(out, mono(`${i + k},${j + l}`, W.mul(f, g)), 1); }
      return out;
    };
    const bad = () => new NoWay("הכלי עובד עם ישר, מעגל, פרבולה ואליפסה. את x ואת y לא כותבים במכנה או מתחת לשורש");
    const go = (x: Expr): Poly => {
      if (free(x)) { const f = this.read(x); return W.isZero(f) ? new Map() : mono("0,0", f); }
      if (x.t === "var") return mono(x.name === "x" ? "1,0" : "0,1", W.one);
      if (x.t === "neg") return add(new Map(), go(x.a), -1);
      if (x.t !== "bin") throw bad();
      if (x.op === "+" || x.op === "-") return add(go(x.a), go(x.b), x.op === "+" ? 1 : -1);
      if (x.op === "*") return mul(go(x.a), go(x.b));
      if (x.op === "/" && free(x.b)) return mul(go(x.a), mono("0,0", W.div(W.one, this.read(x.b))));
      if (x.op === "^" && x.b.t === "num" && [1, 2, 3, 4].includes(x.b.v)) { const a = go(x.a); let out = a; for (let i = 1; i < x.b.v; i++) out = mul(out, a); return out; }
      throw bad();
    };
    const p = go(e);
    if ([...p.keys()].some((k) => !["2,0", "0,2", "1,0", "0,1", "0,0"].includes(k))) throw bad();
    return ["2,0", "0,2", "1,0", "0,1", "0,0"].map((k) => p.get(k) ?? W.zero) as Five;
  }
  shape(text: string): Shape {
    const [L, R] = sidesOf(text);
    return { q: this.five(bin("-", L, R)), latex: `${tex(L)}=${tex(R)}` };
  }

  // ---------- writing ----------

  private term(f: Frac, e: Expr | null): Expr | null {
    if (this.W.isZero(f)) return null;
    const w = this.W.write(f);
    if (!e) return w;
    const n = this.W.numberOf(f);
    if (n !== null) return n === 1 ? e : n === -1 ? neg(e) : n < 0 ? neg(bin("*", constant(-n), e)) : bin("*", constant(n), e);
    return w.t === "neg" ? neg(bin("*", w.a, e)) : bin("*", w, e);
  }
  sumOf = (list: readonly (readonly [Frac, Expr | null])[]): Expr => {
    const parts = list.map(([f, e]) => this.term(f, e)).filter((x): x is Expr => !!x);
    return parts.length ? total(parts) : num(0);
  };
  /** x − a, x + 2 or x */
  shift = (v: Expr, by: Frac) => this.sumOf([[this.W.one, v], [this.neg(by), null]]);
  line(q: Five): string {
    const [, , a, b, c] = q;
    return this.W.isZero(b) ? `x=${this.tex(this.W.div(this.neg(c), a))}` : `y=${tex(this.sumOf([[this.W.div(this.neg(a), b), X], [this.W.div(this.neg(c), b), null]]))}`;
  }
  circle = (c: Point, r2: Frac) => `${tex(total([X, Y].map((v, i) => bin("^", this.shift(v, i ? c.y : c.x), num(2)))))}=${this.tex(r2)}`;
  general = (q: Five) => `${tex(this.sumOf([[q[0], bin("^", X, num(2))], [q[1], bin("^", Y, num(2))], [q[2], X], [q[3], Y], [q[4], null]]))}=0`;

  // ---------- what a curve is ----------

  kind(q: Five): "line" | "circle" | "ellipse" | "upright" | "sideways" {
    const { W } = this;
    const [a, b] = q.map((f) => W.isZero(f));
    if (a && b) return "line";
    if (a) return "sideways";
    if (b) return "upright";
    return W.equal(q[0], q[1]) ? "circle" : "ellipse";
  }
  centre = (q: Five): Point => ({ x: this.W.div(this.neg(q[2]), this.W.times(q[0], 2)), y: this.W.div(this.neg(q[3]), this.W.times(q[1], 2)) });
  /** K in A(x − p)² + B(y − q)² = K */
  right(q: Five): Frac { const c = this.centre(q); return this.W.sub(this.sum(this.W.mul(q[0], this.sq(c.x)), this.W.mul(q[1], this.sq(c.y))), q[4]); }
  radius2 = (q: Five): Frac => this.W.div(this.right(q), q[0]);
  put = (q: Five, p: Point): Frac => this.sum(this.W.mul(q[0], this.sq(p.x)), this.W.mul(q[1], this.sq(p.y)), this.W.mul(q[2], p.x), this.W.mul(q[3], p.y), q[4]);
  /** The square of the distance from a point to a line. */
  far2 = (p: Point, l: Five): Frac => this.W.div(this.sq(this.sum(this.W.mul(l[2], p.x), this.W.mul(l[3], p.y), l[4])), this.W.add(this.sq(l[2]), this.sq(l[3])));
  between2 = (a: Point, b: Point): Frac => this.W.add(this.sq(this.W.sub(a.x, b.x)), this.sq(this.W.sub(a.y, b.y)));

  /** The line inside the curve: a, b, c of the equation that is left in one unknown. */
  meet(q: Five, l: Five): { coefficients: [Frac, Frac, Frac]; by: "x" | "y"; m: Frac; n: Frac } {
    const { W } = this;
    const by = W.isZero(l[3]) ? "y" : "x";
    // the other coordinate is m·t + n
    const [m, n] = by === "x" ? [W.div(this.neg(l[2]), l[3]), W.div(this.neg(l[4]), l[3])] : [W.zero, W.div(this.neg(l[4]), l[2])];
    const [A, B, C, D] = by === "x" ? [q[0], q[1], q[2], q[3]] : [q[1], q[0], q[3], q[2]];
    return {
      by, m, n,
      coefficients: [
        W.add(A, W.mul(B, this.sq(m))),
        this.sum(C, W.times(W.mul(B, W.mul(m, n)), 2), W.mul(D, m)),
        this.sum(W.mul(B, this.sq(n)), W.mul(D, n), q[4]),
      ],
    };
  }
  delta = ([a, b, c]: [Frac, Frac, Frac]): Frac => this.W.sub(this.sq(b), this.W.times(this.W.mul(a, c), 4));
  oneUnknown = ([a, b, c]: [Frac, Frac, Frac], by: "x" | "y") => { const v = by === "x" ? X : Y; return `${tex(this.sumOf([[a, bin("^", v, num(2))], [b, v], [c, null]]))}=0`; };

  // ---------- numbers and the picture ----------

  numbers = (q: Five, env: Env): Quad => q.map((f) => this.W.at(f, env)) as unknown as Quad;
  at = (p: Point, env: Env): Pt => ({ x: this.W.at(p.x, env), y: this.W.at(p.y, env) });
  /** Small whole values for which everything exists. */
  example(fits: (env: Env) => boolean): Env {
    const all = this.letters.length ? niceSamples(this.letters) : [{}];
    const ok = (env: Env) => { try { return this.holds(env) && fits(env); } catch { return false; } };
    const env = all.slice(0, 3000).find(ok) ?? this.W.samples.find(ok);
    if (!env) throw new NoWay("אין ערכים של הפרמטרים שעבורם הציור קיים");
    return env;
  }
  given = (what: string) => `${this.known ? `ידוע ש-$${this.known}$. ` : ""}${what}`;
}

/** A hyperbola isn't worked out with letters. */
function curveOf(q: Quad): Exclude<Curve, { kind: "hyperbola" }> {
  const c = anyCurve(q);
  if (c.kind === "hyperbola") throw new NoWay("זו היפרבולה, ועם אותיות הכלי עובד עם ישר, מעגל, פרבולה ואליפסה");
  return c;
}
const HEB = { line: "ישר", circle: "מעגל", ellipse: "אליפסה", upright: "פרבולה", sideways: "פרבולה" } as const;
const name = (p: Point, letter: string, P: Plane) => `$${letter}${P.point(p)}$`;

// ---------- 1. finding the letters ----------

export function findByFacts(main: string, facts: readonly Fact[], assumptions: string): LetterAnswer & { answer: string } {
  const sides = sidesOf(main);
  const texts: Expr[] = [...sides];
  for (const f of facts) {
    if (["point", "distance", "focus"].includes(f.kind)) texts.push(...inner(f.text, "הנתונה"));
    else if (["tangent", "centre", "chord", "relation"].includes(f.kind)) texts.push(...sidesOf(f.text));
    else if (["radius", "slope", "area"].includes(f.kind)) texts.push(typed(f.text, "הנתון"));
    if (f.kind === "distance" || f.kind === "chord") texts.push(typed(f.value, "הנתון"));
  }
  const letters = lettersOf(texts);
  if (!letters.length) throw new NoWay("אין פרמטרים במשוואה. את מה שמחפשים כותבים באות, למשל (x-a)^2+y^2=25");
  const P = new Plane(letters, assumptions);
  const { W, notes } = P;
  const c = P.shape(main);
  const kind = P.kind(c.q);
  const round = () => { if (kind !== "circle") throw new NoWay("הנתון הזה מתאים רק למעגל"); };
  const given: string[] = [];
  const equations: Equation[] = [];
  const lines: Five[] = [];
  const points: { p: Point; name: string }[] = [];
  const add = (value: Frac, why: string, shown: string) => {
    equations.push({ value, name: `משוואה (${equations.length + 1})` });
    notes.aside(`${why}. זו משוואה (${equations.length})`, shown);
  };
  let centre: Point | null = null;
  let r2: Frac | null = null;
  const needCircle = () => {
    round();
    if (centre && r2) return { m: centre, r2 };
    centre = P.centre(c.q);
    r2 = P.radius2(c.q);
    notes.aside("המרכז והרדיוס מתוך המשוואה", r`M${P.point(centre)},\qquad R^2=${P.tex(r2)}`);
    points.push({ p: centre, name: "M" });
    return { m: centre, r2 };
  };
  const touch = (l: Five, shown: string) => {
    if (kind === "line") throw new NoWay("ישר לא משיק לישר");
    if (kind === "circle") {
      const { m, r2: R2 } = needCircle();
      const d2 = P.far2(m, l);
      const top = P.sum(W.mul(l[2], m.x), W.mul(l[3], m.y), l[4]);
      add(W.sub(d2, R2), `המעגל משיק ל${shown}, ולכן המרחק מהמרכז אליו שווה לרדיוס. מעלים בריבוע`, W.numberOf(W.add(P.sq(l[2]), P.sq(l[3]))) === 1 ? `${P.tex(P.sq(top))}=${P.tex(R2)}` : r`\frac{\left(${P.tex(top)}\right)^2}{${P.tex(W.add(P.sq(l[2]), P.sq(l[3])))}}=${P.tex(R2)}`);
      return;
    }
    const meet = P.meet(c.q, l);
    notes.aside(`מציבים את ${shown.startsWith("ישר") ? "ה" : ""}${shown} במשוואה`, P.oneUnknown(meet.coefficients, meet.by));
    add(P.delta(meet.coefficients), "משיק: יש נקודה משותפת אחת, ולכן $\\Delta=0$", r`\Delta=b^2-4ac=${P.tex(P.delta(meet.coefficients))}=0`);
  };
  const axis = (which: "x" | "y"): Five => (which === "x" ? [W.zero, W.zero, W.zero, W.one, W.zero] : [W.zero, W.zero, W.one, W.zero, W.zero]);

  for (const f of facts) {
    const value = () => P.read(typed(["distance", "chord"].includes(f.kind) ? f.value : f.text, "הנתון"));
    switch (f.kind) {
      case "point": {
        const p = P.readPoint(f.text, "הנתונה");
        given.push(`ה${HEB[kind]} עובר${kind === "circle" || kind === "line" ? "" : "ת"} בנקודה ${name(p, "", P)}`);
        add(P.put(c.q, p), "מציבים את הנקודה במשוואה", `${P.tex(P.put(c.q, p))}=0`);
        points.push({ p, name: "A" });
        break;
      }
      case "tangent": {
        const l = P.shape(f.text);
        if (P.kind(l.q) !== "line") throw new NoWay("המשיק צריך להיות ישר, למשל y=2x+5");
        given.push(`הישר $${l.latex}$ משיק ל${HEB[kind]}`);
        lines.push(l.q);
        touch(l.q, `ישר $${l.latex}$`);
        break;
      }
      case "axisX":
      case "axisY": {
        const a = f.kind === "axisX" ? "x" : "y";
        given.push(`ה${HEB[kind]} משיק${kind === "circle" ? "" : "ה"} לציר $${a}$`);
        touch(axis(a), `ציר $${a}$`);
        break;
      }
      case "centre": {
        const l = P.shape(f.text);
        if (P.kind(l.q) !== "line") throw new NoWay("צריך משוואה של ישר, למשל y=x");
        given.push(`מרכז המעגל נמצא על הישר $${l.latex}$`);
        const { m } = needCircle();
        add(P.put(l.q, m), "המרכז מקיים את משוואת הישר", `${P.tex(P.put(l.q, m))}=0`);
        lines.push(l.q);
        break;
      }
      case "radius": {
        const v = value();
        given.push(`רדיוס המעגל הוא $${P.tex(v)}$`);
        const { r2: R2 } = needCircle();
        add(W.sub(R2, P.sq(v)), "הרדיוס נתון", `${P.tex(R2)}=${P.tex(P.sq(v))}`);
        break;
      }
      case "chord": {
        const l = P.shape(f.text);
        const v = value();
        if (P.kind(l.q) !== "line") throw new NoWay("צריך משוואה של ישר, למשל y=x+1");
        given.push(`המעגל חותך מהישר $${l.latex}$ מיתר שאורכו $${P.tex(v)}$`);
        const { m, r2: R2 } = needCircle();
        const d2 = P.far2(m, l.q);
        const half = W.div(P.sq(v), P.num(4));
        notes.aside("ריבוע המרחק מהמרכז לישר", `d^2=${P.tex(d2)}`);
        add(W.sub(R2, W.add(d2, half)), "האנך מהמרכז חוצה את המיתר, ולפי פיתגורס $R^2=d^2+\\left(\\frac{\\ell}{2}\\right)^2$", `${P.tex(R2)}=${P.tex(d2)}+${P.tex(half)}`);
        lines.push(l.q);
        break;
      }
      case "distance": {
        const p = P.readPoint(f.text, "הנתונה");
        const v = value();
        points.push({ p, name: "A" });
        if (kind === "line") {
          given.push(`המרחק של הנקודה ${name(p, "A", P)} מהישר הוא $${P.tex(v)}$`);
          const d2 = P.far2(p, c.q);
          add(W.sub(d2, P.sq(v)), "המרחק מנקודה לישר, בריבוע", `d^2=${P.tex(d2)}=${P.tex(P.sq(v))}`);
        } else {
          given.push(`המרחק של הנקודה ${name(p, "A", P)} ממרכז המעגל הוא $${P.tex(v)}$`);
          const { m } = needCircle();
          add(W.sub(P.between2(m, p), P.sq(v)), "המרחק בין שתי נקודות, בריבוע", `AM^2=${P.tex(P.between2(m, p))}=${P.tex(P.sq(v))}`);
        }
        break;
      }
      case "slope": {
        const v = value();
        if (kind !== "line") throw new NoWay("שיפוע מתאים רק לישר");
        if (W.isZero(c.q[3])) throw new NoWay("הישר מאונך לציר x, ואין לו שיפוע");
        given.push(`שיפוע הישר הוא $${P.tex(v)}$`);
        const m = W.div(P.neg(c.q[2]), c.q[3]);
        add(W.sub(m, v), "השיפוע מתוך המשוואה", `m=${P.tex(m)}=${P.tex(v)}`);
        break;
      }
      case "area": {
        const v = value();
        if (kind !== "line") throw new NoWay("שטח המשולש עם הצירים מתאים רק לישר");
        given.push(`הישר יוצר עם הצירים משולש ששטחו $${P.tex(v)}$`);
        const [p, q] = [W.div(P.neg(c.q[4]), c.q[2]), W.div(P.neg(c.q[4]), c.q[3])];
        notes.aside("נקודות החיתוך עם הצירים", r`\left(${P.tex(p)},\ 0\right),\qquad \left(0,\ ${P.tex(q)}\right)`);
        const twice = W.mul(p, q);
        add(W.sub(P.sq(twice), W.times(P.sq(v), 4)), "השטח הוא חצי מכפלת הניצבים. מעלים בריבוע כדי לא לתלות בסימן", r`\left(${P.tex(twice)}\right)^2=\left(2\cdot ${P.paren(v)}\right)^2`);
        break;
      }
      case "focus": {
        const p = P.readPoint(f.text, "המוקד");
        points.push({ p, name: "F" });
        given.push(`ל${HEB[kind]} יש מוקד בנקודה ${name(p, "F", P)}`);
        if (kind === "upright" || kind === "sideways") {
          const { focus, vertex } = parabola(P, c.q, kind);
          notes.aside("הקדקוד והמוקד מתוך המשוואה", r`V${P.point(vertex)},\qquad F${P.point(focus)}`);
          for (const k of ["x", "y"] as const) if (!W.equal(focus[k], p[k])) add(W.sub(focus[k], p[k]), `שיעור ה-$${k}$ של המוקד`, `${P.tex(focus[k])}=${P.tex(p[k])}`);
        } else if (kind === "ellipse") {
          const m = P.centre(c.q);
          const [a2, b2] = [W.div(P.right(c.q), c.q[0]), W.div(P.right(c.q), c.q[1])];
          notes.aside("מתוך המשוואה", r`a^2=${P.tex(a2)},\qquad b^2=${P.tex(b2)}`);
          const flat = W.equal(m.y, p.y);
          if (!flat && !W.equal(m.x, p.x)) throw new NoWay("המוקד צריך להיות על ציר של האליפסה");
          const f2 = flat ? P.sq(W.sub(p.x, m.x)) : P.sq(W.sub(p.y, m.y));
          const [big, less] = flat ? [a2, b2] : [b2, a2];
          add(W.sub(W.sub(big, less), f2), "המוקד נמצא במרחק $c$ מהמרכז, ו-$c^2$ הוא הפרש הריבועים", `${P.tex(big)}-${P.paren(less)}=${P.tex(f2)}`);
        } else throw new NoWay("מוקד יש לפרבולה ולאליפסה");
        break;
      }
      case "relation": {
        const [a, b] = sidesOf(f.text);
        given.push(`$${tex(a)}=${tex(b)}$`);
        add(W.sub(P.read(a), P.read(b)), "הקשר הנתון", `${tex(a)}=${tex(b)}`);
      }
    }
  }
  if (!equations.length) throw new NoWay("צריך להוסיף לפחות נתון אחד");
  const found = eliminate(W, equations.filter((e) => !W.isZero(e.value)), letters.map((l) => W.slot(l)), notes);
  const good: { found: Found; env: Env }[] = [];
  let refused = "";
  for (const s of found) {
    const values = letters.filter((l) => s.has(W.slot(l))).map((l) => `${l}=${P.tex(s.get(W.slot(l))!)}`).join(",\\ ");
    const free = letters.filter((l) => !s.has(W.slot(l)));
    let why = "";
    const env = niceSamples(free).slice(0, 200).map((start) => valuesOf(W, s, letters, start)).find((e) => {
      if (!Object.values(e).every(Number.isFinite)) { why ||= "הערכים לא קיימים"; return false; }
      if (!P.allowed(e)) { why ||= `לא מתאים לתנאי $${P.known}$`; return false; }
      try { const got = curveOf(P.numbers(c.q, e)); if (kind !== "circle" && kind !== "ellipse" || got.kind === "circle" || got.kind === "ellipse") return true; why ||= "העקום משנה את הסוג שלו"; return false; } catch (err) { why ||= (err as Error).message; return false; }
    });
    if (!env) { refused = `הפתרון $${values}$ נפסל: ${why}.`; notes.tell(refused); continue; }
    good.push({ found: s, env });
  }
  if (!good.length) throw new NoWay(`אין ערכים של הפרמטרים שמתאימים לכל הנתונים. ${refused}`.trim());
  const answers = good.map((s) => letters.filter((l) => s.found.has(W.slot(l))).map((l) => `${l}=${P.tex(s.found.get(W.slot(l))!)}`).join(",\\ "));
  good.forEach((s, i) => {
    const q = c.q.map((f) => [...s.found].reduce((g, [slot, by]) => W.put(g, slot, by), f)) as Five;
    notes.aside(good.length > 1 ? `פתרון ${i + 1}` : "הפרמטרים", answers[i]);
    const k = P.kind(q);
    notes.aside("המשוואה", k === "circle" ? P.circle(P.centre(q), P.radius2(q)) : k === "line" ? P.line(q) : k === "upright" || k === "sideways" ? parabolaTex(P, q, k) : ellipseLatex(P, q));
  });
  const free = letters.filter((l) => good.every((s) => !s.found.has(W.slot(l))));
  if (free.length) notes.tell(`$${free.join(", ")}$ ${free.length > 1 ? "נשארו חופשיים: הנתונים לא קובעים אותם" : "נשאר חופשי: הנתונים לא קובעים אותו"}.`);
  const figure: Figure = {
    curves: good.slice(0, 2).flatMap(({ env }) => [{ curve: curveOf(P.numbers(c.q, env)) }, ...lines.map((l) => ({ curve: curveOf(P.numbers(l, env)), color: "#868e96" }))]),
    points: good.slice(0, 2).flatMap(({ env }) => points.map((p) => ({ p: P.at(p.p, env), name: p.name }))),
  };
  // the facts are measured again on the curve itself
  const verified = good.every(({ env }) => facts.every((f) => measure(P, c.q, f, env)));
  return {
    question: `${kind === "line" || kind === "circle" ? "נתון" : "נתונה"} ה${HEB[kind]} $${c.latex}$${P.known ? `, כאשר $${P.known}$` : ""}.\n${given.map((g) => `- ${g}.`).join("\n")}\nמצא את ${letters.length > 1 ? "הפרמטרים" : "הפרמטר"} $${letters.join(", ")}$.`,
    steps: notes.steps, answer: answers.join("\\ \\lor\\ "), figure, verified, example: free.length ? writeEnv(Object.fromEntries(free.map((l) => [l, good[0].env[l]]))) : "",
  };
}

/** A fact, checked with numbers and without the equations: distances and the number of common points. */
function measure(P: Plane, q: Five, f: Fact, env: Env): boolean {
  const c = curveOf(P.numbers(q, env));
  const n = (raw: string) => evaluate(typed(raw, "הנתון"), env);
  const pt = () => { const [x, y] = inner(f.text, "הנתונה"); return { x: evaluate(x, env), y: evaluate(y, env) }; };
  const lineAt = (text: string): Quad => P.numbers(P.shape(text).q, env);
  const far = (p: Pt, l: Quad) => Math.abs(l[2] * p.x + l[3] * p.y + l[4]) / Math.hypot(l[2], l[3]);
  const touches = (l: Quad) => { if (c.kind === "circle") return same(far(c.c, l), c.r); const [a, b, d] = P.meet(q, l.map((x) => P.num(x)) as Five).coefficients.map((x) => P.W.at(x, env)); return Math.abs(b * b - 4 * a * d) < 1e-6 * (1 + b * b); };
  switch (f.kind) {
    case "point": return on(c, pt());
    case "tangent": return touches(lineAt(f.text));
    case "axisX": return touches([0, 0, 0, 1, 0]);
    case "axisY": return touches([0, 0, 1, 0, 0]);
    case "centre": return c.kind === "circle" && far(c.c, lineAt(f.text)) < 1e-7;
    case "radius": return c.kind === "circle" && same(c.r, Math.abs(n(f.text)));
    case "chord": return c.kind === "circle" && same(2 * Math.sqrt(c.r ** 2 - far(c.c, lineAt(f.text)) ** 2), n(f.value));
    case "distance": return same(c.kind === "circle" ? Math.hypot(c.c.x - pt().x, c.c.y - pt().y) : c.kind === "line" ? far(pt(), c.q) : NaN, n(f.value));
    case "slope": return c.kind === "line" && same(-c.q[2] / c.q[3], n(f.text));
    case "area": return c.kind === "line" && same(Math.abs((c.q[4] / c.q[2]) * (c.q[4] / c.q[3])) / 2, n(f.text));
    case "focus": {
      // every point of a parabola is as far from the focus as from the directrix, and in an ellipse the sum stays the same
      const p = pt();
      if (c.kind === "ellipse") {
        const s = [0.3, 1.9, 3.7, 5.2].map((t) => { const [x, y] = [c.c.x + c.a * Math.cos(t), c.c.y + c.b * Math.sin(t)]; return Math.hypot(x - p.x, y - p.y) + Math.hypot(x - (2 * c.c.x - p.x), y - (2 * c.c.y - p.y)); });
        return s.every((v) => same(v, s[0]));
      }
      if (c.kind !== "parabola") return false;
      const g = (t: number) => c.a * t * t + c.b * t + c.c;
      const v = -c.b / (2 * c.a);
      const [u, w] = c.upright ? [p.x, p.y] : [p.y, p.x];
      const back = 2 * g(v) - w;
      return same(u, v) && [1.3, -2.1].every((t) => same(Math.hypot(v + t - u, g(v + t) - w), Math.abs(g(v + t) - back)));
    }
    case "relation": { const [a, b] = sidesOf(f.text); return same(evaluate(a, env), evaluate(b, env)); }
  }
}
function parabola(P: Plane, q: Five, kind: "upright" | "sideways"): { vertex: Point; focus: Point; p4: Frac } {
  const { W } = P;
  // (y − v)² = 4p(x − u)
  const [A, C, D] = kind === "upright" ? [q[0], q[3], q[2]] : [q[1], q[2], q[3]];
  if (W.isZero(C)) throw new NoWay("המשוואה הזאת מתארת שני ישרים מקבילים ולא פרבולה");
  const v = W.div(P.neg(D), W.times(A, 2));
  const p4 = W.div(P.neg(C), A);
  const u = W.div(W.sub(W.mul(A, P.sq(v)), q[4]), C);
  const f = W.add(u, W.div(p4, P.num(4)));
  return kind === "upright" ? { vertex: { x: v, y: u }, focus: { x: v, y: f }, p4 } : { vertex: { x: u, y: v }, focus: { x: f, y: v }, p4 };
}
function parabolaTex(P: Plane, q: Five, kind: "upright" | "sideways"): string {
  const { W } = P;
  if (kind === "upright") { const k = P.neg(q[3]); return `y=${tex(P.sumOf([[W.div(q[0], k), bin("^", X, num(2))], [W.div(q[2], k), X], [W.div(q[4], k), null]]))}`; }
  const { vertex, p4 } = parabola(P, q, kind);
  const right = W.isZero(vertex.x) ? tex(P.sumOf([[p4, X]])) : W.numberOf(p4) === 1 ? tex(P.shift(X, vertex.x)) : `${P.paren(p4)}${r`\left(${tex(P.shift(X, vertex.x))}\right)`}`;
  return `${tex(bin("^", P.shift(Y, vertex.y), num(2)))}=${right}`;
}
function ellipseLatex(P: Plane, q: Five): string {
  const c = P.centre(q);
  const [a2, b2] = [P.W.div(P.right(q), q[0]), P.W.div(P.right(q), q[1])];
  return r`\frac{${tex(bin("^", P.shift(X, c.x), num(2)))}}{${P.tex(a2)}}+\frac{${tex(bin("^", P.shift(Y, c.y), num(2)))}}{${P.tex(b2)}}=1`;
}

// ---------- 2. everything stays in letters ----------

export type GeneralKind = "curve" | "segment" | "pointLine" | "cross" | "touchAt" | "triangle" | "diameter";
export function inLetters(kind: GeneralKind, points: readonly string[], curves: readonly string[], assumptions: string): LetterAnswer {
  const exprs = [...points.flatMap((p, i) => inner(p, "ABC"[i])), ...curves.flatMap(sidesOf)];
  const P = new Plane(lettersOf(exprs), assumptions);
  const { W, notes } = P;
  const ps = points.map((p, i) => P.readPoint(p, "ABC"[i]));
  const cs = curves.map((c) => P.shape(c));
  const zero = (f: Frac) => W.isZero(f);
  const names = P.letters.length ? `. הבע באמצעות $${P.letters.join(", ")}$` : "";
  const root = (f: Frac) => W.sqrt(f);
  const lineThrough = (a: Point, b: Point): Five => [W.zero, W.zero, W.sub(a.y, b.y), W.sub(b.x, a.x), W.sub(W.mul(a.x, b.y), W.mul(b.x, a.y))];
  const slope = (a: Point, b: Point, label: string) => {
    if (zero(W.sub(a.x, b.x))) { notes.aside(`לנקודות אותו שיעור $x$, ולכן $${label}$ מאונך לציר $x$`, `x=${P.tex(a.x)}`); return null; }
    const m = W.div(W.sub(b.y, a.y), W.sub(b.x, a.x));
    notes.aside(`השיפוע של $${label}$`, r`m_{${label}}=\frac{${P.tex(b.y)}-${P.paren(a.y)}}{${P.tex(b.x)}-${P.paren(a.x)}}=${P.tex(m)}`);
    return m;
  };
  const length = (a: Point, b: Point, label: string) => {
    const d2 = P.between2(a, b);
    const d = root(d2);
    notes.aside(`האורך של $${label}$`, r`${label}=\sqrt{\left(${P.tex(b.x)}-${P.paren(a.x)}\right)^2+\left(${P.tex(b.y)}-${P.paren(a.y)}\right)^2}=${P.tex(d)}`);
    return d;
  };
  const distinct = (a: Point, b: Point) => { if (zero(W.sub(a.x, b.x)) && zero(W.sub(a.y, b.y))) throw new NoWay("שתי הנקודות הן אותה נקודה"); };
  const done = (question: string, figure: (env: Env) => Figure, check: (env: Env) => boolean, fits: (env: Env) => boolean = () => true): LetterAnswer => {
    const env = P.example((e) => { if (!fits(e)) return false; const f = figure(e); return f.points.every((p) => Number.isFinite(p.p.x + p.p.y)); });
    const more = W.samples.filter((e) => { try { figure(e); return fits(e); } catch { return false; } });
    const verified = [env, ...more.slice(0, 1), ...more.slice(-2)].every((e) => { try { return check(e); } catch { return false; } });
    return { question: `${P.given(question)}${names}.`, steps: notes.steps, figure: figure(env), verified, example: P.letters.length ? writeEnv(env) : "" };
  };
  const spot = (p: Point, e: Env) => P.at(p, e);
  const curve = (q: Five, e: Env): Curve => curveOf(P.numbers(q, e));

  if (kind === "segment") {
    const [a, b] = ps;
    distinct(a, b);
    const d = length(a, b, "AB");
    const m = { x: W.div(W.add(a.x, b.x), P.num(2)), y: W.div(W.add(a.y, b.y), P.num(2)) };
    notes.aside("אמצע הקטע: ממוצע של השיעורים", `M${P.point(m)}`);
    slope(a, b, "AB");
    const l = lineThrough(a, b);
    notes.aside("משוואת הישר לפי שיפוע ונקודה", P.line(l));
    return done(`נתונות הנקודות ${name(a, "A", P)} ו-${name(b, "B", P)}. מצא את אורך הקטע $AB$, את אמצע הקטע ואת משוואת הישר $AB$`,
      (e) => ({ curves: [{ curve: curve(l, e) }], points: [{ p: spot(a, e), name: "A" }, { p: spot(b, e), name: "B" }, { p: spot(m, e), name: "M" }] }),
      (e) => { const [p, q, w] = [a, b, m].map((x) => spot(x, e)); return same(Math.hypot(p.x - q.x, p.y - q.y), W.at(d, e)) && [p, q, w].every((x) => on(curve(l, e), x)); });
  }
  if (kind === "diameter") {
    const [a, b] = ps;
    distinct(a, b);
    const m = { x: W.div(W.add(a.x, b.x), P.num(2)), y: W.div(W.add(a.y, b.y), P.num(2)) };
    notes.aside("מרכז המעגל הוא אמצע הקוטר", `M${P.point(m)}`);
    const r2 = P.between2(m, a);
    notes.aside("ריבוע הרדיוס: ריבוע המרחק מהמרכז לנקודה", `R^2=AM^2=${P.tex(r2)}`);
    notes.aside("משוואת המעגל", P.circle(m, r2));
    const q: Five = [W.one, W.one, W.times(m.x, -2), W.times(m.y, -2), W.sub(W.add(P.sq(m.x), P.sq(m.y)), r2)];
    return done(`הנקודות ${name(a, "A", P)} ו-${name(b, "B", P)} הן קצות קוטר של מעגל. מצא את משוואת המעגל`,
      (e) => ({ curves: [{ curve: curve(q, e) }], points: [{ p: spot(a, e), name: "A" }, { p: spot(b, e), name: "B" }, { p: spot(m, e), name: "M" }], segments: [{ a: spot(a, e), b: spot(b, e) }] }),
      (e) => on(curve(q, e), spot(a, e)) && on(curve(q, e), spot(b, e)));
  }
  if (kind === "triangle") {
    const [a, b, c] = ps;
    const twice = P.sum(W.mul(a.x, W.sub(b.y, c.y)), W.mul(b.x, W.sub(c.y, a.y)), W.mul(c.x, W.sub(a.y, b.y)));
    if (zero(twice)) throw new NoWay("שלוש הנקודות על ישר אחד, ואין משולש");
    length(a, b, "AB");
    length(b, c, "BC");
    length(c, a, "CA");
    const l = lineThrough(a, b);
    notes.aside("משוואת הישר $AB$", P.line(l));
    const s = W.sign(twice.n) && W.sign(twice.d) ? W.times(twice, W.sign(twice.n)! * W.sign(twice.d)! / 2) : null;
    notes.aside("השטח לפי הקדקודים", r`S=\frac{1}{2}\left|x_A\left(y_B-y_C\right)+x_B\left(y_C-y_A\right)+x_C\left(y_A-y_B\right)\right|=${s ? P.tex(s) : r`\frac{1}{2}\left|${P.tex(twice)}\right|`}`);
    const g = { x: W.div(P.sum(a.x, b.x, c.x), P.num(3)), y: W.div(P.sum(a.y, b.y, c.y), P.num(3)) };
    notes.aside("מפגש התיכונים: ממוצע של הקדקודים", `G${P.point(g)}`);
    const angle = ([["A", a, b, c], ["B", b, a, c], ["C", c, a, b]] as const).find(([, p, q, w]) => zero(W.add(W.mul(W.sub(q.x, p.x), W.sub(w.x, p.x)), W.mul(W.sub(q.y, p.y), W.sub(w.y, p.y)))));
    if (angle) notes.tell(`הצלעות שיוצאות מ-$${angle[0]}$ מאונכות זו לזו, ולכן **המשולש ישר זווית** לכל ערך של הפרמטרים.`);
    return done(`נתון משולש שקדקודיו ${name(a, "A", P)}, ${name(b, "B", P)}, ${name(c, "C", P)}. מצא את אורכי הצלעות, את השטח ואת מפגש התיכונים`,
      (e) => { const [p, q, w] = [a, b, c].map((x) => spot(x, e)); return { curves: [], points: [{ p, name: "A" }, { p: q, name: "B" }, { p: w, name: "C" }], segments: [{ a: p, b: q }, { a: q, b: w }, { a: w, b: p }] }; },
      (e) => { const [p, q, w] = [a, b, c].map((x) => spot(x, e)); return same(Math.abs((q.x - p.x) * (w.y - p.y) - (w.x - p.x) * (q.y - p.y)), Math.abs(W.at(twice, e))); },
      (e) => Math.abs(W.at(twice, e)) > 1e-6);
  }
  if (kind === "pointLine") {
    const [p] = ps;
    const l = cs[0];
    if (P.kind(l.q) !== "line") throw new NoWay("צריך משוואה של ישר, למשל y=ax+b");
    notes.aside("הישר בצורה כללית", P.general(l.q));
    const top = P.sum(W.mul(l.q[2], p.x), W.mul(l.q[3], p.y), l.q[4]);
    const low = W.add(P.sq(l.q[2]), P.sq(l.q[3]));
    const d2 = P.far2(p, l.q);
    notes.aside("המרחק מנקודה לישר", r`d=\frac{\left|${P.tex(top)}\right|}{\sqrt{${P.tex(low)}}}${zero(top) ? "=0" : `=${P.tex(W.clean(root(d2)))}`}`);
    // the perpendicular through P
    const n: Five = [W.zero, W.zero, l.q[3], P.neg(l.q[2]), W.sub(W.mul(l.q[2], p.y), W.mul(l.q[3], p.x))];
    notes.aside("האנך מהנקודה לישר: השיפועים הופכיים ונגדיים", P.line(n));
    const t = W.div(top, low);
    const h = { x: W.sub(p.x, W.mul(l.q[2], t)), y: W.sub(p.y, W.mul(l.q[3], t)) };
    notes.aside("עקב האנך: החיתוך של האנך והישר", `H${P.point(h)}`);
    return done(`נתונים הנקודה ${name(p, "P", P)} והישר $${l.latex}$. מצא את המרחק מהנקודה לישר ואת עקב האנך`,
      (e) => ({ curves: [{ curve: curve(l.q, e) }], points: [{ p: spot(p, e), name: "P" }, { p: spot(h, e), name: "H" }], segments: [{ a: spot(p, e), b: spot(h, e), dashed: true }] }),
      (e) => { const [u, w] = [spot(p, e), spot(h, e)]; return on(curve(l.q, e), w) && same((u.x - w.x) ** 2 + (u.y - w.y) ** 2, W.at(d2, e)); });
  }
  if (kind === "curve") {
    const { q, latex } = cs[0];
    const k = P.kind(q);
    const question = `נתונה המשוואה $${latex}$. מה היא מתארת? מצא את ${k === "circle" ? "המרכז ואת הרדיוס" : k === "line" ? "השיפוע ואת החיתוך עם הצירים" : k === "ellipse" ? "המרכז, את הצירים ואת המוקדים" : "הקדקוד, את המוקד ואת המדריך"}`;
    const draw = (extra: { p: Point; name: string }[]) => (e: Env): Figure => ({ curves: [{ curve: curve(q, e) }], points: extra.map((x) => ({ p: spot(x.p, e), name: x.name })) });
    const label = (p: Point, letter: string) => ({ p, name: letter || `(${plainText(W.write(p.x))}, ${plainText(W.write(p.y))})` });
    if (k === "line") {
      if (zero(q[3])) { notes.aside("אין $y$ במשוואה, ולכן הישר מאונך לציר $x$", P.line(q)); return done(question, draw([]), () => true); }
      notes.aside("מבודדים את $y$", P.line(q));
      notes.aside("השיפוע", `m=${P.tex(W.div(P.neg(q[2]), q[3]))}`);
      const pts: Point[] = [{ x: W.zero, y: W.div(P.neg(q[4]), q[3]) }];
      if (!zero(q[2])) pts.push({ x: W.div(P.neg(q[4]), q[2]), y: W.zero });
      notes.aside("נקודות החיתוך עם הצירים", pts.map((p) => P.point(p)).join(",\\qquad "));
      if (pts.length > 1) { const s = W.times(W.mul(pts[0].y, pts[1].x), 0.5); if (!zero(s)) notes.aside("שטח המשולש שהישר יוצר עם הצירים", r`S=\left|${P.tex(s)}\right|`); }
      return done(question, draw(pts.map((p) => label(p, ""))), (e) => pts.every((p) => on(curve(q, e), spot(p, e))));
    }
    if (k === "circle") {
      const [m, r2] = [P.centre(q), P.radius2(q)];
      notes.aside("משלימים לריבוע", P.circle(m, r2));
      const sign = W.sign(r2.n) && W.sign(r2.d) ? W.sign(r2.n)! * W.sign(r2.d)! : 0;
      if (sign < 0) throw new NoWay("אגף ימין שלילי לכל ערך של הפרמטרים, ולכן אין נקודות שמקיימות את המשוואה");
      if (!sign && W.numberOf(r2) === null) notes.aside("זה מעגל רק כאשר אגף ימין חיובי", `${P.tex(r2)}>0`);
      notes.aside("המרכז והרדיוס", r`M${P.point(m)},\qquad R=${P.tex(root(r2))}`);
      return done(question, draw([label(m, "M")]), (e) => { const c = curve(q, e); return c.kind === "circle" && same(c.c.x, W.at(m.x, e)) && same(c.c.y, W.at(m.y, e)) && same(c.r ** 2, W.at(r2, e)); });
    }
    if (k === "ellipse") {
      const [m, a2, b2] = [P.centre(q), W.div(P.right(q), q[0]), W.div(P.right(q), q[1])];
      notes.aside("מחלקים כדי שבאגף ימין יהיה $1$", ellipseLatex(P, q));
      notes.aside("המרכז וחצאי הצירים", r`M${P.point(m)},\qquad a=${P.tex(root(a2))},\qquad b=${P.tex(root(b2))}`);
      const diff = W.sub(a2, b2);
      const s = W.sign(diff.n) && W.sign(diff.d) ? W.sign(diff.n)! * W.sign(diff.d)! : 0;
      const foci = (flat: boolean) => { const c = root(flat ? diff : P.neg(diff)); return ([1, -1] as const).map((d): Point => (flat ? { x: W.add(m.x, c, d), y: m.y } : { x: m.x, y: W.add(m.y, c, d) })); };
      const show = (flat: boolean) => { notes.aside(flat ? "הציר הארוך מקביל לציר $x$, ו-$c^2=a^2-b^2$" : "הציר הארוך מקביל לציר $y$, ו-$c^2=b^2-a^2$", foci(flat).map((p, i) => `F_{${i + 1}}${P.point(p)}`).join(",\\qquad ")); return foci(flat); };
      let shown: { p: Point; name: string }[] = [];
      if (s) shown = show(s > 0).map((p, i) => label(p, `F${i + 1}`));
      else { notes.tell(`המוקדים תלויים במקרה: כאשר $${P.tex(a2)}>${P.tex(b2)}$ הם על הציר המקביל לציר $x$, וכאשר $${P.tex(a2)}<${P.tex(b2)}$ על הציר המקביל לציר $y$.`); show(true); show(false); }
      return done(question, draw([label(m, "M"), ...shown]), (e) => { const c = curve(q, e); return c.kind === "ellipse" && same(c.a ** 2, W.at(a2, e)) && same(c.b ** 2, W.at(b2, e)); }, (e) => W.at(a2, e) > 0 && W.at(b2, e) > 0 && !same(W.at(a2, e), W.at(b2, e)));
    }
    const { vertex, focus, p4 } = parabola(P, q, k);
    notes.aside("משלימים לריבוע", k === "sideways" ? parabolaTex(P, q, k) : r`${tex(bin("^", P.shift(X, vertex.x), num(2)))}=${W.isZero(vertex.y) ? tex(P.sumOf([[p4, Y]])) : W.numberOf(p4) === 1 ? tex(P.shift(Y, vertex.y)) : r`${P.paren(p4)}\left(${tex(P.shift(Y, vertex.y))}\right)`}`);
    const p = W.div(p4, P.num(4));
    notes.aside("הקדקוד", `V${P.point(vertex)}`);
    notes.aside("המקדם הוא $4\\cdot$ המרחק (עם סימן) מהקדקוד למוקד", r`${P.tex(p4)}\,:\,4=${P.tex(p)}\ \Rightarrow\ F${P.point(focus)}`);
    notes.aside("המדריך נמצא באותו מרחק בצד השני", k === "sideways" ? `x=${P.tex(W.sub(vertex.x, p))}` : `y=${P.tex(W.sub(vertex.y, p))}`);
    return done(question, draw([label(vertex, "V"), label(focus, "F")]), (e) => on(curve(q, e), spot(vertex, e)) && measure(P, q, { kind: "focus", text: `(${W.at(focus.x, e)}, ${W.at(focus.y, e)})`, value: "" }, e));
  }
  if (kind === "touchAt") {
    const { q, latex } = cs[0];
    const [p] = ps;
    if (P.kind(q) === "line") throw new NoWay("צריך מעגל, פרבולה או אליפסה");
    const value = P.put(q, p);
    if (!zero(value)) throw new NoWay(`הנקודה לא על העקום: אחרי ההצבה נשאר $${P.tex(value)}=0$. צריך נקודה שמקיימת את המשוואה לכל ערך של הפרמטרים`);
    notes.aside("בודקים שהנקודה על העקום", "0=0\\ \\checkmark");
    // the gradient (2Ax + C, 2By + D) is perpendicular to the tangent
    const [u, w] = [W.add(W.times(W.mul(q[0], p.x), 2), q[2]), W.add(W.times(W.mul(q[1], p.y), 2), q[3])];
    const l: Five = [W.zero, W.zero, u, w, P.neg(W.add(W.mul(u, p.x), W.mul(w, p.y)))];
    if (zero(u) && zero(w)) throw new NoWay("בנקודה הזאת אין משיק");
    if (P.kind(q) === "circle") {
      const m = P.centre(q);
      notes.aside("מרכז המעגל", `M${P.point(m)}`);
      const k = slope(m, p, "MT");
      if (k && !zero(k)) notes.aside("המשיק מאונך לרדיוס, ולכן השיפוע שלו הופכי ונגדי", `m=${P.tex(W.div(P.num(-1), k))}`);
      else notes.tell("המשיק מאונך לרדיוס, ולכן הוא מקביל לאחד הצירים.");
    } else if (!zero(w)) notes.aside("גוזרים את המשוואה (נגזרת סתומה) ומציבים את הנקודה", r`y'=-\frac{${tex(P.sumOf([[W.times(q[0], 2), X], [q[2], null]]))}}{${tex(P.sumOf([[W.times(q[1], 2), Y], [q[3], null]]))}}=${P.tex(W.div(P.neg(u), w))}`);
    notes.aside("משוואת המשיק", P.line(l));
    return done(`מצא את משוואת המשיק ל${HEB[P.kind(q)]} $${latex}$ בנקודה ${name(p, "T", P)}`,
      (e) => ({ curves: [{ curve: curve(q, e) }, { curve: curve(l, e) }], points: [{ p: spot(p, e), name: "T" }] }),
      (e) => { const c = P.meet(q, l).coefficients.map((x) => W.at(x, e)); return Math.abs(c[1] ** 2 - 4 * c[0] * c[2]) < 1e-6 * (1 + c[1] ** 2); });
  }
  // a line and a curve
  const [first, other] = P.kind(cs[1].q) === "line" ? cs : [cs[1], cs[0]];
  if (P.kind(other.q) !== "line") throw new NoWay("אחת משתי המשוואות צריכה להיות של ישר");
  const both = P.kind(first.q) === "line";
  const { coefficients, by, m, n } = P.meet(first.q, other.q);
  notes.aside("מתוך משוואת הישר", P.line(other.q));
  notes.aside("מציבים במשוואה השנייה", P.oneUnknown(coefficients, by));
  const eqn = P.sumOf([[coefficients[0], bin("^", X, num(2))], [coefficients[1], X], [coefficients[2], null]]);
  const f = W.read(eqn);
  if (!W.uses(f.n, 0)) throw new NoWay(both ? "הישרים מקבילים או מתלכדים, ואין נקודת חיתוך אחת" : "אין נקודות חיתוך");
  const way = new Notes();
  const roots = solveFor(W, f.n, 0, way);
  notes.steps.push(...way.steps.map((s) => (by === "y" && s.latex ? { ...s, latex: s.latex.replace(/(?<![\\a-z])x(?![a-z])/g, "y") } : s)));
  const found = roots.map((z) => { const t = z.value; const s = W.clean(W.add(W.mul(m, t), n)); return { z, p: by === "x" ? { x: t, y: s } : { x: s, y: t } }; });
  if (!found.length) throw new NoWay("אין נקודות חיתוך לאף ערך של הפרמטרים");
  const named = (i: number) => "AB"[i] ?? "";
  notes.aside("מציבים בישר ומקבלים את הנקודות", found.map((x, i) => `${named(i)}${P.point(x.p)}`).join(",\\qquad "));
  if (found.length === 2) length(found[0].p, found[1].p, "AB");
  const there = (e: Env) => found.filter((x) => exists(W, x.z, e));
  return done(`מצא את נקודות החיתוך של $${first.latex}$ ושל הישר $${other.latex}$${found.length === 2 ? ", ואת אורך המיתר" : ""}`,
    (e) => ({ curves: [{ curve: curve(first.q, e) }, { curve: curve(other.q, e) }], points: there(e).map((x, i) => ({ p: spot(x.p, e), name: named(i) })) }),
    (e) => there(e).every((x) => on(curve(first.q, e), spot(x.p, e)) && on(curve(other.q, e), spot(x.p, e))), (e) => there(e).length === found.length);
}

// ---------- 3. the relative position by a letter ----------

export function position(one: string, two: string, assumptions: string): LetterAnswer {
  const P = new Plane(lettersOf([...sidesOf(one), ...sidesOf(two)]), assumptions);
  if (!P.letters.length) throw new NoWay("צריך פרמטר באחת המשוואות, למשל y=x+k");
  const { W, notes } = P;
  const [a, b] = [P.shape(one), P.shape(two)];
  const [ka, kb] = [P.kind(a.q), P.kind(b.q)];
  /** The three cases by the sign of a value: a set when there is one letter, and a condition when there are more. */
  const split = (tests: readonly Frac[], labels: (signs: number[], env: Env) => string) => {
    if (P.letters.length === 1) {
      const letter = P.letters[0];
      const slot = W.slot(letter);
      const roots: Zero[] = [];
      for (const t of tests) for (const r_ of [t.n, t.d]) if (W.uses(r_, slot)) {
        if (r_ === t.n) notes.aside("מוצאים מתי הביטוי מתאפס", `${P.tex({ n: r_, d: ONE })}=0`);
        for (const z of solveFor(W, r_, slot, r_ === t.n ? notes : new Notes())) if (exists(W, z, {})) roots.push(z);
      }
      const points = sortRoots(roots.map((z) => ({ expr: W.write(z.value), value: W.at(z.value, {}) })));
      const label = (k: number) => {
        const env = { [letter]: k };
        if (!P.allowed(env)) return "";
        try { curveOf(P.numbers(a.q, env)); curveOf(P.numbers(b.q, env)); } catch { return ""; }
        return labels(tests.map((t) => { const v = W.at(t, env); return Math.abs(v) < 1e-7 ? 0 : Math.sign(v); }), env);
      };
      const limits = P.known ? sortRoots([...points, ...edgesOf(P, letter)]) : points;
      const all = [...new Set([...limits.map((p) => label(p.value)), ...limits.flatMap((p) => [label(p.value - 1e-4), label(p.value + 1e-4)]), label(0.137), label(77), label(-77)])].filter(Boolean);
      for (const l of all) notes.aside(`**${l}**`, writeSet(limits, (k) => label(k) === l, letter));
      return;
    }
    const forms = tests.map((t) => { const n = W.sign(t.d); return n ? (n > 0 ? t.n : W.times({ n: t.n, d: ONE }, -1).n) : timesRing(W, t); });
    const groups = new Map<string, number[][]>();
    for (const signs of combos(tests.length)) {
      if (forms.some((f, i) => { const known = W.sign(f); return known !== null && known !== signs[i]; })) continue;
      const l = labels(signs, {});
      if (l) groups.set(l, [...(groups.get(l) ?? []), signs]);
    }
    for (const [l, list] of groups) {
      const conds = forms.map((f, i) => {
        const seen = [1, 0, -1].filter((v) => list.some((x) => x[i] === v));
        if (seen.length === 3 || W.sign(f) !== null) return "";
        const one = writeSign(W, f, seen[0] as 1 | 0 | -1);
        return seen.length === 1 ? one : seen.includes(0) ? one.replace(/([<>])/, (_, c: string) => (c === "<" ? "\\le " : "\\ge ")) : writeSign(W, f, 0).replace("=", "\\ne ");
      }).filter(Boolean);
      notes.aside(`**${l}**`, conds.join(",\\ ") || "\\text{תמיד}");
    }
  };

  if (ka === "circle" && kb === "circle") {
    const [m, n] = [P.centre(a.q), P.centre(b.q)];
    const [r1, r2] = [P.radius2(a.q), P.radius2(b.q)];
    const [R1, R2] = [W.sqrt(r1), W.sqrt(r2)];
    notes.aside("המרכזים והרדיוסים", r`M_1${P.point(m)},\ R_1=${P.tex(R1)},\qquad M_2${P.point(n)},\ R_2=${P.tex(R2)}`);
    const d2 = P.between2(m, n);
    notes.aside("ריבוע המרחק בין המרכזים", `d^2=${P.tex(d2)}`);
    const [s, t] = [P.sq(W.add(R1, R2)), P.sq(W.sub(R1, R2))];
    notes.aside("משווים את המרחק לסכום ולהפרש של הרדיוסים, בריבוע", r`\left(R_1+R_2\right)^2=${P.tex(s)},\qquad \left(R_1-R_2\right)^2=${P.tex(t)}`);
    split([W.sub(d2, s), W.sub(d2, t)], ([x, y]) => (x > 0 ? "זרים, אחד מחוץ לשני" : x === 0 ? "משיקים מבחוץ" : y > 0 ? "נחתכים בשתי נקודות" : y === 0 ? "משיקים מבפנים (או מתלכדים, אם המרכז משותף)" : "אחד בתוך השני, בלי נקודה משותפת"));
    return finish(`לפי ערכי $${P.letters.join(", ")}$, מה המצב ההדדי של המעגלים $${a.latex}$ ו-$${b.latex}$`);
  }
  const [c, l] = kb === "line" ? [a, b] : [b, a];
  if (P.kind(l.q) !== "line") throw new NoWay("המצב ההדדי נבדק בין ישר לעקום, או בין שני מעגלים");
  if (P.kind(c.q) === "line") {
    const det = W.sub(W.mul(a.q[2], b.q[3]), W.mul(b.q[2], a.q[3]));
    notes.aside("הישרים בצורה כללית", `${P.general(a.q)},\\qquad ${P.general(b.q)}`);
    notes.aside("הישרים מקבילים או מתלכדים כאשר היחס בין המקדמים של $x$ ושל $y$ זהה", r`A_1B_2-A_2B_1=${P.tex(det)}`);
    const rest = W.sub(W.mul(a.q[2], b.q[4]), W.mul(b.q[2], a.q[4]));
    const rest2 = W.sub(W.mul(a.q[3], b.q[4]), W.mul(b.q[3], a.q[4]));
    if (P.letters.length > 1) {
      notes.aside("**נחתכים בנקודה אחת**", `${P.tex(det)}\\ne 0`);
      notes.aside("**מקבילים (או מתלכדים, אם כל המקדמים באותו יחס)**", `${P.tex(det)}=0`);
    } else split([det], ([x], env) => (x ? "נחתכים בנקודה אחת" : [rest, rest2].some((f) => Math.abs(W.at(f, env)) > 1e-7) ? "מקבילים, בלי נקודה משותפת" : "מתלכדים"));
    return finish(`לפי ערכי $${P.letters.join(", ")}$, מה המצב ההדדי של הישרים $${a.latex}$ ו-$${b.latex}$`);
  }
  const { coefficients, by } = P.meet(c.q, l.q);
  notes.aside("מציבים את הישר בעקום", P.oneUnknown(coefficients, by));
  const D = P.delta(coefficients);
  notes.aside("מספר נקודות החיתוך נקבע לפי הדיסקרימיננטה", r`\Delta=${P.tex(D)}`);
  const lead = coefficients[0];
  if (W.numberOf(lead) === null) split([D, lead], ([x, y]) => (!y ? "המקדם של הריבוע מתאפס: משוואה ממעלה ראשונה, נקודה אחת לכל היותר" : x > 0 ? "הישר חותך בשתי נקודות" : x < 0 ? "אין נקודות משותפות" : "הישר משיק"));
  else split([D], ([x]) => (x > 0 ? "הישר חותך בשתי נקודות" : x < 0 ? "אין נקודות משותפות" : "הישר משיק"));
  return finish(`לפי ערכי $${P.letters.join(", ")}$, מה המצב ההדדי של ה${HEB[P.kind(c.q)]} $${c.latex}$ ושל הישר $${l.latex}$`);

  function finish(question: string): LetterAnswer {
    const fits = (e: Env) => { curveOf(P.numbers(a.q, e)); curveOf(P.numbers(b.q, e)); return true; };
    const env = P.example(fits);
    const [u, v] = [a, b].map((x) => curveOf(P.numbers(x.q, env)));
    // the letters are given values, and the expressions are measured on the curves themselves
    const checks = [env, ...W.samples.slice(0, 12)].map((e) => {
      let p: Curve, q: Curve;
      try { [p, q] = [a, b].map((x) => curveOf(P.numbers(x.q, e))); } catch { return true; }
      if (p.kind === "circle" && q.kind === "circle") {
        const d2 = (p.c.x - q.c.x) ** 2 + (p.c.y - q.c.y) ** 2;
        return same(W.at(P.between2(P.centre(a.q), P.centre(b.q)), e), d2) && same(W.at(P.radius2(a.q), e), p.r ** 2) && same(W.at(P.radius2(b.q), e), q.r ** 2);
      }
      const [c, l] = q.kind === "line" ? [p, q] : [q, p];
      if (c.kind === "line" || c.kind === "graph" || l.kind !== "line") return true;
      const n = l.q[2] ** 2 + l.q[3] ** 2;
      const g = (t: number) => at(c.q, { x: (-l.q[4] * l.q[2]) / n - t * l.q[3], y: (-l.q[4] * l.q[3]) / n + t * l.q[2] });
      const [A, B, C] = [(g(1) + g(-1)) / 2 - g(0), (g(1) - g(-1)) / 2, g(0)];
      const D = W.at(P.delta(P.meet(c === p ? a.q : b.q, c === p ? b.q : a.q).coefficients), e);
      const other = B * B - 4 * A * C;
      return (Math.abs(D) < 1e-6 && Math.abs(other) < 1e-6) || Math.sign(D) === Math.sign(other);
    });
    return { question: `${P.given(question)}?`, steps: notes.steps, figure: { curves: [{ curve: u }, { curve: v }], points: [] }, verified: checks.every(Boolean), example: writeEnv(env) };
  }
}
/** The ends of a condition such as 0 < k < 3, found by looking at where it changes. */
function edgesOf(P: Plane, letter: string) {
  const out: { expr: Expr; value: number }[] = [];
  for (let k = -40; k <= 40; k++) if (P.allowed({ [letter]: k - 1e-3 }) !== P.allowed({ [letter]: k + 1e-3 })) out.push({ expr: constant(k), value: k });
  return out;
}
function* combos(n: number): Generator<number[]> {
  if (!n) { yield []; return; }
  for (const s of [1, 0, -1]) for (const rest of combos(n - 1)) yield [s, ...rest];
}
const timesRing = (W: World, t: Frac) => W.mul({ n: t.n, d: ONE }, { n: t.d, d: ONE }).n;
