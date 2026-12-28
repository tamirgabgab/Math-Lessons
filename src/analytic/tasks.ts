import { polyMul } from "../analysis/poly";
import { bin, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { fraction, Notes, NoWay, polySum, ratio, tex } from "../steps/common";
import { derivativeOf, tidyDerivative } from "../steps/derivative";
import { ALL, solveIt, solvePoly } from "../steps/equation";
import { written } from "../steps/radical";
import { solveSystem } from "../steps/system";
import {
  asymptotes, at, circleQuad, circleTex, curveOf, curveTex, distance, ellipseTex, eq, general, hyperbolaTex, lineOf, lineTex, on, paren, point, same, samePoint, shift, sum, W, whole, X, Y,
  type Curve, type Pt, type Quad, type Read,
} from "./curve";
import type { Figure } from "./figure";

/** A question, the way it is solved in class, and the drawing beside it. */
export interface Answer {
  question: string;
  steps: Step[];
  figure: Figure;
  verified: boolean;
}
const r = String.raw;
const M_ = variable("m");
const zero = (v: number) => Math.abs(v) < 1e-9;
const isExact = (p: Pt) => written(p.x).exact && written(p.y).exact;
/** M = (2, −3), or M ≈ (1.27, 0.4) */
const named = (name: string, p: Pt) => `${name}${isExact(p) ? "=" : r`\approx `}${point(p)}`;
const pt = (x: number, y: number): Pt => ({ x, y });
const mid = (a: Pt, b: Pt) => pt((a.x + b.x) / 2, (a.y + b.y) / 2);
const line = (q: Quad): Curve => curveOf(whole(q));
const through = (p: Pt, m: number) => lineOf(m, p.y - m * p.x);
const upright = (x: number): Quad => [0, 0, 1, 0, -x];
const vertical = (q: Quad) => zero(q[3]);
/** What stands under a root, or a value whose square is nice. */
const root = (square: number) => { const [s, v] = [r`\sqrt{${W(square)}}`, eq(Math.sqrt(square))]; return v === `=${s}` ? s : s + v; };
const KIND: Record<Curve["kind"], string> = { line: "ישר", circle: "מעגל", ellipse: "אליפסה", hyperbola: "היפרבולה", parabola: "פרבולה", graph: "גרף" };
const slopeOf = (a: Pt, b: Pt) => (b.y - a.y) / (b.x - a.x);

function distinct(a: Pt, b: Pt, names: string) {
  if (samePoint(a, b)) throw new NoWay(`הנקודות ${names} הן אותה נקודה`);
}

// ---------- the steps that every solution uses ----------

function slope(a: Pt, b: Pt, A: string, B: string, notes: Notes): number | null {
  if (same(a.x, b.x)) {
    notes.aside(`לנקודות אותו שיעור x, ולכן הישר $${A}${B}$ מאונך לציר x ואין לו שיפוע`, `x=${W(a.x)}`);
    return null;
  }
  const m = slopeOf(a, b);
  notes.say("שיפוע לפי שתי נקודות", r`m_{${A}${B}}=\frac{y_{${B}}-y_{${A}}}{x_{${B}}-x_{${A}}}=\frac{${W(b.y)}-${paren(a.y)}}{${W(b.x)}-${paren(a.x)}}${eq(m)}`);
  return m;
}
/** y − y₀ = m(x − x₀), and then y = mx + n. */
function lineBy(p: Pt, m: number | null, notes: Notes, why = "משוואת ישר לפי נקודה ושיפוע"): Quad {
  if (m === null) {
    const q = upright(p.x);
    notes.say(why, lineTex(q));
    return q;
  }
  const q = through(p, m);
  const right = zero(m) ? "0" : same(m, 1) ? tex(shift(X, p.x)) : r`${same(m, -1) ? "-" : isShort(m) ? W(m) : paren(m)}\left(${tex(shift(X, p.x))}\right)`;
  notes.say(why, `${tex(shift(Y, p.y))}=${right}`);
  notes.say("מסדרים", lineTex(q));
  return q;
}
const isShort = (m: number) => written(m).expr.t !== "bin" || !!fraction(m);
function length(a: Pt, b: Pt, name: string, notes: Notes): number {
  const d = distance(a, b);
  notes.say(`המרחק בין הנקודות`, r`${name}=\sqrt{\left(${W(b.x)}-${paren(a.x)}\right)^2+\left(${W(b.y)}-${paren(a.y)}\right)^2}=${root(d * d)}`);
  return d;
}
function middle(a: Pt, b: Pt, name: string, notes: Notes, why: string): Pt {
  const m = mid(a, b);
  notes.say(why, r`${name}\left(\frac{${W(a.x)}+${paren(b.x)}}{2},\ \frac{${W(a.y)}+${paren(b.y)}}{2}\right)=${point(m)}`);
  return m;
}
function normal(m: number | null, notes: Notes): number | null {
  if (m === null) { notes.tell("הישר מאונך לציר x, ולכן האנך שלו מקביל לציר x, ושיפועו $0$."); return 0; }
  if (zero(m)) { notes.tell("הישר מקביל לציר x, ולכן האנך שלו מאונך לציר x."); return null; }
  notes.say("מכפלת השיפועים של ישרים מאונכים היא $-1$", r`m_{\perp}=-\frac{1}{m}${eq(-1 / m)}`);
  return -1 / m;
}
const meet = (p: Quad, q: Quad): Pt => {
  const d = p[2] * q[3] - q[2] * p[3];
  return pt((p[3] * q[4] - q[3] * p[4]) / d, (q[2] * p[4] - p[2] * q[4]) / d);
};
/** The crossing of two lines that are written as equations. */
function cross(p: Quad, q: Quad, name: string, notes: Notes, why: string): Pt {
  const c = meet(p, q);
  notes.say(why, r`\begin{cases} ${lineTex(p)} \\ ${lineTex(q)} \end{cases}\ \Rightarrow\ ${named(name, c)}`);
  return c;
}

/** x² + y² − 4x + 6y − 12 = 0 → the centre and the radius. */
function complete(q: Quad, notes: Notes, name = "M"): { c: Pt; r: number } {
  const [A, , C, D, E] = q;
  const u: Quad = [1, 1, C / A, D / A, E / A];
  if (!same(A, 1)) notes.say("מחלקים, כדי שהמקדם של הריבועים יהיה 1", general(u));
  const c = pt(-u[2] / 2, -u[3] / 2);
  const r2 = c.x ** 2 + c.y ** 2 - u[4];
  if (!zero(c.x) || !zero(c.y)) {
    const group = (v: Expr, k: number) => tex(sum([[1, bin("^", v, num(2))], [k, v]]));
    const left = [zero(c.x) ? "x^{2}" : r`\left(${group(X, u[2])}\right)`, zero(c.y) ? "y^{2}" : r`\left(${group(Y, u[3])}\right)`].join("+");
    notes.say("מקבצים את ה-x וה-y, ומעבירים את המספר", `${left}=${W(-u[4])}`);
    const done = (v: Expr, k: number) => (zero(k) ? tex(bin("^", v, num(2))) : r`\left(${tex(shift(v, k))}\right)^{2}-${W(k * k)}`);
    notes.say("משלימים לריבוע", `${done(X, c.x)}+${done(Y, c.y)}=${W(-u[4])}`);
  }
  notes.say("משוואת המעגל", circleTex(c, r2));
  notes.say("המרכז והרדיוס", r`${named(name, c)},\qquad R=${root(r2)}`);
  return { c, r: Math.sqrt(r2) };
}

// ---------- points and lines ----------

export function segment(a: Pt, b: Pt): Answer {
  distinct(a, b, "A ו-B");
  const notes = new Notes();
  const m = slope(a, b, "A", "B", notes);
  const q = lineBy(a, m, notes, m === null ? "משוואת הישר" : undefined);
  const d = length(a, b, "AB", notes);
  const c = middle(a, b, "M", notes, "אמצע הקטע");
  notes.tell("**האנך האמצעי** עובר ב-$M$ ומאונך ל-$AB$.");
  const n = lineBy(c, normal(m, notes), notes);
  return {
    question: `נתונות הנקודות $A${point(a)}$ ו-$B${point(b)}$. מצא את משוואת הישר $AB$, את אורך הקטע, את אמצע הקטע ואת משוואת האנך האמצעי.`,
    steps: notes.steps,
    figure: { curves: [{ curve: line(q) }, { curve: line(n), dashed: true }], points: [{ p: a, name: "A" }, { p: b, name: "B" }, { p: c, name: "M" }] },
    verified: on(line(q), a) && on(line(q), b) && [0, 3].every((t) => { const p = vertical(n) ? pt(c.x, c.y + t) : pt(c.x + t, (-n[4] - n[2] * (c.x + t)) / n[3]); return same(distance(p, a), distance(p, b)); }) && d > 0,
  };
}

export function pointLine(p: Pt, given: Read): Answer {
  if (given.curve.kind !== "line") throw new NoWay("כאן צריך משוואה של ישר, למשל 3x-4y+5=0");
  const q = whole(given.curve.q);
  if (on(given.curve, p)) throw new NoWay("הנקודה נמצאת על הישר, ולכן המרחק הוא 0");
  const [, , A, B, C] = q;
  const notes = new Notes();
  notes.say("משוואת הישר בצורה כללית", general(q));
  const top = A * p.x + B * p.y + C;
  const n2 = A * A + B * B;
  const d = Math.abs(top) / Math.sqrt(n2);
  notes.say("נוסחת המרחק של נקודה מישר", r`d=\frac{\left|Ax_0+By_0+C\right|}{\sqrt{A^2+B^2}}=\frac{\left|${W(A)}\cdot ${paren(p.x)}+${paren(B)}\cdot ${paren(p.y)}+${paren(C)}\right|}{\sqrt{${paren(A)}^2+${paren(B)}^2}}`);
  notes.say("מחשבים", r`d=\frac{${W(Math.abs(top))}}{${W(Math.sqrt(n2))}}${eq(d)}`);
  const m = vertical(q) ? null : -A / B;
  if (m !== null) notes.say("השיפוע של הישר", `${lineTex(q)}\\ \\Rightarrow\\ m=${W(m)}`);
  notes.tell("**הישר המקביל** דרך $P$: אותו שיפוע.");
  const parallel = lineBy(p, m, notes);
  notes.tell("**האנך** מ-$P$ לישר:");
  const n = lineBy(p, normal(m, notes), notes);
  const h = cross(q, n, "H", notes, "עקב האנך: החיתוך של האנך עם הישר");
  return {
    question: `נתון הישר $${given.latex}$ והנקודה $P${point(p)}$. מצא את המרחק של $P$ מהישר, את הישר המקביל לו דרך $P$ ואת עקב האנך מ-$P$.`,
    steps: notes.steps,
    figure: { curves: [{ curve: given.curve }, { curve: line(parallel), dashed: true }], points: [{ p, name: "P" }, { p: h, name: "H" }], segments: [{ a: p, b: h, dashed: true }] },
    verified: same(distance(p, h), d) && on(given.curve, h) && on(line(n), p),
  };
}

export function triangle(a: Pt, b: Pt, c: Pt): Answer {
  const cross2 = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
  if (zero(cross2)) throw new NoWay("שלוש הנקודות על ישר אחד, ולכן אין משולש");
  const notes = new Notes();
  notes.tell("**אורכי הצלעות**");
  const [ab, bc, ca] = [length(a, b, "AB", notes), length(b, c, "BC", notes), length(c, a, "AC", notes)];
  const sides = [["AB", ab], ["BC", bc], ["AC", ca]] as const;
  const equal = sides.flatMap(([n, v], i) => sides.slice(i + 1).filter((s) => same(s[1], v)).map((s) => [n, s[0]] as const));
  const long = sides.reduce((s, x) => (x[1] > s[1] ? x : s));
  const [p, q] = sides.filter((s) => s !== long);
  const right = same(p[1] ** 2 + q[1] ** 2, long[1] ** 2);
  if (!right && !equal.length) notes.tell("אין שתי צלעות שוות, ומשפט פיתגורס לא מתקיים. המשולש שונה צלעות ולא ישר זווית.");
  if (right) notes.say("מתקיים משפט פיתגורס, ולכן המשולש ישר זווית", `${W(p[1] ** 2)}+${W(q[1] ** 2)}=${W(long[1] ** 2)}`);
  if (equal.length === 3) notes.tell("שלוש הצלעות שוות, ולכן המשולש שווה צלעות.");
  else if (equal.length) notes.tell(`$${equal[0][0]}=${equal[0][1]}$, ולכן המשולש שווה שוקיים${right ? " וישר זווית" : ""}.`);
  notes.tell("**הגובה לצלע $BC$ והשטח**");
  const m = slope(b, c, "B", "C", notes);
  const base = lineBy(b, m, notes, m === null ? "משוואת הצלע $BC$" : "משוואת הצלע $BC$, לפי נקודה ושיפוע");
  const w = whole(base);
  const h = Math.abs(at(w, a)) / Math.hypot(w[2], w[3]);
  notes.say("הגובה הוא המרחק של $A$ מהישר $BC$", r`h=\frac{\left|${W(w[2])}\cdot ${paren(a.x)}+${paren(w[3])}\cdot ${paren(a.y)}+${paren(w[4])}\right|}{\sqrt{${paren(w[2])}^2+${paren(w[3])}^2}}${eq(h)}`);
  const s = Math.abs(cross2) / 2;
  notes.say("שטח המשולש", r`S=\frac{BC\cdot h}{2}${eq(s)}`);
  notes.tell("**הנקודות המיוחדות**");
  const g = pt((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
  notes.say("מפגש התיכונים", r`G\left(\frac{x_A+x_B+x_C}{3},\ \frac{y_A+y_B+y_C}{3}\right)=${point(g)}`);
  return {
    question: `נתון משולש שקדקודיו $A${point(a)}$, $B${point(b)}$, $C${point(c)}$. מצא את אורכי הצלעות, את סוג המשולש, את הגובה לצלע $BC$, את השטח ואת מפגש התיכונים.`,
    steps: notes.steps,
    figure: { curves: [], points: [{ p: a, name: "A" }, { p: b, name: "B" }, { p: c, name: "C" }, { p: g, name: "G" }], segments: [{ a, b }, { a: b, b: c }, { a: c, b: a }] },
    verified: same((bc * h) / 2, s),
  };
}

// ---------- circles ----------

const circleFigure = (c: Pt, radius: number, points: Figure["points"]): Figure => ({ curves: [{ curve: { kind: "circle", q: circleQuad(c, radius ** 2), c, r: radius } }], points: [{ p: c, name: "M" }, ...points] });

export function circleByCentre(c: Pt, p: Pt): Answer {
  distinct(c, p, "M ו-P");
  const notes = new Notes();
  const d = distance(c, p);
  notes.say("הרדיוס הוא המרחק מהמרכז לנקודה", r`R^2=\left(${W(p.x)}-${paren(c.x)}\right)^2+\left(${W(p.y)}-${paren(c.y)}\right)^2=${W(d * d)}`);
  notes.say("משוואת המעגל", circleTex(c, d * d));
  return { question: `מצא את משוואת המעגל שמרכזו $M${point(c)}$ ועובר דרך $P${point(p)}$.`, steps: notes.steps, figure: circleFigure(c, d, [{ p, name: "P" }]), verified: on(curveOf(circleQuad(c, d * d)), p) };
}

export function circleByDiameter(a: Pt, b: Pt): Answer {
  distinct(a, b, "A ו-B");
  const notes = new Notes();
  const c = middle(a, b, "M", notes, "המרכז הוא אמצע הקוטר");
  const r2 = distance(a, c) ** 2;
  notes.say("הרדיוס הוא המרחק מהמרכז לקצה הקוטר", r`R^2=\left(${W(a.x)}-${paren(c.x)}\right)^2+\left(${W(a.y)}-${paren(c.y)}\right)^2=${W(r2)}`);
  notes.say("משוואת המעגל", circleTex(c, r2));
  const q = curveOf(circleQuad(c, r2));
  return { question: `הקטע שקצותיו $A${point(a)}$ ו-$B${point(b)}$ הוא קוטר במעגל. מצא את משוואת המעגל.`, steps: notes.steps, figure: { ...circleFigure(c, Math.sqrt(r2), [{ p: a, name: "A" }, { p: b, name: "B" }]), segments: [{ a, b, dashed: true }] }, verified: on(q, a) && on(q, b) };
}

export function circleByThree(a: Pt, b: Pt, c: Pt): Answer {
  if (zero((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y))) throw new NoWay("שלוש הנקודות על ישר אחד, ולכן אין מעגל שעובר דרכן");
  const notes = new Notes();
  notes.tell("המרכז נמצא במרחק שווה משלוש הנקודות, ולכן הוא **חיתוך של שני אנכים אמצעיים**.");
  const bisector = (p: Pt, q: Pt, P: string, Q: string) => {
    notes.tell(`**האנך האמצעי ל-$${P}${Q}$**`);
    const m = middle(p, q, `M_{${P}${Q}}`, notes, "אמצע הקטע");
    return lineBy(m, normal(slope(p, q, P, Q, notes), notes), notes);
  };
  const l1 = bisector(a, b, "A", "B");
  const l2 = bisector(b, c, "B", "C");
  const m = cross(l1, l2, "M", notes, "המרכז: החיתוך של שני האנכים");
  const r2 = distance(a, m) ** 2;
  notes.say("הרדיוס: המרחק מ-$A$", r`R^2=\left(${W(a.x)}-${paren(m.x)}\right)^2+\left(${W(a.y)}-${paren(m.y)}\right)^2=${W(r2)}`);
  notes.say("משוואת המעגל", circleTex(m, r2));
  const q = curveOf(circleQuad(m, r2));
  return {
    question: `מצא את משוואת המעגל שעובר דרך $A${point(a)}$, $B${point(b)}$, $C${point(c)}$.`, steps: notes.steps,
    figure: { ...circleFigure(m, Math.sqrt(r2), [{ p: a, name: "A" }, { p: b, name: "B" }, { p: c, name: "C" }]), segments: [{ a, b }, { a: b, b: c }, { a: c, b: a }] },
    verified: [a, b, c].every((p) => on(q, p)),
  };
}

// ---------- one curve ----------

/** The crossings with the axes. */
function axes(q: Quad, notes: Notes): { p: Pt; name: string }[] {
  const out: Pt[] = [];
  const [A, B, C, D, E] = q;
  for (const [v, poly] of [["x", [E, C, A]], ["y", [E, D, B]]] as const) {
    const other = v === "x" ? "y" : "x";
    const p = zero(poly[2]) ? poly.slice(0, 2) : [...poly];
    if (p.length === 2 && zero(p[1])) { notes.tell(`הישר מקביל לציר $${v}$, ולכן הוא לא חותך אותו.`); continue; }
    notes.aside(`חיתוך עם ציר $${v}$: מציבים $${other}=0$`, `${tex(sum([[poly[2], bin("^", variable(v), num(2))], [poly[1], variable(v)], [poly[0], null]]))}=0`);
    const found = solvePoly(p, v, notes);
    const roots = found === ALL ? [] : found;
    if (!roots.length) notes.tell(`אין חיתוך עם ציר $${v}$.`);
    else notes.aside(`נקודות החיתוך עם ציר $${v}$`, roots.map((x) => point(v === "x" ? pt(x.value, 0) : pt(0, x.value))).join(r`,\quad `));
    out.push(...roots.map((x) => (v === "x" ? pt(x.value, 0) : pt(0, x.value))));
  }
  return out.filter((p, i) => out.findIndex((o) => samePoint(o, p)) === i).map((p) => ({ p, name: "" }));
}

export function study(given: Read): Answer {
  const c = given.curve;
  const notes = new Notes();
  const figure: Figure = { curves: [{ curve: c }], points: [] };
  let asked: string;
  if (c.kind === "graph") throw new NoWay("זה גרף של פונקציה. לחקירה יש את הכלי \"חקירת פונקציה\"");
  if (c.kind === "line") {
    const q = whole(c.q);
    asked = "את השיפוע ואת נקודות החיתוך עם הצירים";
    if (vertical(q)) notes.tell(`הישר $${lineTex(q)}$ מאונך לציר x, ואין לו שיפוע.`);
    else {
      notes.say("מבודדים את y", lineTex(q));
      const m = -q[2] / q[3];
      const angle = ((Math.atan(m) * 180) / Math.PI + 180) % 180;
      notes.say("השיפוע, והזווית עם הכיוון החיובי של ציר x", r`m=${W(m)}=\tan\alpha\ \Rightarrow\ \alpha${Math.abs(angle - Math.round(angle)) < 1e-9 ? "=" : r`\approx `}${Number(angle.toFixed(2))}^{\circ}`);
    }
    figure.points = axes(q, notes);
    if (figure.points.length === 2) {
      const [px, py] = figure.points;
      notes.say("המשולש שנוצר עם הצירים", r`S=\frac{${W(Math.abs(px.p.x))}\cdot ${W(Math.abs(py.p.y))}}{2}${eq(Math.abs(px.p.x * py.p.y) / 2)}`);
    }
  } else if (c.kind === "circle") {
    asked = "את המרכז, את הרדיוס ואת נקודות החיתוך עם הצירים";
    const plain = whole(c.q);
    if (given.latex !== circleTex(c.c, c.r ** 2)) notes.say(given.latex === general(plain) ? "המשוואה הנתונה" : "מסדרים: הכול באגף אחד", general(plain));
    if (given.latex === circleTex(c.c, c.r ** 2)) notes.say("המשוואה כבר בצורה הקנונית, ולכן קוראים ממנה", r`${named("M", c.c)},\qquad R=${root(c.r ** 2)}`);
    else complete(plain, notes);
    figure.points = [{ p: c.c, name: "M" }, ...axes(plain, notes)];
  } else if (c.kind === "ellipse") {
    asked = "את הצירים, את המוקדים ואת הקדקודים";
    const [a2, b2] = [c.a ** 2, c.b ** 2];
    const centred = zero(c.c.x) && zero(c.c.y);
    notes.say(centred ? "מחלקים, כדי שבאגף ימין יהיה 1" : "משלימים לריבוע ומחלקים, כדי שבאגף ימין יהיה 1", ellipseTex(a2, b2, c.c));
    notes.say("הצירים", r`a^2=${W(a2)},\ a=${W(c.a)},\qquad b^2=${W(b2)},\ b=${W(c.b)}`);
    const wide = c.a > c.b;
    const f2 = Math.abs(a2 - b2);
    const f = Math.sqrt(f2);
    notes.say(wide ? "המוקדים על הציר האופקי, כי $a>b$" : "המוקדים על הציר האנכי, כי $b>a$", r`c^2=${wide ? "a^2-b^2" : "b^2-a^2"}=${W(f2)}\ \Rightarrow\ c=${W(f)}`);
    const move = (t: number, along: boolean) => (along ? pt(c.c.x + t, c.c.y) : pt(c.c.x, c.c.y + t));
    const foci = [move(-f, wide), move(f, wide)];
    notes.say("המוקדים", foci.map((p, i) => named(`F_{${i + 1}}`, p)).join(r`,\qquad `));
    notes.say("הקדקודים", [move(c.a, true), move(-c.a, true), move(c.b, false), move(-c.b, false)].map(point).join(r`,\ `));
    notes.say("סכום המרחקים של כל נקודה על האליפסה מהמוקדים", `${wide ? "2a" : "2b"}=${W(2 * Math.max(c.a, c.b))}`);
    figure.points = foci.map((p, i) => ({ p, name: `F${"₁₂"[i]}` }));
  } else if (c.kind === "hyperbola") {
    asked = "את המוקדים, את הקדקודים ואת האסימפטוטות";
    const [a2, b2] = [c.a ** 2, c.b ** 2];
    const centred = zero(c.c.x) && zero(c.c.y);
    const tidy = hyperbolaTex(c);
    if (given.latex !== tidy) notes.say(centred ? "מחלקים, כדי שבאגף ימין יהיה 1" : "משלימים לריבוע ומחלקים, כדי שבאגף ימין יהיה 1", tidy);
    notes.tell(`יש מינוס בין הריבועים, ולכן זו **היפרבולה**. הריבוע עם הפלוס הוא של $${c.wide ? "x" : "y"}$, ולכן היא נפתחת ${c.wide ? "ימינה ושמאלה" : "למעלה ולמטה"}.`);
    notes.say("$a^2$ הוא המספר שמתחת לריבוע החיובי, ו-$b^2$ זה שמתחת לשלילי", r`a^2=${W(a2)},\ a=${W(c.a)},\qquad b^2=${W(b2)},\ b=${W(c.b)}`);
    if (!centred) notes.say("המרכז", named("O", c.c));
    const f = Math.sqrt(a2 + b2);
    notes.say("המרחק מהמרכז למוקד. בהיפרבולה מחברים", r`c^2=a^2+b^2=${W(a2 + b2)}\ \Rightarrow\ c=${W(f)}`);
    const move = (t: number) => (c.wide ? pt(c.c.x + t, c.c.y) : pt(c.c.x, c.c.y + t));
    const foci = [move(-f), move(f)];
    notes.say("המוקדים", foci.map((p, i) => named(`F_{${i + 1}}`, p)).join(r`,\qquad `));
    notes.say("הקדקודים", [move(-c.a), move(c.a)].map(point).join(r`,\ `));
    const lines = asymptotes(c);
    notes.say(`האסימפטוטות: ישרים דרך המרכז, שהשיפוע שלהם הוא $${c.wide ? r`\pm\frac ba` : r`\pm\frac ab`}$`, lines.map(lineTex).join(r`,\qquad `));
    notes.say("הפרש המרחקים של כל נקודה על ההיפרבולה מהמוקדים", r`\left|PF_1-PF_2\right|=2a=${W(2 * c.a)}`);
    figure.curves.push(...lines.map((l) => ({ curve: line(l), dashed: true, color: "#868e96" })));
    figure.points = foci.map((p, i) => ({ p, name: `F${"₁₂"[i]}` }));
  } else {
    const V = c.upright ? pt(-c.b / (2 * c.a), 0) : pt(0, -c.b / (2 * c.a));
    const t = c.upright ? V.x : V.y;
    const at0 = c.a * t * t + c.b * t + c.c;
    if (c.upright) V.y = at0; else V.x = at0;
    // the distance from the vertex to the focus
    const f = 1 / (4 * c.a);
    const F = c.upright ? pt(V.x, V.y + f) : pt(V.x + f, V.y);
    const directrix: Quad = c.upright ? [0, 0, 0, 1, -(V.y - f)] : upright(V.x - f);
    asked = "את הקדקוד, את המוקד ואת המדריך";
    if (!c.upright && zero(V.x) && zero(V.y)) {
      notes.say("משווים לפרבולה הקנונית $y^2=2px$", r`${curveTex(c)}\ \Rightarrow\ 2p=${W(4 * f)},\quad p=${W(2 * f)}`);
      notes.say("המוקד", r`F\left(\frac p2,0\right)=${point(F)}`);
      notes.say("המדריך", r`x=-\frac p2\ \Rightarrow\ ${lineTex(directrix)}`);
    } else {
      notes.say("הצורה של פרבולה", curveTex(c));
      const v = c.upright ? "x" : "y";
      notes.say("הקדקוד", r`${v}_V=-\frac{b}{2a}${eq(t)},\qquad ${named("V", V)}`);
      notes.say("המרחק מהקדקוד למוקד", r`\frac{1}{4a}=\frac{1}{4\cdot ${paren(c.a)}}${eq(f)}`);
      notes.say("המוקד", named("F", F));
      notes.say("המדריך, באותו מרחק מהצד השני של הקדקוד", c.upright ? `y=${W(V.y - f)}` : lineTex(directrix));
      figure.points = axes(whole(c.q), notes);
    }
    figure.curves.push({ curve: curveOf(directrix), dashed: true });
    figure.points = [{ p: F, name: "F" }, ...figure.points];
  }
  return { question: `נתון ${KIND[c.kind] === "ישר" ? "הישר" : `העקום`} $${given.latex}$. מצא ${asked}.`, steps: notes.steps, figure, verified: checked(c, figure) };
}
/** The focus and the directrix, the two foci, or the crossings: do they keep what defines the curve? */
function checked(c: Curve, f: Figure): boolean {
  if (c.kind === "ellipse") return [0.3, 1.9, 4].every((t) => { const p = pt(c.c.x + c.a * Math.cos(t), c.c.y + c.b * Math.sin(t)); return same(distance(p, f.points[0].p) + distance(p, f.points[1].p), 2 * Math.max(c.a, c.b)); });
  if (c.kind === "hyperbola") {
    // the difference of the distances, and far away the curve is on its asymptote
    const [far] = samples({ ...c, side: 1 }, [16]);
    return samples(c).every((p) => same(Math.abs(distance(p, f.points[0].p) - distance(p, f.points[1].p)), 2 * c.a))
      && f.curves.slice(1).some(({ curve: l }) => l.kind === "line" && Math.abs(at(l.q, far)) / Math.hypot(l.q[2], l.q[3]) < 1e-5 * (c.a + c.b));
  }
  if (c.kind === "parabola") {
    const d = f.curves[1].curve;
    return d.kind === "line" && [0.7, -2, 5].every((t) => {
      const g = c.a * t * t + c.b * t + c.c;
      const p = c.upright ? pt(t, g) : pt(g, t);
      return same(distance(p, f.points[0].p), Math.abs(at(d.q, p)) / Math.hypot(d.q[2], d.q[3]));
    });
  }
  return f.points.filter((x) => x.name === "").every((x) => on(c, x.p));
}

// ---------- two curves ----------

export function intersect(one: Read, two: Read): Answer {
  const notes = new Notes();
  const [p, q] = [one.curve, two.curve];
  let points: Pt[];
  let sure = true;
  const system = (a: readonly [Expr, Expr], b: readonly [Expr, Expr], first = 0) => {
    const s = solveSystem([[a[0], a[1]], [b[0], b[1]]]);
    if (!s.solutions) throw new NoWay("לשני העקומים יש אינסוף נקודות משותפות");
    notes.steps.push(...s.steps.slice(first));
    sure = s.verified;
    return s.solutions.map((x) => pt(x.x.value, x.y.value));
  };
  const quads = p.kind !== "graph" && q.kind !== "graph" ? ([p.q, q.q] as const) : null;
  const cases = r`\begin{cases} ${one.latex} \\ ${two.latex} \end{cases}`;
  if (quads && !zero(quads[0][0]) && !zero(quads[1][0]) && zero(quads[0][0] * quads[1][1] - quads[1][0] * quads[0][1])) {
    // the squares go away when the equations are subtracted, and what is left is a line
    const [a, b] = quads.map((c) => c.map((k) => k / c[0]) as unknown as Quad);
    const d = whole([0, 0, a[2] - b[2], a[3] - b[3], a[4] - b[4]]);
    notes.say("המערכת", cases);
    notes.say("פותחים סוגריים ומסדרים", r`\begin{cases} ${general(a)} \\ ${general(b)} \end{cases}`);
    if (zero(d[2]) && zero(d[3])) {
      if (zero(d[4])) throw new NoWay("שתי המשוואות מתארות את אותו עקום");
      notes.say("מחסרים את המשוואות", `${W(a[4] - b[4])}=0`);
      points = [];
    } else {
      notes.say("מחסרים. הריבועים מצטמצמים, ונשאר ישר שעובר בנקודות המשותפות", lineTex(d));
      const chord = lineEquation(d);
      points = system(chord, [sum([[a[0], sq(X)], [a[1], sq(Y)], [a[2], X], [a[3], Y], [a[4], null]]), num(0)], 1);
    }
  } else if (quads && even(quads[0], quads[1])) {
    // y² from one equation goes into the other
    const v = zero(quads[0][3]) && zero(quads[1][3]) && !zero(quads[0][1]) && !zero(quads[1][1]) ? 1 : 0;
    const [keep, gone] = v ? [X, Y] : [Y, X];
    const [k, l] = v ? [[4, 2, 0], "x"] as const : [[4, 3, 1], "y"] as const;
    // the simpler of the two is the one that is solved for the square
    const [from, into] = zero(quads[1][1 - v]) && !zero(quads[0][1 - v]) ? [quads[1], quads[0]] : [quads[0], quads[1]];
    const g = (x: Quad) => k.map((i) => x[i]);
    const square = g(from).map((c) => -c / from[v]);
    const write = (c: readonly number[]) => sum([[c[2], sq(keep)], [c[1], keep], [c[0], null]]);
    notes.say("המערכת", cases);
    notes.say(`בשתי המשוואות מופיע רק $${tex(sq(gone))}$, ולכן מבודדים אותו`, `${tex(sq(gone))}=${tex(write(square))}`);
    const total = polySum([g(into), square.map((c) => c * into[v])]);
    while (total.length > 1 && zero(total[total.length - 1])) total.pop();
    if (total.length < 2) {
      if (zero(total[0])) throw new NoWay("שתי המשוואות מתארות את אותו עקום");
      points = [];
      notes.say("מציבים במשוואה האחרת", `${W(total[0])}=0`);
    } else {
      notes.say("מציבים במשוואה האחרת ומסדרים", `${tex(write([total[0], total[1], total[2] ?? 0]))}=0`);
      const found = solvePoly(total, l, notes);
      points = (found === ALL ? [] : found).flatMap((x) => {
        const s = square[0] + square[1] * x.value + square[2] * x.value ** 2;
        const G = tex(gone);
        if (s < -1e-9) { notes.aside("אין נקודה כזאת, כי ריבוע לא יכול להיות שלילי", r`${l}=${tex(x.expr)}:\quad ${G}^2=${W(s)}`); return []; }
        const y = zero(s) ? 0 : Math.sqrt(s);
        notes.aside(`מוצאים את $${G}$`, r`${l}=${tex(x.expr)}:\quad ${G}^2=${W(s)}\ \Rightarrow\ ${G}=${y ? r`\pm ` : ""}${W(y)}`);
        return (y ? [y, -y] : [0]).map((t) => (v ? pt(x.value, t) : pt(t, x.value)));
      });
    }
  } else points = system([one.L, one.R], [two.L, two.R]);
  if (points.length) notes.aside("נקודות החיתוך", points.map((x, i) => named("ABCDEFGH"[i] ?? `P_{${i + 1}}`, x)).join(r`,\qquad `));
  else notes.tell("**אין נקודות חיתוך.**");
  const bent = p.kind === "hyperbola" ? p : q.kind === "hyperbola" ? q : null;
  const straight = p.kind === "line" ? p : q.kind === "line" ? q : null;
  if (points.length === 1 && bent && straight) notes.tell(touches(bent, straight.q, points[0]) ? "יש רק נקודה משותפת אחת, והישר לא מקביל לאסימפטוטה. לכן הוא **משיק**." : "יש רק נקודה משותפת אחת, אבל הישר לא משיק: הוא **מקביל לאסימפטוטה**, ולכן חותך רק ענף אחד, פעם אחת.");
  if (points.length === 1 && [p.kind, q.kind].includes("line") && (p.kind === "circle" || q.kind === "circle" || p.kind === "ellipse" || q.kind === "ellipse")) notes.tell("יש רק נקודה משותפת אחת, ולכן הישר **משיק**.");
  if (points.length === 2) length(points[0], points[1], "AB", notes);
  return {
    question: `מצא את נקודות החיתוך של $${one.latex}$ ו-$${two.latex}$.`, steps: notes.steps,
    figure: { curves: [{ curve: p }, { curve: q }], points: points.map((x, i) => ({ p: x, name: "ABCDEFGH"[i] ?? "" })) },
    verified: sure && points.every((x) => on(p, x) && on(q, x)),
  };
}
const sq = (e: Expr) => bin("^", e, num(2));
/** One of the letters appears in both equations only as its square. */
const even = (a: Quad, b: Quad) => (zero(a[3]) && zero(b[3]) && !zero(a[1]) && !zero(b[1])) || (zero(a[2]) && zero(b[2]) && !zero(a[0]) && !zero(b[0]));
function lineEquation(q: Quad): [Expr, Expr] {
  return vertical(q) ? [X, written(-q[4] / q[2]).expr] : [Y, sum([[-q[2] / q[3], X], [-q[4] / q[3], null]])];
}

// ---------- tangents ----------

/** The tangents to a curve from a point that is on it, or from a point outside. */
export function tangents(given: Read, p: Pt): Answer {
  const c = given.curve;
  if (c.kind === "line") throw new NoWay("לישר אין משיק. צריך מעגל, פרבולה, אליפסה או גרף של פונקציה");
  const notes = new Notes();
  const onIt = on(c, p);
  const question = `מצא את ${onIt ? "משוואת המשיק" : "משוואות המשיקים"} ל-$${given.latex}$ ${onIt ? "בנקודה" : "שעוברים דרך"} $P${point(p)}$.`;
  if (onIt) {
    notes.tell(`הנקודה $P${point(p)}$ נמצאת על העקום: היא מקיימת את המשוואה.`);
    const q = tangentAt(c, given, p, notes);
    return { question, steps: notes.steps, figure: { curves: [{ curve: c }, { curve: line(q) }], points: [...(c.kind === "circle" ? [{ p: c.c, name: "M" }] : []), { p, name: "P" }], segments: c.kind === "circle" ? [{ a: c.c, b: p, dashed: true }] : [] }, verified: on(line(q), p) && touches(c, q, p) };
  }
  const found = c.kind === "graph" ? fromGraph(given, p, notes) : fromOutside(c, p, notes);
  const names = "ABCD";
  if (!found.length) notes.tell("**אין משיק שעובר דרך הנקודה.**");
  else {
    notes.aside("המשיקים", found.map((f) => lineTex(f.q)).join(r`,\qquad `));
    notes.aside(found.length > 1 ? "נקודות ההשקה" : "נקודת ההשקה", found.map((f, i) => named(names[i], f.t)).join(r`,\qquad `));
    if (c.kind === "circle") {
      const d2 = distance(p, c.c) ** 2;
      notes.aside("אורך המשיק, לפי פיתגורס במשולש שבין המרכז, $P$ ונקודת ההשקה", r`PA=\sqrt{PM^2-R^2}=\sqrt{${W(d2)}-${W(c.r ** 2)}}${eq(Math.sqrt(d2 - c.r ** 2))}`);
    }
  }
  return {
    question, steps: notes.steps,
    figure: { curves: [{ curve: c }, ...found.map((f) => ({ curve: line(f.q) }))], points: [{ p, name: "P" }, ...(c.kind === "circle" ? [{ p: c.c, name: "M" }] : []), ...found.map((f, i) => ({ p: f.t, name: names[i] }))] },
    verified: found.every((f) => on(line(f.q), p) && on(line(f.q), f.t) && on(c, f.t) && touches(c, f.q, f.t)),
  };
}
/** Is the line tangent at t? Compared with the direction of the curve there. */
function touches(c: Curve, q: Quad, t: Pt): boolean {
  if (c.kind === "graph") { const e = 1e-5 * (1 + Math.abs(t.x)); return Math.abs((c.f(t.x + e) - c.f(t.x - e)) / (2 * e) + q[2] / q[3]) < 1e-4 * (1 + Math.abs(q[2] / q[3])); }
  const [gx, gy] = [2 * c.q[0] * t.x + c.q[2], 2 * c.q[1] * t.y + c.q[3]];
  return Math.abs(gx * q[3] - gy * q[2]) < 1e-6 * Math.hypot(gx, gy) * Math.hypot(q[2], q[3]);
}

function tangentAt(c: Curve, given: Read, p: Pt, notes: Notes): Quad {
  if (c.kind === "circle") {
    notes.say("המרכז והרדיוס", r`${named("M", c.c)},\qquad R=${root(c.r ** 2)}`);
    notes.tell("המשיק מאונך לרדיוס בנקודת ההשקה.");
    return lineBy(p, normal(slope(c.c, p, "M", "P", notes), notes), notes);
  }
  if (c.kind === "graph" || (c.kind === "parabola" && c.upright)) {
    const f = c.kind === "graph" ? given.R : sum([[c.a, sq(X)], [c.b, X], [c.c, null]]);
    const d = tidyDerivative(derivativeOf(f, "x"), "x");
    const m = evaluate(d, { x: p.x });
    if (!Number.isFinite(m)) throw new NoWay("בנקודה הזאת אין נגזרת סופית");
    if (c.kind === "parabola") notes.say("כותבים כפונקציה", `y=${tex(f)}`);
    notes.say("גוזרים", `y'=${tex(d)}`);
    notes.say("השיפוע הוא ערך הנגזרת בנקודה", r`m=y'\left(${W(p.x)}\right)${eq(m)}`);
    return lineBy(p, m, notes);
  }
  if (c.kind === "parabola" && zero(c.b) && zero(c.c)) {
    const half = 1 / (2 * c.a);
    notes.say("משווים ל-$y^2=2px$", r`${curveTex(c)}\ \Rightarrow\ p=${W(half)}`);
    if (zero(p.y)) { notes.say("נוסחת המשיק בנקודה: $y\\cdot y_0=p(x+x_0)$. בקדקוד המשיק הוא ציר y", "x=0"); return upright(0); }
    notes.say("נוסחת המשיק בנקודה שעל הפרבולה", r`y\cdot y_0=p(x+x_0)\ \Rightarrow\ ${paren(p.y)}y=${paren(half)}\left(${tex(shift(X, -p.x))}\right)`);
    const q: Quad = [0, 0, half, -p.y, half * p.x];
    notes.say("מסדרים", lineTex(q));
    return q;
  }
  if (c.kind === "ellipse" && zero(c.c.x) && zero(c.c.y)) {
    const [a2, b2] = [c.a ** 2, c.b ** 2];
    notes.say("המשוואה הקנונית", ellipseTex(a2, b2));
    notes.say("נוסחת המשיק בנקודה שעל האליפסה", r`\frac{x\,x_0}{a^2}+\frac{y\,y_0}{b^2}=1\ \Rightarrow\ \frac{${paren(p.x)}x}{${W(a2)}}+\frac{${paren(p.y)}y}{${W(b2)}}=1`);
    const q: Quad = [0, 0, p.x / a2, p.y / b2, -1];
    notes.say("מסדרים", lineTex(q));
    return q;
  }
  if (c.kind === "hyperbola" && zero(c.c.x) && zero(c.c.y)) {
    const [a2, b2] = [c.a ** 2, c.b ** 2];
    notes.say("המשוואה הקנונית", hyperbolaTex(c));
    const [u, v, U, V] = c.wide ? ["x", "y", p.x, p.y] : ["y", "x", p.y, p.x];
    notes.say("נוסחת המשיק בנקודה שעל ההיפרבולה", r`\frac{${u}\,${u}_0}{a^2}-\frac{${v}\,${v}_0}{b^2}=1\ \Rightarrow\ \frac{${paren(U)}${u}}{${W(a2)}}-\frac{${paren(V)}${v}}{${W(b2)}}=1`);
    const q: Quad = [0, 0, c.wide ? p.x / a2 : -p.x / b2, c.wide ? -p.y / b2 : p.y / a2, -1];
    notes.say("מסדרים", lineTex(q));
    return q;
  }
  // moved from the origin: the slope from the derivative of both sides
  const [A, B, C, D] = c.q;
  const [gx, gy] = [2 * A * p.x + C, 2 * B * p.y + D];
  notes.say("גוזרים את שני האגפים לפי x, כאשר y תלוי ב-x", r`${tex(sum([[2 * A, X], [C, null]]))}+\left(${tex(sum([[2 * B, Y], [D, null]]))}\right)y'=0`);
  if (zero(gy)) { notes.tell("המקדם של $y'$ מתאפס בנקודה, ולכן המשיק מאונך לציר x."); return lineBy(p, null, notes, "המשיק"); }
  notes.say("מציבים את הנקודה", r`${W(gx)}+${paren(gy)}y'=0\ \Rightarrow\ m=y'${eq(-gx / gy)}`);
  return lineBy(p, -gx / gy, notes);
}

function fromGraph(given: Read, p: Pt, notes: Notes): { q: Quad; t: Pt }[] {
  const T = variable("t");
  const f = given.R;
  const d = tidyDerivative(derivativeOf(f, "x"), "x");
  const [ft, dt] = [f, d].map((e) => substitute(e, "x", T));
  notes.say("גוזרים", `y'=${tex(d)}`);
  notes.say("מסמנים את נקודת ההשקה", r`T\left(t,\ ${tex(ft)}\right),\qquad m=${tex(dt)}`);
  const left = zero(p.y) ? ft : bin("-", ft, written(p.y).expr);
  const product = bin("*", dt, shift(T, p.x));
  notes.say("המשיק עובר גם ב-$P$, ולכן השיפוע בין $T$ ל-$P$ שווה לנגזרת", `${tex(left)}=${tex(product)}`);
  const short = tidyDerivative(product, "t");
  const right = [0.7, 1.9, 3.1].every((t) => same(evaluate(short, { t }), evaluate(product, { t }))) ? short : product;
  notes.say("מפשטים", `${tex(left)}=${tex(right)}`);
  const found = solveIt(left, right, "t", notes);
  if (found === ALL) throw new NoWay("כל המשיקים עוברים בנקודה הזאת");
  return found.filter((x) => Number.isFinite(evaluate(ft, { t: x.value })) && Number.isFinite(evaluate(dt, { t: x.value }))).map((x) => {
    const t = pt(x.value, evaluate(ft, { t: x.value }));
    const m = evaluate(dt, { t: x.value });
    const q = through(p, m);
    notes.aside(`המשיק כאשר $t=${tex(x.expr)}$`, r`m=${W(m)}\ \Rightarrow\ ${lineTex(q)}`);
    return { q, t };
  });
}

function fromOutside(c: Exclude<Curve, { kind: "graph" } | { kind: "line" }>, p: Pt, notes: Notes): { q: Quad; t: Pt }[] {
  const [A, B, C, D, E] = c.q;
  // y = mx + n through P: n = y₀ − m·x₀, as a polynomial in m
  const n = [p.y, -p.x];
  const nTex = tex(sum([[p.y, null], [-p.x, M_]]));
  const out: { q: Quad; t: Pt }[] = [];
  const own = zero(B) && !zero(A) ? "אנכי" : null;
  // a vertical line has no slope, so it's checked by itself: By² + Dy + (Ax₀² + Cx₀ + E) has one root
  const rest = A * p.x ** 2 + C * p.x + E;
  if (!zero(B) && Math.abs(D * D - 4 * B * rest) < 1e-9 * (1 + D * D)) {
    notes.tell("ישר שמאונך לציר x אין לו שיפוע, ולכן בודקים אותו בנפרד.");
    const t = pt(p.x, -D / (2 * B));
    notes.aside("הישר האנכי דרך $P$ פוגש את העקום בנקודה אחת בלבד, ולכן הוא משיק", r`x=${W(p.x)}:\quad y=${W(t.y)}`);
    out.push({ q: upright(p.x), t });
  } else if (!own) notes.tell("הישר האנכי דרך $P$ לא משיק, ולכן לכל משיק יש שיפוע.");
  notes.say("משיק דרך $P$ עם שיפוע $m$", r`${tex(shift(Y, p.y))}=${zero(p.x) ? "mx" : r`m\left(${tex(shift(X, p.x))}\right)`}\ \Rightarrow\ y=mx+n,\quad n=${nTex}`);
  let poly: number[];
  if (c.kind === "circle") {
    const [dx, dy] = [c.c.x - p.x, p.y - c.c.y];
    notes.say("המרכז והרדיוס", r`${named("M", c.c)},\qquad R=${root(c.r ** 2)}`);
    const inner = tex(sum([[dx, M_], [dy, null]]));
    notes.say("המרחק של המרכז מהמשיק שווה לרדיוס", r`\frac{\left|${inner}\right|}{\sqrt{m^2+1}}=${W(c.r)}`);
    notes.say("כופלים ומעלים בריבוע", r`\left(${inner}\right)^2=${W(c.r ** 2)}\left(m^2+1\right)`);
    poly = [dy * dy - c.r ** 2, 2 * dx * dy, dx * dx - c.r ** 2];
  } else if (c.kind === "parabola" && !c.upright && zero(c.b) && zero(c.c)) {
    const half = 1 / (2 * c.a);
    notes.say("משווים ל-$y^2=2px$", r`${curveTex(c)}\ \Rightarrow\ p=${W(half)}`);
    notes.say("תנאי ההשקה לפרבולה", r`p=2mn\ \Rightarrow\ ${W(half)}=2m\left(${nTex}\right)`);
    poly = [half, -2 * p.y, 2 * p.x];
  } else if (c.kind === "ellipse" && zero(c.c.x) && zero(c.c.y)) {
    const [a2, b2] = [c.a ** 2, c.b ** 2];
    notes.say("המשוואה הקנונית", ellipseTex(a2, b2));
    notes.say("תנאי ההשקה לאליפסה", r`n^2=a^2m^2+b^2\ \Rightarrow\ \left(${nTex}\right)^2=${tex(sum([[a2, sq(M_)], [b2, null]]))}`);
    poly = [p.y ** 2 - b2, -2 * p.x * p.y, p.x ** 2 - a2];
  } else if (c.kind === "hyperbola" && zero(c.c.x) && zero(c.c.y)) {
    const [a2, b2] = [c.a ** 2, c.b ** 2];
    notes.say("המשוואה הקנונית", hyperbolaTex(c));
    notes.say("תנאי ההשקה להיפרבולה", r`n^2=${c.wide ? "a^2m^2-b^2" : "a^2-b^2m^2"}\ \Rightarrow\ \left(${nTex}\right)^2=${tex(c.wide ? sum([[a2, sq(M_)], [-b2, null]]) : sum([[a2, null], [-b2, sq(M_)]]))}`);
    poly = [p.y ** 2 + (c.wide ? b2 : -a2), -2 * p.x * p.y, p.x ** 2 + (c.wide ? -a2 : b2)];
  } else {
    // put y = mx + n in the equation: one common point, so the discriminant is zero
    // −x² + … = 0 is written with a positive beginning
    const k0 = zero(B) && A < 0 ? -1 : 1;
    const a = [A * k0, 0, B * k0];
    const b = polySum([[C, D], polyMul([0, 2 * B], n)]).map((k) => k * k0);
    const e = polySum([polyMul(n, n).map((k) => k * B), n.map((k) => k * D), [E]]).map((k) => k * k0);
    const inM = (q: readonly number[]) => tex(sum([[q[2] ?? 0, sq(M_)], [q[1] ?? 0, M_], [q[0], null]]));
    const by = (q: readonly number[]) => { const s = inM(q); return s === "1" ? "" : /[+-]/.test(s) ? r`\left(${s}\right)` : s; };
    notes.say("מציבים את הישר במשוואת העקום. זו משוואה ריבועית ב-x", r`${by(a)}x^2+${by(b)}x+${by(e)}=0`);
    notes.say("למשיק ולעקום נקודה משותפת אחת, ולכן הדיסקרימיננטה היא אפס", r`\Delta=\left(${inM(b)}\right)^2-4${by(a) && r`\cdot ${by(a)}`}\cdot ${by(e)}=0`);
    poly = polySum([polyMul(b, b), polyMul(a, e).map((k) => -4 * k)]);
  }
  while (poly.length > 1 && zero(poly[poly.length - 1])) poly.pop();
  if (poly.length > 1) {
    const w = whole([poly[2] ?? 0, 0, poly[1], 0, poly[0]]);
    notes.say("פותחים סוגריים ומסדרים", `${tex(sum([[w[0], sq(M_)], [w[2], M_], [w[4], null]]))}=0`);
    const found = solvePoly(poly.length > 2 ? [w[4], w[2], w[0]] : [w[4], w[2]], "m", notes);
    if (found !== ALL && !found.length) notes.tell(c.kind === "hyperbola" ? "אין שיפוע מתאים: הנקודה נמצאת בתוך אחד הענפים." : "אין שיפוע מתאים: הנקודה נמצאת בתוך העקום.");
    for (const x of found === ALL ? [] : found) {
      const m = x.value;
      const k = p.y - m * p.x;
      // the double root
      const lead = A + B * m * m;
      if (zero(lead)) {
        if (c.kind === "hyperbola") notes.aside(`כאשר $m=${tex(x.expr)}$ מתקבלת אסימפטוטה. היא מתקרבת לעקום ולא נוגעת בו, ולכן היא לא משיק`, lineTex(lineOf(m, k)));
        continue;
      }
      const tx = -(2 * B * m * k + C + D * m) / (2 * lead);
      notes.aside(`כאשר $m=${tex(x.expr)}$`, r`n${eq(k)}\ \Rightarrow\ ${lineTex(lineOf(m, k))}`);
      out.push({ q: lineOf(m, k), t: pt(tx, m * tx + k) });
    }
  }
  return out;
}

// ---------- loci ----------

const DIST = (a: Pt) => tex(sum([[1, sq(shift(X, a.x))], [1, sq(shift(Y, a.y))]]));
const start = (notes: Notes) => notes.tell("**מסמנים** את הנקודה המבוקשת ב-$P(x,y)$.");
/** The name of the shape, and its canonical equation. */
export function shape(q: Quad, notes: Notes): Curve {
  const w = whole(q);
  notes.say("פותחים סוגריים, מעבירים אגפים ומכנסים איברים דומים", general(w));
  const c = curveOf(w);
  if (c.kind === "circle") complete(w, notes, "Q");
  else notes.say(c.kind === "ellipse" || c.kind === "hyperbola" ? "משלימים לריבוע ומחלקים" : "מבודדים", curveTex(c));
  notes.tell(`**המקום הגאומטרי** הוא ${KIND[c.kind]}: $${curveTex(c)}$.`);
  return c;
}
/** Some points of the curve, for the check. */
export function samples(c: Curve, at: readonly number[] = [0.4, 1.3, 2.9, 4.4]): Pt[] {
  return at.map((t, i) => {
    if (c.kind === "line") return vertical(c.q) ? pt(-c.q[4] / c.q[2], t) : pt(t, (-c.q[4] - c.q[2] * t) / c.q[3]);
    if (c.kind === "graph") return pt(t, c.f(t));
    if (c.kind === "parabola") { const g = c.a * t * t + c.b * t + c.c; return c.upright ? pt(t, g) : pt(g, t); }
    if (c.kind === "hyperbola") { const [u, v] = [(c.side ?? (i % 2 ? -1 : 1)) * c.a * Math.cosh(t - 2), c.b * Math.sinh(t - 2)]; return c.wide ? pt(c.c.x + u, c.c.y + v) : pt(c.c.x + v, c.c.y + u); }
    const [rx, ry] = c.kind === "circle" ? [c.r, c.r] : [c.a, c.b];
    return pt(c.c.x + rx * Math.cos(t), c.c.y + ry * Math.sin(t));
  });
}

/** PA : PB = k : l */
export function locusRatio(a: Pt, b: Pt, k: number, l: number): Answer {
  distinct(a, b, "A ו-B");
  if (!(k > 0 && l > 0)) throw new NoWay("היחס צריך להיות בין מספרים חיוביים");
  const notes = new Notes();
  const equal = same(k, l);
  start(notes);
  const t = k / l;
  const u = written(t).expr;
  notes.say("התנאי", equal ? "PA=PB" : r`\frac{PA}{PB}=${tex(u)}\ \Rightarrow\ PA=${tex(u)}\cdot PB`);
  notes.say("נוסחת המרחק", r`\sqrt{${DIST(a)}}=${equal ? "" : tex(u)}\sqrt{${DIST(b)}}`);
  notes.say("שני האגפים חיוביים, ולכן אפשר להעלות בריבוע", r`${DIST(a)}=${equal ? DIST(b) : r`${W(t * t)}\left(${DIST(b)}\right)`}`);
  const [p, q] = [circleQuad(a, 0), circleQuad(b, 0)];
  const c = shape(p.map((v, i) => (same(v, t * t * q[i]) ? 0 : v - t * t * q[i])) as unknown as Quad, notes);
  if (equal) notes.tell("זהו האנך האמצעי לקטע $AB$.");
  return {
    question: `מצא את המקום הגאומטרי של הנקודות ${equal ? "שמרחקיהן מ-$A$ ומ-$B$ שווים" : `שהיחס בין המרחק שלהן מ-$A$ למרחק שלהן מ-$B$ הוא $${tex(ratio(k, l))}$`}, כאשר $A${point(a)}$ ו-$B${point(b)}$.`,
    steps: notes.steps, figure: { curves: [{ curve: c }], points: [{ p: a, name: "A" }, { p: b, name: "B" }] },
    verified: samples(c).every((s) => same(distance(s, a), t * distance(s, b))),
  };
}

/** As far from a point as from a line that is parallel to an axis. */
export function locusDirectrix(f: Pt, given: Read): Answer {
  const d = given.curve;
  if (d.kind !== "line" || (!zero(d.q[2]) && !zero(d.q[3]))) throw new NoWay("הישר צריך להיות מקביל לאחד הצירים, למשל x=-2");
  if (on(d, f)) throw new NoWay("הנקודה נמצאת על הישר, ולכן המקום הגאומטרי הוא ישר שמאונך לו");
  const up = zero(d.q[2]);
  const k = up ? -d.q[4] / d.q[3] : -d.q[4] / d.q[2];
  const away = tex(shift(up ? Y : X, k));
  const notes = new Notes();
  start(notes);
  notes.say("התנאי: המרחק מהנקודה שווה למרחק מהישר", r`\sqrt{${DIST(f)}}=\left|${away}\right|`);
  notes.say("מעלים בריבוע", r`${DIST(f)}=${zero(k) ? `${away}^{2}` : r`\left(${away}\right)^{2}`}`);
  const q = circleQuad(f, 0);
  const c = shape((up ? [q[0], 0, q[2], q[3] + 2 * k, q[4] - k * k] : [0, q[1], q[2] + 2 * k, q[3], q[4] - k * k]) as unknown as Quad, notes);
  notes.tell("$F$ הוא המוקד של הפרבולה, והישר הוא המדריך שלה.");
  return {
    question: `מצא את המקום הגאומטרי של הנקודות שמרחקן מהנקודה $F${point(f)}$ שווה למרחקן מהישר $${lineOrFlat(d.q)}$.`,
    steps: notes.steps, figure: { curves: [{ curve: c }, { curve: d, dashed: true }], points: [{ p: f, name: "F" }] },
    verified: samples(c).every((s) => same(distance(s, f), Math.abs((up ? s.y : s.x) - k))),
  };
}
const lineOrFlat = (q: Quad) => lineTex(q);

/** PA + PB = s: an ellipse whose foci are A and B. */
export function locusSum(a: Pt, b: Pt, s: number): Answer {
  distinct(a, b, "A ו-B");
  const flat = same(a.y, b.y);
  if (!flat && !same(a.x, b.x)) throw new NoWay("שתי הנקודות צריכות להיות על ישר שמקביל לאחד הצירים");
  const d = distance(a, b);
  if (!(s > d + 1e-9)) throw new NoWay(`הסכום צריך להיות גדול מהמרחק בין הנקודות (${Number(d.toFixed(3))}), אחרת אין אליפסה`);
  const notes = new Notes();
  start(notes);
  notes.say("התנאי: סכום המרחקים קבוע. זו ההגדרה של אליפסה שמוקדיה $A$ ו-$B$", `PA+PB=${W(s)}`);
  const o = middle(a, b, "O", notes, "מרכז האליפסה: אמצע הקטע בין המוקדים");
  const [big, f] = [s / 2, d / 2];
  const [B2, S2] = [big * big, big * big - f * f];
  notes.say("הסכום הוא אורך הציר הגדול", r`2a=${W(s)}\ \Rightarrow\ a=${W(big)}`);
  notes.say("חצי המרחק בין המוקדים", r`2c=${W(d)}\ \Rightarrow\ c=${W(f)}`);
  notes.say("הציר הקטן", r`b^2=a^2-c^2=${W(B2)}-${W(f * f)}=${W(S2)}`);
  const [ax, ay] = flat ? [B2, S2] : [S2, B2];
  const q: Quad = [ay, ax, -2 * ay * o.x, -2 * ax * o.y, ay * o.x ** 2 + ax * o.y ** 2 - ax * ay];
  const c = curveOf(q);
  notes.tell(`**המקום הגאומטרי** הוא אליפסה${flat ? "" : ". המוקדים על ישר אנכי, ולכן הציר הגדול אנכי"}: $${ellipseTex(ax, ay, o)}$.`);
  return {
    question: `מצא את המקום הגאומטרי של הנקודות שסכום מרחקיהן מ-$A${point(a)}$ ומ-$B${point(b)}$ הוא $${W(s)}$.`,
    steps: notes.steps, figure: { curves: [{ curve: c }], points: [{ p: a, name: "A" }, { p: b, name: "B" }] },
    verified: samples(c).every((p) => same(distance(p, a) + distance(p, b), s)),
  };
}

/** |PA − PB| = s: a hyperbola whose foci are A and B. With `near` only the branch around that focus. */
export function locusDifference(a: Pt, b: Pt, s: number, near?: "A" | "B"): Answer {
  distinct(a, b, "A ו-B");
  const flat = same(a.y, b.y);
  if (!flat && !same(a.x, b.x)) throw new NoWay("שתי הנקודות צריכות להיות על ישר שמקביל לאחד הצירים");
  const d = distance(a, b);
  if (!(s > 1e-9)) throw new NoWay("הפרש המרחקים צריך להיות חיובי. כשהוא 0 זה האנך האמצעי, ובוחרים \"יחס מרחקים\" עם 1:1");
  if (!(s < d - 1e-9)) throw new NoWay(`ההפרש צריך להיות קטן מהמרחק בין הנקודות (${Number(d.toFixed(3))}), אחרת אין היפרבולה`);
  const notes = new Notes();
  start(notes);
  const [far, close] = near === "A" ? ["PB", "PA"] : ["PA", "PB"];
  notes.say("התנאי: הפרש המרחקים קבוע. זו ההגדרה של היפרבולה שמוקדיה $A$ ו-$B$", near ? `${far}-${close}=${W(s)}` : r`\left|PA-PB\right|=${W(s)}`);
  const o = middle(a, b, "O", notes, "מרכז ההיפרבולה: אמצע הקטע בין המוקדים");
  const [A, f] = [s / 2, d / 2];
  const [A2, B2] = [A * A, f * f - A * A];
  notes.say("ההפרש הוא המרחק בין הקדקודים", r`2a=${W(s)}\ \Rightarrow\ a=${W(A)}`);
  notes.say("חצי המרחק בין המוקדים", r`2c=${W(d)}\ \Rightarrow\ c=${W(f)}`);
  notes.say("בהיפרבולה", r`b^2=c^2-a^2=${W(f * f)}-${W(A2)}=${W(B2)}`);
  const [kx, ky] = flat ? [B2, -A2] : [-A2, B2];
  const whole = curveOf([kx, ky, -2 * kx * o.x, -2 * ky * o.y, kx * o.x ** 2 + ky * o.y ** 2 - A2 * B2]);
  const focus = near === "A" ? a : b;
  const side = (flat ? focus.x - o.x : focus.y - o.y) > 0 ? 1 : -1;
  const c: Curve = near && whole.kind === "hyperbola" ? { ...whole, side } : whole;
  const edge = flat ? o.x + side * A : o.y + side * A;
  notes.tell(`**המקום הגאומטרי** הוא ${near ? "ענף אחד של היפרבולה" : "היפרבולה"}${flat ? "" : ". המוקדים על ישר אנכי, ולכן היא נפתחת למעלה ולמטה"}: $${curveTex(c)}$${near ? `, רק הענף שקרוב ל-$${near}$: $${flat ? "x" : "y"}${side > 0 ? r`\ge ` : r`\le `}${W(edge)}$` : ""}.`);
  return {
    question: `מצא את המקום הגאומטרי של הנקודות שהפרש מרחקיהן מ-$A${point(a)}$ ומ-$B${point(b)}$ הוא $${W(s)}$.`,
    steps: notes.steps, figure: { curves: [{ curve: c }], points: [{ p: a, name: "A" }, { p: b, name: "B" }] },
    verified: samples(c).every((p) => { const gap = distance(p, a) - distance(p, b); return same(near === "A" ? -gap : near ? gap : Math.abs(gap), s); }),
  };
}

/** AB is seen at a right angle. */
export function locusRight(a: Pt, b: Pt): Answer {
  distinct(a, b, "A ו-B");
  const notes = new Notes();
  start(notes);
  const f = (v: Expr, k: number) => (zero(k) ? tex(v) : r`\left(${tex(shift(v, k))}\right)`);
  notes.say("הזווית $APB$ ישרה, ולכן מכפלת השיפועים היא $-1$", r`\frac{${tex(shift(Y, a.y))}}{${tex(shift(X, a.x))}}\cdot\frac{${tex(shift(Y, b.y))}}{${tex(shift(X, b.x))}}=-1`);
  notes.say("כופלים במכנה ומעבירים אגף", r`${f(X, a.x)}${f(X, b.x)}+${f(Y, a.y)}${f(Y, b.y)}=0`);
  const c = shape([1, 1, -(a.x + b.x), -(a.y + b.y), a.x * b.x + a.y * b.y], notes);
  notes.tell("הקטע $AB$ הוא קוטר של המעגל. הנקודות $A$ ו-$B$ עצמן לא שייכות למקום הגאומטרי.");
  return {
    question: `נתונות הנקודות $A${point(a)}$ ו-$B${point(b)}$. מצא את המקום הגאומטרי של הנקודות $P$ שעבורן $\\angle APB=90^{\\circ}$.`,
    steps: notes.steps, figure: { curves: [{ curve: c }], points: [{ p: a, name: "A" }, { p: b, name: "B" }], segments: [{ a, b, dashed: true }] },
    verified: samples(c).every((p) => Math.abs((p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y)) < 1e-7 * (1 + distance(a, b) ** 2)),
  };
}

/** M moves on the curve, and P divides AM so that AP : PM = k : l. */
export function locusMoving(a: Pt, given: Read, k: number, l: number): Answer {
  const c = given.curve;
  if (c.kind === "graph") throw new NoWay("כאן העקום צריך להיות ישר, מעגל, פרבולה, אליפסה או היפרבולה");
  if (!(k > 0 && l > 0)) throw new NoWay("היחס צריך להיות בין מספרים חיוביים");
  const notes = new Notes();
  start(notes);
  const [T, S] = [variable("t"), variable("s")];
  const half = same(k, l);
  notes.tell("הנקודה $M$ זזה על העקום, ולכן מסמנים אותה $M(t,s)$, והיא מקיימת את המשוואה שלו:");
  const inM = (e: Expr) => tex(substitute(substitute(e, "x", T), "y", S));
  notes.say("$M$ על העקום", `${inM(given.L)}=${inM(given.R)}`);
  const part = (v: string, m: string, k0: number) => (half ? r`${v}=\frac{${W(k0)}+${m}}{2}` : r`${v}=\frac{${W(l)}\cdot ${paren(k0)}+${W(k)}${m}}{${W(k + l)}}`);
  notes.say(half ? "$P$ היא אמצע הקטע $AM$" : `$P$ מחלקת את $AM$ ביחס $${W(k)}:${W(l)}$`, r`${part("x", "t", a.x)},\qquad ${part("y", "s", a.y)}`);
  // t = (1 + l/k)x − (l/k)a
  const [u, w] = [(k + l) / k, l / k];
  const [ex, ey] = [sum([[u, X], [-w * a.x, null]]), sum([[u, Y], [-w * a.y, null]])];
  notes.say("מבודדים את הנעלמים של $M$", r`t=${tex(ex)},\qquad s=${tex(ey)}`);
  const put = (e: Expr) => tex(substitute(substitute(substitute(substitute(e, "x", T), "y", S), "t", ex), "s", ey));
  notes.say("מציבים במשוואת העקום", `${put(given.L)}=${put(given.R)}`);
  const [A, B, C, D, E] = c.q;
  const [p, q] = [-w * a.x, -w * a.y];
  const out: Quad = [A * u * u, B * u * u, 2 * A * u * p + C * u, 2 * B * u * q + D * u, A * p * p + B * q * q + C * p + D * q + E];
  const found = shape(out.map((v) => (zero(v) ? 0 : v)) as unknown as Quad, notes);
  return {
    question: `נתונה הנקודה $A${point(a)}$, והנקודה $M$ נעה על $${given.latex}$. מצא את המקום הגאומטרי של ${half ? "אמצעי הקטעים $AM$" : `הנקודה $P$ שמחלקת את $AM$ ביחס $AP:PM=${W(k)}:${W(l)}$`}.`,
    steps: notes.steps, figure: { curves: [{ curve: c, dashed: true }, { curve: found }], points: [{ p: a, name: "A" }] },
    verified: samples(c).every((m) => on(found, pt((l * a.x + k * m.x) / (k + l), (l * a.y + k * m.y) / (k + l)))),
  };
}
