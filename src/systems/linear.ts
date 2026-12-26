import { build, factorsOf } from "../analysis/factors";
import { solveLinear, total } from "../analysis/poly";
import { derive, evaluate, variable, type Env, type Expr } from "../investigate/expr";
import { antiderivative, by, differentiate, exponent, plusAll, single, times } from "../laplace/calculus";
import { plus, tex, timeExpr, valueAt, type Term } from "../laplace/terms";
import type { Step } from "../linalg/answers";
import { fraction, gcd, Notes, NoWay } from "../steps/common";
import { charTex, columnTex, eigenOf, eigenTex, kindOf, kindText, matrixTex, write } from "./classify";
import type { Linear } from "./read";

/** X' = AX + F(t) for two functions: by eigenvalues, or by eliminating one of them. */
export type Way = "eigen" | "elimination";
export const WAYS: Record<Way, string> = { eigen: "ערכים עצמיים", elimination: "חילוץ והצבה" };
export interface Answer {
  question: string;
  steps: Step[];
  verified: boolean;
  note?: string;
  /** x(t) and y(t), with C_1 and C_2 when there are no conditions. */
  x: Expr;
  y: Expr;
}
type V2 = [number, number];
type F2 = [Term[], Term[]];
const n = write;
const C = [variable("C_1"), variable("C_2")];
const col = (v: readonly number[]) => columnTex(v.map(n));
const fcol = (f: readonly (readonly Term[])[]) => columnTex(f.map((t) => tex(timeExpr(t))));
/** c·x + d·y, with the signs of a sum. */
const combo = (parts: readonly (readonly [number, string])[]) => {
  const list = parts.filter(([c]) => Math.abs(c) > 1e-12).map(([c, name]) => (name ? (c === 1 ? name : c === -1 ? `-${name}` : `${n(c)}${name}`) : n(c)));
  return list.length ? plus(list) : "0";
};
export const systemTex = ({ A, F }: Linear) => {
  const line = (i: 0 | 1) => {
    const own = combo([[A[i][0], "x"], [A[i][1], "y"]]);
    const f = F[i].length ? tex(timeExpr(F[i])) : "";
    return !f ? own : own === "0" ? f : plus([own, f]);
  };
  return `\\begin{cases}x'=${line(0)}\\\\y'=${line(1)}\\end{cases}`;
};
/** Whole numbers without a common factor, when that is possible, and the first one positive. */
function nice(v: number[]): number[] {
  const parts = v.map((c) => fraction(c, 200));
  let out = v;
  if (parts.every((p) => p)) {
    const q = (parts as [number, number][]).reduce((m, [, d]) => (m * d) / gcd(m, d), 1);
    const w = (parts as [number, number][]).map(([a, d]) => (a * q) / d);
    const g = w.reduce(gcd, 0) || 1;
    out = w.map((c) => c / g);
  }
  return (out.find((c) => Math.abs(c) > 1e-12) ?? 1) < 0 ? out.map((c) => -c || 0) : out.map((c) => c || 0);
}
/** C·f, as one product. */
function withLetter(letter: Expr, f: readonly Term[]): Expr | null {
  if (!f.length) return null;
  const { c, items } = factorsOf(timeExpr(f));
  return build(c, [{ base: letter, power: 1 }, ...items]);
}
/** C₁φ₁ + C₂φ₂ + the particular solution. */
const partsOf = (phi: readonly (readonly Term[])[], own: readonly Term[]) => [...phi.map((f, i) => withLetter(C[i], f)).filter((e) => e !== null), ...(own.length ? [timeExpr(own)] : [])];
const generalOf = (phi: readonly (readonly Term[])[], own: readonly Term[]) => total(partsOf(phi, own));
/** The same, always with C₁ first. */
const generalTex = (phi: readonly (readonly Term[])[], own: readonly Term[]) => {
  const parts = partsOf(phi, own).map(tex);
  return parts.length ? plus(parts) : "0";
};
const both = (x: string, y: string) => `\\begin{cases}x(t)=${x}\\\\y(t)=${y}\\end{cases}`;

/** The row of M that isn't zero. */
const rowOf = (M: readonly (readonly number[])[]) => (M[0].some((c) => Math.abs(c) > 1e-10) ? M[0] : M[1]);

// ---------- by eigenvalues ----------

/** Two independent solutions of X' = AX, with the steps. */
function fundamental({ A }: Linear, notes: Notes): [F2, F2] {
  const E = eigenOf(A);
  const [[a, b], [c, d]] = A;
  const minus = (l: number) => [[a - l, b], [c, d - l]];
  const cell = (v: number) => (v === 0 ? "-\\lambda" : `${n(v)}-\\lambda`);
  notes.say("המשוואה האופיינית", `\\det(A-\\lambda I)=\\begin{vmatrix}${cell(a)}&${n(b)}\\\\${n(c)}&${cell(d)}\\end{vmatrix}=${charTex(E)}=0`);
  notes.say("הערכים העצמיים", eigenTex(E));
  const eigenvector = (l: number): V2 => {
    const [p, q] = rowOf(minus(l));
    return nice([q, -p]) as V2;
  };
  const show = (l: number, name: string, v: V2) => {
    const M = minus(l);
    notes.aside(`הווקטור העצמי של $\\lambda=${n(l)}$: פותרים $(A-\\lambda I)\\underline{v}=\\underline{0}$`, `${matrixTex(M)}${name}=\\underline{0}\\ \\Rightarrow\\ ${combo([[rowOf(M)[0], "v_1"], [rowOf(M)[1], "v_2"]])}=0\\ \\Rightarrow\\ ${name}=${col(v)}`);
  };
  const phi = (v: V2, t: readonly Term[]): F2 => [by(v[0], t), by(v[1], t)];
  if (E.complex) {
    const [al, be] = [E.l1, E.l2];
    // (b, λ − a), and both parts over their common factor
    const [p0, p1, q1] = nice([b, al - a, be]);
    const [p, q]: [V2, V2] = [[p0, p1], [0, q1]];
    const l = `${al ? n(al) : ""}${al ? "+" : ""}${be === 1 ? "i" : `${n(be)}i`}`;
    const im = Math.abs(q1) === 1 ? "i" : `${n(Math.abs(q1))}i`;
    const second = p1 === 0 ? `${q1 < 0 ? "-" : ""}${im}` : `${n(p1)}${q1 < 0 ? "-" : "+"}${im}`;
    notes.aside(`הווקטור העצמי של $\\lambda=${l}$, מהשורה הראשונה: $(${n(a)}-\\lambda)v_1${b < 0 ? "-" : "+"}${Math.abs(b) === 1 ? "" : n(Math.abs(b))}v_2=0$`, `\\underline{v}=${columnTex([n(p0), second])}=${col(p)}+i${col(q)}`);
    const e = al ? `${tex(timeExpr(exponent(al)))}` : "";
    const real = (a: number): [F2, F2] => {
      const [ct, st]: Term[][] = [[{ c: 1, k: 0, a, b: be, w: "cos" }], [{ c: 1, k: 0, a, b: be, w: "sin" }]];
      return [
        [by(p[0], ct), plusAll(by(p[1], ct), by(-q[1], st))],
        [by(p[0], st), plusAll(by(p[1], st), by(q[1], ct))],
      ];
    };
    const [one, two] = real(0);
    notes.aside("החלק הממשי והחלק המדומה של $e^{\\lambda t}\\underline{v}$ הם שני פתרונות ממשיים", `\\underline{x}_1=${e}${fcol(one)},\\quad \\underline{x}_2=${e}${fcol(two)}`);
    return real(al);
  }
  if (E.disc > 0) {
    const [v1, v2] = [eigenvector(E.l1), eigenvector(E.l2)];
    show(E.l1, "\\underline{v}_1", v1);
    show(E.l2, "\\underline{v}_2", v2);
    return [phi(v1, exponent(E.l1)), phi(v2, exponent(E.l2))];
  }
  const l = E.l1;
  if (minus(l).flat().every((v) => Math.abs(v) < 1e-10)) {
    notes.tell(`$A=${n(l)}I$, ולכן כל וקטור הוא וקטור עצמי. בוחרים את הבסיס הסטנדרטי.`);
    return [phi([1, 0], exponent(l)), phi([0, 1], exponent(l))];
  }
  const v = eigenvector(l);
  show(l, "\\underline{v}", v);
  // (A − λI)w = v, with one coordinate 0
  const M = minus(l);
  const i = M[0].some((x) => Math.abs(x) > 1e-10) ? 0 : 1;
  const [p, q] = M[i];
  const options = [p ? [v[i] / p, 0] : null, q ? [0, v[i] / q] : null].filter((w): w is V2 => !!w);
  const w = options.sort((x, y) => Number(!x.every(Number.isInteger)) - Number(!y.every(Number.isInteger)))[0];
  notes.aside("יש רק וקטור עצמי אחד. מוצאים וקטור מוכלל $\\underline{w}$ שמקיים $(A-\\lambda I)\\underline{w}=\\underline{v}$", `${matrixTex(M)}\\underline{w}=${col(v)}\\ \\Rightarrow\\ \\underline{w}=${col(w)}`);
  const e = l ? tex(timeExpr(exponent(l))) : "";
  notes.aside("שני הפתרונות", `\\underline{x}_1=${e}${col(v)},\\quad \\underline{x}_2=${e}\\left(t${col(v)}+${col(w)}\\right)`);
  const t: Term[] = [{ c: 1, k: 1, a: l, b: 0, w: "" }];
  return [phi(v, exponent(l)), [0, 1].map((j) => plusAll(by(v[j], t), by(w[j], exponent(l)))) as F2];
}

/** One solution of X' = AX + F. */
function particular({ A, F }: Linear, [p, q]: [F2, F2], notes: Notes): F2 {
  const all = F.flat();
  const { a } = all[0];
  const alone = all.every((t) => t.k === 0 && !t.w && Math.abs(t.a - a) < 1e-12);
  const c = alone ? solveLinear([[A[0][0] - a, A[0][1]], [A[1][0], A[1][1] - a]], F.map((f) => -f.reduce((s, t) => s + t.c, 0))) : null;
  if (c && c.every((v) => Math.abs(v) < 1e8)) {
    const f = F.map((t) => t.reduce((s, x) => s + x.c, 0));
    if (a === 0) notes.aside("החלק החופשי קבוע, ולכן מחפשים פתרון פרטי קבוע: $\\underline{0}=A\\underline{k}+\\underline{F}$", `${matrixTex(A)}\\underline{k}=${col(f.map((x) => -x))}\\ \\Rightarrow\\ \\underline{x}_p=\\underline{k}=${col(c)}`);
    else {
      const e = tex(timeExpr(exponent(a)));
      notes.aside(`מנחשים $\\underline{x}_p=${e}\\,\\underline{k}$. ההצבה נותנת $(A-${a < 0 ? `(${n(a)})` : a === 1 ? "" : n(a)}I)\\underline{k}=-\\underline{f}$`, `${matrixTex([[A[0][0] - a, A[0][1]], [A[1][0], A[1][1] - a]])}\\underline{k}=${col(f.map((x) => -x))}\\ \\Rightarrow\\ \\underline{x}_p=${e}${col(c)}`);
    }
    return [exponent(a, c[0]), exponent(a, c[1])];
  }
  // variation of parameters
  const W = single(plusAll(times(p[0], q[1]), by(-1, times(q[0], p[1]))));
  const over: Term[] = [{ ...W, c: 1 / W.c, a: -W.a || 0 }];
  if (W.k || W.w) throw new NoWay("הכלי לא מצליח להפוך את המטריצה היסודית");
  const grid = (rows: Term[][][]) => `\\begin{pmatrix}${rows.map((r) => r.map((f) => tex(timeExpr(f))).join("&")).join("\\\\")}\\end{pmatrix}`;
  notes.aside("וריאציית הפרמטרים: המטריצה היסודית, שהעמודות שלה הן שני הפתרונות", `\\Phi=${grid([[p[0], q[0]], [p[1], q[1]]])},\\quad\\det\\Phi=${tex(timeExpr([W]))}`);
  const inverse = [[times(q[1], over), by(-1, times(q[0], over))], [by(-1, times(p[1], over)), times(p[0], over)]];
  notes.aside("המטריצה ההפוכה", `\\Phi^{-1}=${grid(inverse)}`);
  const du = inverse.map((r) => plusAll(times(r[0], F[0]), times(r[1], F[1])));
  notes.aside("מחפשים $\\underline{x}_p=\\Phi\\underline{u}$, ואז $\\underline{u}'=\\Phi^{-1}\\underline{F}$", `\\underline{u}'=${fcol(du)}`);
  const u = du.map(antiderivative);
  notes.aside("אינטגרל של כל רכיב", `\\underline{u}=${fcol(u)}`);
  const own: F2 = [plusAll(times(p[0], u[0]), times(q[0], u[1])), plusAll(times(p[1], u[0]), times(q[1], u[1]))];
  notes.aside("הפתרון הפרטי", `\\underline{x}_p=\\Phi\\underline{u}=${fcol(own)}`);
  return own;
}

// ---------- by elimination ----------

const LETTERS = ["A", "B", "D", "E", "G", "H", "K", "M"];
/** A solution of Σ cᵢu⁽ⁱ⁾ = h, by guessing its form. */
function guessed(ops: readonly number[], h: readonly Term[], name: string, notes: Notes): Term[] {
  if (!h.length) return [];
  const apply = (f: readonly Term[]) => {
    let d = [...f];
    return plusAll(...ops.map((c, i) => {
      if (i) d = differentiate(d);
      return by(c, d);
    }));
  };
  const groups: { a: number; b: number; k: number }[] = [];
  for (const t of h) {
    const g = groups.find((x) => Math.abs(x.a - t.a) < 1e-9 && Math.abs(x.b - t.b) < 1e-9);
    if (g) g.k = Math.max(g.k, t.k);
    else groups.push({ a: t.a, b: t.b, k: t.k });
  }
  const unknown = groups.flatMap(({ a, b, k }) => {
    const waves: Term["w"][] = b ? ["cos", "sin"] : [""];
    const goals = waves.flatMap((w) => Array.from({ length: k + 1 }, (_, i): Term => ({ c: 1, k: k - i, a, b, w })));
    // multiplied by t as long as it solves the homogeneous equation
    let s = 0;
    while (s < 3 && !apply([{ c: 1, k: s, a, b, w: waves[0] }]).length) s++;
    return goals.map((goal) => ({ goal, trial: { ...goal, k: goal.k + s } }));
  });
  if (unknown.length > LETTERS.length) throw new NoWay("הניחוש כאן ארוך מדי. אפשר לפתור בערכים עצמיים");
  const like = (p: Term, q: Term) => p.k === q.k && p.w === q.w && Math.abs(p.a - q.a) < 1e-9 && Math.abs(p.b - q.b) < 1e-9;
  const images = unknown.map((u) => apply([u.trial]));
  const m = unknown.map(({ goal }) => images.map((f) => f.find((t) => like(t, goal))?.c ?? 0));
  const c = solveLinear(m, unknown.map(({ goal }) => h.find((t) => like(t, goal))?.c ?? 0));
  if (!c) throw new NoWay("הניחוש לא הצליח. אפשר לפתור בערכים עצמיים");
  const form = total(unknown.map((u, i) => withLetter(variable(LETTERS[i]), [u.trial])!));
  notes.aside("מנחשים פתרון פרטי לפי אגף ימין, מציבים ומשווים מקדמים", `${name}_p=${tex(form)}\\ \\Rightarrow\\ ${c.map((v, i) => `${LETTERS[i]}=${n(v)}`).join(",\\ ")}`);
  const own = plusAll(unknown.map((u, i) => ({ ...u.trial, c: Math.abs(c[i]) < 1e-11 ? 0 : c[i] })));
  notes.aside("הפתרון הפרטי", `${name}_p=${tex(timeExpr(own))}`);
  return own;
}
function byElimination(s: Linear, notes: Notes): { phi: [F2, F2]; own: F2 } {
  const { A, F } = s;
  const [[a, b], [c, d]] = A;
  if (!b && !c) {
    notes.tell("המשוואות נפרדות זו מזו, ולכן פותרים כל אחת לחוד.");
    const own = ([[a, F[0], "x", "C_1"], [d, F[1], "y", "C_2"]] as const).map(([k, f, name, letter]) => {
      notes.aside(`הפתרון ההומוגני של $${name}'=${combo([[k, name]])}$`, `${name}_h=${letter}${k ? tex(timeExpr(exponent(k))) : ""}`);
      return guessed([-k, 1], f, name, notes);
    }) as F2;
    return { phi: [[exponent(a), []], [[], exponent(d)]], own };
  }
  // the function that stays, and the one that is isolated
  const swap = !b;
  const [u, v] = swap ? ["y", "x"] : ["x", "y"];
  const [k, m, l, f, g] = swap ? [d, c, a, F[1], F[0]] : [a, b, d, F[0], F[1]];
  // u' = k u + m v + f
  const side = plusAll(by(-1, f));
  const free = side.length ? tex(timeExpr(side)) : "";
  const inside = plus([combo([[1, `${u}'`], [-k, u]]), ...(free ? [free] : [])]);
  const inner = /[+-]/.test(inside.slice(1)) ? `\\left(${inside}\\right)` : inside;
  notes.aside(`מבודדים את $${v}$ מהמשוואה ${swap ? "השנייה" : "הראשונה"}`, `${v}=${m === 1 ? inside : m === -1 ? `-${inner}` : `${n(1 / m)}${inner}`}`);
  const E = eigenOf(A);
  const h = plusAll(differentiate(f), by(-l, f), by(m, g));
  const eq = `${combo([[1, `${u}''`], [-E.tr, `${u}'`], [E.det, u]])}=${tex(timeExpr(h))}`;
  notes.aside(`גוזרים את המשוואה ${swap ? "השנייה" : "הראשונה"}, מציבים את $${v}'$ ואת $${v}$, ומקבלים משוואה מסדר שני ב-$${u}$ בלבד`, eq);
  notes.aside("המשוואה האופיינית", `${charTex(E, "r")}=0\\ \\Rightarrow\\ ${eigenTex(E).replace(/\\lambda/g, " r")}`);
  const basis: [Term[], Term[]] = E.complex
    ? [[{ c: 1, k: 0, a: E.l1, b: E.l2, w: "cos" }], [{ c: 1, k: 0, a: E.l1, b: E.l2, w: "sin" }]]
    : E.disc > 0 ? [exponent(E.l1), exponent(E.l2)] : [exponent(E.l1), [{ c: 1, k: 1, a: E.l1, b: 0, w: "" }]];
  notes.aside("הפתרון ההומוגני", `${u}_h=${generalTex(basis, [])}`);
  const up = guessed([E.det, -E.tr, 1], h, u, notes);
  const other = (w: readonly Term[], own: readonly Term[]) => by(1 / m, plusAll(differentiate(w), by(-k, w), by(-1, own)));
  if (up.length) notes.aside("ביחד", `${u}=${generalTex(basis, up)}`);
  const vs = basis.map((w) => other(w, []));
  const vp = other(up, f);
  notes.aside(`מציבים ב-$${v}$ שבודדנו`, `${v}=${generalTex(vs, vp)}`);
  const pair = (p: Term[], q: Term[]): F2 => (swap ? [q, p] : [p, q]);
  return { phi: [pair(basis[0], vs[0]), pair(basis[1], vs[1])], own: pair(up, vp) };
}

export function solveLinearSystem(s: Linear, way: Way): Answer {
  const notes = new Notes();
  const forced = s.F.some((f) => f.length);
  const question = `פתרו את המערכת $${systemTex(s)}$${s.start ? ` כאשר $x(0)=${n(s.start[0])},\\ y(0)=${n(s.start[1])}$` : ""}.`;
  let phi: [F2, F2];
  let own: F2 = [[], []];
  if (way === "eigen") {
    notes.say("כותבים בצורה מטריציונית", `\\underline{x}'=${matrixTex(s.A)}\\underline{x}${forced ? `+${fcol(s.F)}` : ""}`);
    phi = fundamental(s, notes);
    const E = eigenOf(s.A);
    if (E.disc > 0) {
      const vectors = phi.map((f) => f.map((t) => t[0]?.c ?? 0));
      const e = (l: number) => (l ? `${tex(timeExpr(exponent(l)))}` : "");
      notes.aside(forced ? "הפתרון ההומוגני" : "הפתרון הכללי", `\\underline{x}${forced ? "_h" : ""}=C_1${e(E.l1)}${col(vectors[0])}+C_2${e(E.l2)}${col(vectors[1])}`);
    } else notes.aside(forced ? "הפתרון ההומוגני" : "הפתרון הכללי", `\\underline{x}${forced ? "_h" : ""}=C_1\\underline{x}_1+C_2\\underline{x}_2`);
    if (forced) own = particular(s, phi, notes);
  } else ({ phi, own } = byElimination(s, notes));
  const general = [0, 1].map((i) => generalOf([phi[0][i], phi[1][i]], own[i])) as [Expr, Expr];
  notes.say("לפי רכיבים", both(generalTex([phi[0][0], phi[1][0]], own[0]), generalTex([phi[0][1], phi[1][1]], own[1])));
  let [x, y] = general;
  if (s.start) {
    const m = [0, 1].map((i) => [valueAt(phi[0][i], 0), valueAt(phi[1][i], 0)]);
    const p = [0, 1].map((i) => valueAt(own[i], 0));
    const c = solveLinear(m, [s.start[0] - p[0], s.start[1] - p[1]]);
    if (!c) throw new NoWay("לא הצלחתי למצוא את הקבועים מתנאי ההתחלה");
    const line = (i: 0 | 1) => {
      const own0 = Math.abs(p[i]) > 1e-12 ? [[p[i], ""] as const] : [];
      return `${combo([[m[i][0], "C_1"], [m[i][1], "C_2"], ...own0])}=${n(s.start![i])}`;
    };
    notes.aside("מציבים $t=0$ בתנאי ההתחלה", `\\begin{cases}${line(0)}\\\\${line(1)}\\end{cases}\\ \\Rightarrow\\ C_1=${n(c[0])},\\ C_2=${n(c[1])}`);
    [x, y] = [0, 1].map((i) => timeExpr(plusAll(by(c[0], phi[0][i]), by(c[1], phi[1][i]), own[i]))) as [Expr, Expr];
    notes.say("הפתרון", both(tex(x), tex(y)));
  }
  const kind = kindOf(s.A);
  if (!forced || s.F.flat().every((t) => !t.k && !t.w && !t.a)) notes.tell(`**${forced ? "שיווי המשקל" : "הראשית"}:** ${kindText(kind)}.`);
  return { question, steps: notes.steps, verified: fits(s, x, y), x, y };
}
/** x and y in the equations and in the conditions, by numbers. */
function fits({ A, F, start }: Linear, x: Expr, y: Expr): boolean {
  const near = (p: number, q: number, size: number) => Math.abs(p - q) < 1e-6 * (1 + size);
  const put = (e: Expr, env: Env) => evaluate(e, env);
  const d = [x, y].map((e) => derive(e, "t"));
  for (const [c1, c2] of [[1.3, -0.7], [-0.4, 2.1]]) for (const t of [0.15, 0.8, 1.6]) {
    const env = { t, C_1: c1, C_2: c2 };
    const [X, Y] = [put(x, env), put(y, env)];
    for (const i of [0, 1] as const) {
      const parts = [A[i][0] * X, A[i][1] * Y, valueAt(F[i], t)];
      if (!near(put(d[i], env), parts.reduce((s, v) => s + v, 0), parts.reduce((s, v) => s + Math.abs(v), 0))) return false;
    }
  }
  return !start || [x, y].every((e, i) => near(put(e, { t: 0 }), start[i], Math.abs(start[i])));
}
