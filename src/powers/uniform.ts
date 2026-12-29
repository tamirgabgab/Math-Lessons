import { limitOf } from "../analysis/asymptotic";
import { analyseSeries } from "../analysis/series";
import { factorsOf, build, tidy } from "../analysis/factors";
import { constant, fromPoly, solveLinear, toRational } from "../analysis/poly";
import { Engine } from "../both/tidy";
import { desmosNumber, type GraphSeed } from "../graph/seed";
import { bin, call, derive, evaluate, isConstant, num, parseExpr, substitute, toLatex, variable, type Expr } from "../investigate/expr";
import { tidy as shortest } from "../multi/common";
import { close, fraction, Notes, NoWay, tex } from "../steps/common";
import { N, type Answer } from "./domain";
import { inX } from "./sum";
import { readSum } from "./term";

/** Does Σuₙ(x) converge uniformly on an interval: Weierstrass' M-test, and what can be said when it doesn't decide. */
const r = String.raw;
export interface Range { a: number; b: number; left: boolean; right: boolean }
const paren = (t: string) => (/^\{?-/.test(t) ? `\\left(${t}\\right)` : t);

/** [0, 1], (−1, 1), [0, ∞) or R. */
export function readRange(text: string): Range {
  const t = text.replace(/\\left|\\right|\\,|\s/g, "").replace(/−/g, "-").replace(/∞|\\infty/g, "inf");
  if (/^(R|ℝ|\\R|\\mathbb\{?R\}?|\\Reals)$/.test(t)) return { a: -Infinity, b: Infinity, left: false, right: false };
  const m = /^([[(])(.+),(.+)([\])])$/.exec(t);
  if (!m) throw new NoWay("כתבו קטע, למשל $[0,1]$, $[0,\\infty)$ או $\\mathbb R$");
  const value = (s: string) => {
    if (/^\+?inf$/.test(s)) return Infinity;
    if (s === "-inf") return -Infinity;
    const e = parseExpr(s.replace(/\\pi|π/g, "pi").replace(/\\frac\{(.+?)\}\{(.+?)\}/g, "($1)/($2)"));
    const v = evaluate(e, {});
    if (!Number.isFinite(v)) throw new NoWay("קצות הקטע צריכים להיות מספרים");
    return v;
  };
  const [a, b] = [value(m[2]), value(m[3])];
  if (!(a < b)) throw new NoWay("הקצה הימני צריך להיות גדול מהשמאלי");
  return { a, b, left: m[1] === "[" && Number.isFinite(a), right: m[4] === "]" && Number.isFinite(b) };
}
export const rangeTex = (I: Range) => (I.a === -Infinity && I.b === Infinity ? r`\mathbb{R}` : `${I.left ? "\\left[" : "\\left("}${I.a === -Infinity ? "-\\infty" : N(I.a)},${I.b === Infinity ? "\\infty" : N(I.b)}${I.right ? "\\right]" : "\\right)"}`);

const abs = (e: Expr): Expr => (e.t === "call" && e.fn === "abs" ? e : call("abs", e));
/** Points of the interval, thicker near the ends and near 0. */
export function points(I: Range): number[] {
  const out = new Set<number>();
  const [a, b] = [Number.isFinite(I.a) ? I.a : -Infinity, Number.isFinite(I.b) ? I.b : Infinity];
  const put = (x: number) => { if (x > a && x < b) out.add(x); };
  for (let i = 1; i < 400; i++) {
    if (Number.isFinite(a) && Number.isFinite(b)) put(a + ((b - a) * i) / 400);
    const e = 10 ** (-7 + (i / 400) * 12);
    for (const s of [1, -1]) { put(s * e); if (Number.isFinite(a)) put(a + e); if (Number.isFinite(b)) put(b - e); }
  }
  put(0);
  if (I.left) out.add(a);
  if (I.right) out.add(b);
  return [...out].sort((x, y) => x - y);
}
/** Where |u| is greatest on the interval, and how much. */
export function top(u: (x: number) => number, xs: readonly number[]): { x: number; y: number } {
  const g = (x: number) => { const y = Math.abs(u(x)); return Number.isFinite(y) ? y : -1; };
  let at = 0;
  let best = -1;
  xs.forEach((x, i) => { const y = g(x); if (y > best * (1 + 1e-13)) { best = y; at = i; } });
  let [lo, hi] = [xs[Math.max(0, at - 1)], xs[Math.min(xs.length - 1, at + 1)]];
  for (let i = 0; i < 90; i++) { const [p, q] = [lo + (hi - lo) * 0.382, lo + (hi - lo) * 0.618]; if (g(p) >= g(q)) hi = q; else lo = p; }
  const mid = (lo + hi) / 2;
  if (g(0) >= Math.max(best, g(mid)) * (1 - 1e-12) && xs.includes(0)) return { x: 0, y: g(0) };
  if (g(mid) > best * (1 + 1e-12)) return { x: mid, y: g(mid) };
  return { x: xs[at], y: best };
}
/** The place of the maximum as a formula in n: 1/n, √n, n/(n + 1). */
function placeOf(at: (n: number) => number): Expr | null {
  const ns = [6, 11, 20];
  const xs = ns.map(at);
  const n = variable("n");
  if (xs.every((x) => x === 0)) return num(0);
  const fits = (e: Expr) => ns.every((k, i) => Math.abs(evaluate(e, { n: k }) - xs[i]) < 2e-5 * (Math.abs(xs[i]) + 1e-9));
  for (const p of [0, -1, -0.5, 1, 0.5, -2, 2, -1.5, 1.5, -2.5, -3, -1 / 3, 1 / 3]) {
    const c = xs[1] / 11 ** p;
    if (Math.abs(xs[0] / 6 ** p - c) > 1e-4 * Math.abs(c)) continue;
    // the place is known only roughly, so a simple number is looked for
    for (const d of [1, 2, 3, 4, 5, 6]) for (const q of [1, 0.5]) {
      const w = Math.sign(c) * Math.abs(c) ** (1 / q);
      const k = Math.round(w * d) / d;
      if (!k || Math.abs(k - w) > 1e-4 * Math.abs(w)) continue;
      const m = Math.sign(k) * Math.abs(k) ** q;
      const power = Math.abs(p);
      const np = power === 0 ? num(1) : power === 1 ? n : power === 0.5 ? call("sqrt", n) : bin("^", n, constant(power));
      const e = p === 0 ? constant(m) : p > 0 ? (m === 1 ? np : bin("*", constant(m), np)) : Number.isInteger(1 / m) ? bin("/", num(Math.sign(m)), Math.abs(1 / m) === 1 ? np : bin("*", num(Math.abs(1 / m)), np)) : bin("/", constant(m), np);
      if (fits(e)) return e;
    }
  }
  // xᵠ = (αn + β)/(n + γ): n/(n + 1), or 1/√(n − 1)
  for (const q of [1, 2]) {
    const w = xs.map((x) => x ** q);
    const row = solveLinear(ns.map((k, i) => [k, 1, -w[i]]), ns.map((k, i) => k * w[i]));
    if (!row) continue;
    const [a, b, g] = row.map((x) => Math.round(x * 6) / 6);
    if (row.some((x, i) => Math.abs(x - [a, b, g][i]) > 2e-3)) continue;
    const e = bin("/", fromPoly([b, a], "n"), fromPoly([g, 1], "n"));
    const out = q === 1 ? e : a === 0 && b === 1 ? bin("/", num(1), call("sqrt", fromPoly([g, 1], "n"))) : call("sqrt", e);
    if (fits(out) && Math.abs(evaluate(out, { n: 31 }) - at(31)) < 2e-5 * at(31)) return out;
  }
  return null;
}
/** A simple form of M(n): C·nᵖ, when it's exactly that. */
function simpleBound(M: Expr, from: number): Expr {
  const at = (k: number) => evaluate(M, { n: k });
  const p = Math.log(at(32) / at(8)) / Math.log(4);
  const q = Math.round(p * 2) / 2;
  const C = at(8) / 8 ** q;
  if (Math.abs(p - q) < 1e-9 && [from + 3, 17, 40].every((k) => close(at(k) / k ** q, C))) {
    const n = variable("n");
    const power = q === 0 ? num(1) : Math.abs(q) === 1 ? n : Math.abs(q) === 0.5 ? call("sqrt", n) : bin("^", n, constant(Math.abs(q)));
    // 4/e², which isn't among the known constants
    const e = [1, 2, 3, 4].map((k) => ({ k, f: fraction(C * Math.E ** k, 60) })).find((x) => x.f);
    const c = !fraction(C) && e ? bin("/", num(e.f![0]), product([num(e.f![1]), e.k === 1 ? { t: "const", name: "e" } : bin("^", { t: "const", name: "e" }, num(e.k))])) : constant(C);
    if (q === 0) return c;
    if (q > 0) return product([c, power]);
    return c.t === "bin" && c.op === "/" ? bin("/", c.a, product([c.b, power])) : bin("/", c, power);
  }
  const { c, items } = factorsOf(M);
  const e = build(c, items);
  return [3, 7].every((k) => close(evaluate(e, { n: from + k }), at(from + k))) ? e : M;
}
const product = (l: Expr[]) => { const x = l.filter((y) => !(y.t === "num" && y.v === 1)); return x.length ? x.reduce((a, b) => bin("*", a, b)) : num(1); };
/** 1ⁿ is 1, x^{2−1} is x and ln e is 1. */
function fold(e: Expr): Expr {
  if (e.t === "neg") { const a = fold(e.a); return a.t === "num" ? num(-a.v) : { t: "neg", a }; }
  if (e.t === "call") { const args = e.args.map(fold); return e.fn === "ln" && args[0].t === "const" && args[0].name === "e" ? num(1) : call(e.fn, ...args); }
  if (e.t !== "bin") return e;
  const [a, b] = [fold(e.a), fold(e.b)];
  if (a.t === "num" && b.t === "num" && e.op !== "/" && Number.isInteger(a.v) && Number.isInteger(b.v) && (e.op !== "^" || b.v >= 0)) return num(evaluate(bin(e.op, a, b), {}));
  if (e.op === "^" && ((a.t === "num" && a.v === 1) || (b.t === "num" && b.v === 1))) return a;
  if (e.op === "*" && [a, b].some((x) => x.t === "num" && x.v === 1)) return a.t === "num" && a.v === 1 ? b : a;
  return bin(e.op, a, b);
}
/** 1 − n/(n + 1) is 1/(n + 1), and (1/√A)² is 1/A, inside a longer expression. */
function neat(e0: Expr): Expr {
  const e = fold(e0);
  if (e.t === "neg") return { t: "neg", a: neat(e.a) };
  if (e.t === "call") return call(e.fn, ...e.args.map(neat));
  if (e.t !== "bin") return e;
  const [a, b] = [neat(e.a), neat(e.b)];
  if (e.op === "^" && b.t === "num" && b.v === 2) {
    if (a.t === "call" && a.fn === "sqrt") return a.args[0];
    if (a.t === "bin" && a.op === "/" && a.a.t === "num" && a.a.v === 1 && a.b.t === "call" && a.b.fn === "sqrt") return bin("/", num(1), a.b.args[0]);
  }
  const f = e.op === "+" || e.op === "-" ? toRational(bin(e.op, a, b), "n") : null;
  if (f && f[1].length > 1 && f[0].length <= 3) { const top = fromPoly(f[0], "n"); return top.t === "num" && top.v === 0 ? num(0) : bin("/", top, fromPoly(f[1], "n")); }
  return bin(e.op, a, b);
}
const sumText = (e: Expr, from: number) => { const t = tex(e); return `\\sum_{n=${from}}^{\\infty}${paren(t)}`; };

/** (−1)ⁿ in front, as cos(πn) or as a power. */
const alternates = (u: Expr, from: number, xs: readonly number[]) => xs.every((x) => { for (let n = from + 1; n < from + 7; n++) { const [a, b] = [evaluate(u, { n, x }), evaluate(u, { n: n + 1, x })]; if (a * b > 1e-300) return false; } return true; });
/** The sum at a point, and null when it isn't settled. A slow sum is carried on by the ratio of its last steps. */
function partial(u: Expr, from: number, x: number, count: number): number | null {
  let s = 0;
  const marks: number[] = [];
  for (let n = from; n < from + count; n++) {
    const t = evaluate(u, { n, x });
    if (!Number.isFinite(t)) return null;
    s += t;
    if (n > from + 40 && Math.abs(t) < 1e-13 * (1 + Math.abs(s))) return s;
    if ([count / 4, count / 2, count].includes(n - from + 1)) marks.push(s);
  }
  const [a, b, c] = marks;
  const q = (c - b) / (b - a);
  return q > 0 && q < 0.6 ? c + ((c - b) * q) / (1 - q) : Math.abs(c - b) < 1e-7 ? c : null;
}
/** Where S jumps: [S(p), the limit], and null when it doesn't or when it isn't clear. */
function jump(u: Expr, from: number, p: number, way: number): [number, number] | null {
  const here = partial(u, from, p, 4000);
  const near = [0.08, 0.04, 0.02].map((h) => partial(u, from, p + way * h, 40000));
  if (here === null || near.some((x) => x === null)) return null;
  const [a, b, c] = near as number[];
  const [d, e] = [b - a, c - b];
  if (Math.abs(e) > 0.7 * Math.abs(d) + 1e-9) return null;
  const L = Math.abs(d - e) < 1e-12 ? c : c + (e * e) / (d - e);
  return Math.abs(L - here) > 0.05 && Math.abs(c - L) < 0.2 * Math.abs(L - here) ? [here, L] : null;
}

export interface UniformAnswer extends Answer { verdict: "uniform" | "not" | "pointless" | "unknown"; seed: GraphSeed }
export function uniform(latex: string, start: number, I: Range): UniformAnswer {
  const { e: u, from } = readSum(latex, start);
  if (isConstant(u, "x")) throw new NoWay("באיבר הכללי צריך להופיע $x$");
  if (isConstant(u, "n")) throw new NoWay("באיבר הכללי צריך להופיע $n$");
  const n = new Notes();
  const xs = points(I);
  if (xs.some((x) => !Number.isFinite(evaluate(u, { n: from + 2, x })))) throw new NoWay("האיבר הכללי לא מוגדר בכל הקטע");
  const where = rangeTex(I);
  const S = sumText(u, from);
  const question = `האם הטור $${S}$ מתכנס במידה שווה ב-$${where}$?`;
  const seed = picture(u, from, I);
  const done = (verdict: UniformAnswer["verdict"], answer: string, verified = true): UniformAnswer => { n.tell(`**${verdict === "uniform" ? "מסקנה: הטור מתכנס במידה שווה בקטע." : verdict === "not" ? "מסקנה: הטור לא מתכנס במידה שווה בקטע." : verdict === "pointless" ? "מסקנה: הטור לא מתכנס בכל הקטע, ולכן אין מה לשאול על התכנסות במידה שווה." : "לא הוכרע, בדוק ידנית."}**`); return { question, steps: n.steps, answer, verified, verdict, seed }; };

  // ---- a bound that doesn't depend on x
  const { c, items } = factorsOf(u);
  const bounded = items.filter((i) => i.power > 0 && i.base.t === "call" && (i.base.fn === "sin" || i.base.fn === "cos" || i.base.fn === "atan") && !isConstant(i.base, "x"));
  const sign = items.filter((i) => i.base.t === "bin" && i.base.op === "^" && i.base.a.t === "num" && i.base.a.v === -1);
  const rest = items.filter((i) => !bounded.includes(i) && !sign.includes(i));
  const arcs = bounded.filter((i) => i.base.t === "call" && i.base.fn === "atan").reduce((k, i) => k + i.power, 0);
  const size = build(Math.abs(c) * (Math.PI / 2) ** arcs, rest);
  const bounds = bounded.map((b) => `\\left|${tex(b.base)}\\right|\\le${b.base.t === "call" && b.base.fn === "atan" ? r`\frac{\pi}{2}` : "1"}`).join(",\\ ");
  let M: Expr | null = null;
  let sharp = false;
  n.say("מבחן ה-M של ויירשטראס: מחפשים מספרים $M_n$ שלא תלויים ב-$x$", r`\left|u_n(x)\right|\le M_n\quad\forall x\in I,\qquad \sum M_n<\infty`);
  if (bounded.length && isConstant(size, "x")) {
    M = size;
    n.say(`$${bounds}$, ולכן`, `\\left|u_n(x)\\right|\\le ${tex(size)}=M_n`);
  } else {
    // the greatest value, by the ends or by a derivative
    const g = bounded.length ? size : u;
    const f = (k: number) => top((x) => evaluate(g, { n: k, x }), xs);
    const spots = [6, 11, 20].map(f);
    // x^n/n! on the whole line: every term is unbounded
    const growing = [6, 11, 20].every((k, i) => { const y = (x: number) => Math.abs(evaluate(g, { n: k, x })); const x = spots[i].x; const end = Math.abs(x) > 5e4 ? null : [I.a, I.b].find((q) => Number.isFinite(q) && Math.abs(q - x) < 1e-6); return end === null ? !(y(x / 10) > spots[i].y / 2) : end !== undefined && !(y(end + (x - end) * 10) > spots[i].y / 2); });
    if (!bounded.length && growing) {
      n.say("בודקים אם $u_n$ חסומות בקטע. כאן אף אחת לא חסומה", `\\sup_{x\\in ${where}}\\left|u_n(x)\\right|=\\infty`);
      n.tell("בהתכנסות במידה שווה $\\sup|u_n|$ חייב לשאוף ל-0, ולכן ההתכנסות לא במידה שווה.");
      return done("not", `\\sup\\left|u_n\\right|=\\infty`);
    }
    if (spots.some((p) => p.y > 1e200 || p.y < 0)) return done("unknown", r`\text{?}`, false);
    const span = (x: number, end: number) => Number.isFinite(end) && Math.abs(x - end) < 2e-6 * (1 + Math.abs(end));
    const ends = [I.b, I.a].filter((end) => spots.every((p) => span(p.x, end)) || (Number.isFinite(end) && spots.every((p, i) => close(Math.abs(evaluate(g, { n: [6, 11, 20][i], x: end })), p.y) && p.y > 0)));
    const wide = spots.every((p) => Math.abs(p.x) > 5e4);
    if (bounded.length) n.say(`$${bounds}$, ולכן`, `\\left|u_n(x)\\right|\\le ${tex(size)}`);
    if (ends.length) {
      const x0 = ends[0];
      M = simpleBound(abs1(substitute(g, "x", constant(x0)), from), from);
      sharp = !bounded.length;
      const both = ends.length > 1 && close(I.a, -I.b);
      const open = both ? !I.left && !I.right : x0 === I.b ? !I.right : !I.left;
      n.say(`הערך הגדול ביותר של $\\left|u_n\\right|$ בקטע מתקבל ${both ? `ב-$x=\\pm${N(I.b)}$` : `ב-$x=${N(x0)}$`}${open ? " (כגבול, כי הקצה לא בקטע)" : ""}`, `${open ? "\\sup" : "\\max"}_{x\\in ${where}}\\left|${bounded.length ? tex(size) : "u_n(x)"}\\right|=${tex(M)}=M_n`);
    } else if (wide) {
      const limit = limitOf(call("abs", substitute(g, "n", num(from + 3))), "x", { at: I.b === Infinity ? Infinity : -Infinity });
      const flat = spots.map((p) => p.y);
      if (typeof limit !== "number" || !close(flat[0], flat[1])) { n.tell("הערך הגדול ביותר של $|u_n|$ בקטע הוא במרחק גדול מאוד, ולא נמצאה לו נוסחה."); return done("unknown", r`\text{?}`, false); }
      M = constant(flat[0]);
      sharp = !bounded.length;
      n.say("$\\left|u_n\\right|$ גדל עם $|x|$, והחסם העליון הוא הגבול", `\\sup_{x\\in ${where}}\\left|u_n(x)\\right|=${tex(M)}=M_n`);
    } else {
      const x = placeOf((k) => Math.abs(f(k).x));
      // on both sides of 0 the same height: the right one is written
      const flip = spots.every((p, i) => p.x < 0 && !(I.b > -p.x && close(Math.abs(evaluate(g, { n: [6, 11, 20][i], x: -p.x })), p.y)));
      if (!x) { n.tell("לא נמצאה נוסחה לנקודה שבה $|u_n|$ הכי גדול."); return done("unknown", r`\text{?}`, false); }
      const place: Expr = flip ? { t: "neg", a: x } : x;
      M = simpleBound(abs1(neat(tidyN(substitute(g, "x", place))), from), from);
      sharp = !bounded.length;
      const d = derive(g, "x");
      const shown = tidyIn(d);
      n.say("מחפשים את הערך הגדול ביותר של $\\left|u_n\\right|$ בקטע. גוזרים לפי $x$", `u_n'(x)=${tex(shown).replace(/\bx x\^\{n-1\}/g, "x^{n}")}=0\\ \\Rightarrow\\ x_n=${tex(place)}`);
      n.say("מציבים", `\\max_{x\\in ${where}}\\left|u_n(x)\\right|=\\left|u_n\\left(${tex(place)}\\right)\\right|=${tex(M)}=M_n`);
      if ([6, 11, 20].some((k, i) => Math.abs(evaluate(M!, { n: k }) - spots[i].y) > 1e-6 * spots[i].y)) return done("unknown", r`\text{?}`, false);
    }
  }
  const bound = [from, from + 1, 7, 15].filter((k) => k >= from).every((k) => xs.every((x) => { const [y, m] = [Math.abs(evaluate(u, { n: k, x })), evaluate(M!, { n: k })]; return !Number.isFinite(m) || y <= m * (1 + 1e-6) + 1e-12; }));
  // the formula of the maximum may not hold for the first n
  let begin = from;
  const series = [0, 1, 2].reduce<ReturnType<typeof analyseSeries> | null>((s, k) => { if (s) return s; try { return Number.isFinite(evaluate(M!, { n: from + k })) ? (begin = from + k, analyseSeries(M!, from + k)) : null; } catch { return null; } }, null);
  if (!series) return done("unknown", r`\text{?}`, false);
  const says = series.answers.filter((a) => !["partial", "verdict", "need"].includes(a.id) && !/אין מסקנה/.test(a.answer));
  if (series.verdict === "converges" || series.verdict === "absolute") {
    n.say("בודקים את הטור של $M_n$", sumText(M, begin));
    for (const a of says) n.tell(`**${a.title}.** ${a.answer}`);
    n.tell("$\\sum M_n$ מתכנס, ולכן לפי מבחן ה-M הטור מתכנס בהחלט ובמידה שווה בכל הקטע.");
    return done("uniform", `M_n=${tex(M)}`, bound);
  }
  const limit = limitOf(M, "n", { at: Infinity, whole: true });
  if (sharp && (limit === Infinity || (typeof limit === "number" && Math.abs(limit) > 1e-9))) {
    n.say("תנאי הכרחי: אם הטור מתכנס במידה שווה, האיבר הכללי שואף ל-0 במידה שווה. כאן", `\\sup\\left|u_n\\right|=${tex(M)}\\xrightarrow[n\\to\\infty]{}${limit === Infinity ? "\\infty" : N(limit as number)}\\ne0`);
    return done("not", `\\sup\\left|u_n\\right|\\to ${limit === Infinity ? "\\infty" : N(limit as number)}\\ne0`, bound);
  }
  n.say("הטור של $M_n$ מתבדר, ולכן מבחן ה-M לא מכריע", sumText(M, begin));

  // ---- the sum jumps: it isn't continuous, although every term is
  const inside = [I.left ? I.a : null, I.right ? I.b : null, I.a < 0 && I.b > 0 ? 0 : null].filter((x): x is number => x !== null);
  for (const p of inside) {
    const found = jump(u, from, p, p === I.b ? -1 : 1);
    if (!found) continue;
    const [here, L] = found.map((x) => (Math.abs(x) < 1e-9 ? 0 : x));
    const near = [1, 2, 3, 4].map((d) => Math.round(L * d) / d).find((x) => Math.abs(x - L) < 1e-3) ?? [1, 2, 3, 4, 6].flatMap((d) => [1, 2, 3].map((k) => (k * Math.PI) / d)).find((x) => Math.abs(x - Math.abs(L)) < 1e-3);
    const value = near === undefined ? `\\approx ${Number(L.toFixed(3))}` : `=${N(Math.sign(L) * Math.abs(near))}`;
    const side = p === I.b ? "^{-}" : p === I.a ? "^{+}" : "^{+}";
    n.say(`בודקים את הסכום $S(x)$ ליד $x=${N(p)}$`, `S\\left(${N(p)}\\right)=${N(here)},\\qquad \\lim_{x\\to ${N(p)}${side}}S(x)${value}`);
    n.tell("כל האיברים רציפים, ואם ההתכנסות הייתה במידה שווה גם הסכום היה רציף. הסכום לא רציף.");
    return done("not", `S\\left(${N(p)}\\right)\\ne\\lim_{x\\to ${N(p)}${side}}S(x)`);
  }
  // ---- an open end where the series of numbers diverges
  for (const [end, closed] of [[I.b, I.right], [I.a, I.left]] as [number, boolean][]) {
    if (!Number.isFinite(end)) continue;
    const at = substitute(u, "x", constant(end));
    let e = at;
    try { const f = factorsOf(at); e = build(f.c, f.items); } catch { /* as it was */ }
    if (!Number.isFinite(evaluate(e, { n: from + 1 }))) continue;
    if (analyseSeries(simpleNumbers(e), from).verdict !== "diverges") continue;
    n.say(`מציבים את הקצה $x=${N(end)}$`, sumText(simpleNumbers(e), from));
    if (closed) { n.tell(`ב-$x=${N(end)}$, שנמצא בקטע, הטור מתבדר.`); return done("pointless", `x=${N(end)}`); }
    n.tell(`בקצה הטור מתבדר. האיברים רציפים גם בקצה, ואם ההתכנסות הייתה במידה שווה עד הקצה, הטור היה מתכנס גם בו.`);
    return done("not", `x\\to ${N(end)}`);
  }
  // ---- Leibniz: the remainder is smaller than the next term
  const some = xs.filter((_, i) => i % 9 === 0);
  if (alternates(u, from, some) && typeof limit === "number" && Math.abs(limit) < 1e-9 && some.every((x) => { let last = Infinity; for (let k = from + 1; k < from + 60; k += 3) { const y = Math.abs(evaluate(u, { n: k, x })); if (y > last * (1 + 1e-12)) return false; last = y; } return true; })) {
    n.tell("הטור מתחלף סימן, ולכל $x$ בקטע $|u_n(x)|$ יורדת ל-0. לפי לייבניץ הטור מתכנס, והשארית קטנה מהאיבר הבא.");
    n.say("החסם על השארית לא תלוי ב-$x$", `\\left|S(x)-S_N(x)\\right|\\le\\left|u_{N+1}(x)\\right|\\le ${tex(substitute(M, "n", bin("+", variable("N"), num(1))))}\\xrightarrow[N\\to\\infty]{}0`);
    n.tell("זו בדיוק ההגדרה של התכנסות במידה שווה, למרות שמבחן ה-M לא עבד.");
    return done("uniform", `\\left|S-S_N\\right|\\le ${tex(substitute(M, "n", bin("+", variable("N"), num(1))))}\\to0`, bound);
  }
  // ---- Dirichlet, for sin(nx) and cos(nx) away from the multiples of 2π
  if (bounded.length === 1 && !arcs && bounded[0].power === 1 && !sign.length && isConstant(size, "x") && I.left && I.right) {
    const arg = (bounded[0].base as Extract<Expr, { t: "call" }>).args[0];
    const w = evaluate(arg, { n: 1, x: 1 });
    const linear = [[2, 0.7], [5, 1.9]].every(([k, x]) => close(evaluate(arg, { n: k, x }), w * k * x));
    const [p, q] = [w * I.a, w * I.b].sort((x, y) => x - y).map((x) => x / (2 * Math.PI));
    const falls = [1, 2, 3, 9, 30, 200].every((k) => evaluate(size, { n: from + k + 1 }) < evaluate(size, { n: from + k }));
    if (linear && falls && Math.floor(p + 1e-9) === Math.floor(q - 1e-9) && p - Math.floor(p) > 1e-9 && Math.ceil(q) - q > 1e-9 && typeof limit === "number" && Math.abs(limit) < 1e-9) {
      const half = close(w, 1) ? r`\frac{x}{2}` : `\\frac{${tex(substitute(arg, "n", num(1)))}}{2}`;
      const K = Math.max(...[I.a, I.b].map((x) => 1 / Math.abs(Math.sin((w * x) / 2))));
      const fn = (bounded[0].base as Extract<Expr, { t: "call" }>).fn;
      n.tell(`מבחן דיריכלה: $${tex(size)}$ יורדת ל-0 ולא תלויה ב-$x$, ולכן מספיק שהסכומים החלקיים של $\\${fn}$ יהיו חסומים באותו חסם בכל הקטע.`);
      n.say("בקטע אין כפולות של $2\\pi$, ולכן המכנה לא מתאפס בו", `\\left|\\sum_{n=${from}}^{N}${tex(bounded[0].base)}\\right|\\le\\frac{1}{\\left|\\sin${half}\\right|}${from > 1 ? "+" + (from - 1) : ""}\\le ${Number((Math.ceil((K + Math.max(0, from - 1)) * 100) / 100).toFixed(2))}`);
      return done("uniform", r`\left|\sum_{n}^{N}\right|\le K`.replace(r`\sum_{n}^{N}`, `\\sum_{n=${from}}^{N}${tex(bounded[0].base)}`));
    }
  }
  n.tell(bounded.length ? "החסם שמצאנו גדול מדי, אבל זה לא אומר שההתכנסות אינה במידה שווה. לפעמים מבחן דיריכלה מכריע." : "אפשר לנסות את מבחן דיריכלה, או לבדוק את השארית ישירות.");
  return done("unknown", r`\text{?}`, false);
}
/** |e| for every n: the sign is taken out by its value. */
const abs1 = (e: Expr, from: number): Expr => {
  const { c, items } = factorsOf(e);
  const rest = items.filter((i) => !(i.base.t === "bin" && i.base.op === "^" && i.base.a.t === "num" && i.base.a.v === -1));
  const out = build(Math.abs(c), rest);
  const good = [from + 3, from + 4, from + 7].every((n) => close(evaluate(out, { n }), Math.abs(evaluate(e, { n }))));
  return good ? out : abs(e);
};
const simpleNumbers = (e0: Expr): Expr => { const e = fold(e0); const { c, items } = factorsOf(e); const out = build(c, items); return [2, 5, 9].every((n) => close(evaluate(out, { n }), evaluate(e, { n }))) ? out : e; };
const tidyN = (e: Expr): Expr => { const t = tidy(e, "n"); return [3, 7, 12].every((n) => close(evaluate(t, { n }), evaluate(e, { n }))) ? t : e; };
/** u′ with whole powers: 2x and not 2x^{2−1}. */
const tidyIn = (e0: Expr): Expr => {
  const e = fold(e0);
  for (const make of [() => new Engine([e]).tidy(e), () => shortest(inX(e, "x")), () => e]) {
    try { const t = make(); if (tex(t).length <= tex(e).length && [[3, 0.7], [4, 1.3], [6, 0.21]].every(([n, x]) => close(evaluate(t, { n, x }), evaluate(e0, { n, x })))) return t; } catch { /* the next way */ }
  }
  return e;
};

/** The partial sum with a slider, and the function that it comes close to. */
export function approach(partialSum: string, f: Expr | null, center: number, R: number, from = 0): GraphSeed {
  const w = Number.isFinite(R) ? R * 1.6 : 6;
  const ys = f ? Array.from({ length: 41 }, (_, i) => evaluate(f, { x: center + (Number.isFinite(R) ? R * 0.9 : 3) * (i / 20 - 1) })).filter(Number.isFinite) : [];
  const [lo, hi] = [Math.max(-20, Math.min(-1, ...ys)), Math.min(20, Math.max(1, ...ys))];
  return {
    expressions: [
      { id: "terms", latex: "N=3", slider: { min: from, max: 30, step: 1, caption: "עד איזה n מחברים" } },
      ...(f ? [{ id: "f", latex: `y=${toLatex(f)}`, color: "#2563eb" }] : []),
      { id: "part", latex: `y=${partialSum}`, color: "#dc2626" },
      ...(Number.isFinite(R) ? [center - R, center + R].map((x, i) => ({ id: `end${i}`, latex: `x=${desmosNumber(x)}`, color: "#94a3b8", dashed: true })) : []),
    ],
    bounds: { left: center - w, right: center + w, bottom: lo - (hi - lo) * 0.25, top: hi + (hi - lo) * 0.25 },
  };
}
/** S_N against the sum, with a strip of ±ε around it. The sum itself is a partial sum that is long enough. */
function picture(u: Expr, from: number, I: Range): GraphSeed {
  const [a, b] = [Number.isFinite(I.a) ? I.a : Math.min(-5, I.b - 10), Number.isFinite(I.b) ? I.b : Math.max(5, I.a + 10)];
  const range = `\\left\\{${desmosNumber(a)}\\le x\\le ${desmosNumber(b)}\\right\\}`;
  const term = toLatex(substitute(u, "n", variable("n")));
  const upTo = (N0: string) => `\\sum_{n=${from}}^{${N0}}\\left(${term}\\right)`;
  const ys = Array.from({ length: 41 }, (_, i) => { let s = 0; for (let n = from; n < from + 60; n++) s += evaluate(u, { n, x: a + ((b - a) * (i + 0.5)) / 41 }); return s; }).filter((y) => Number.isFinite(y) && Math.abs(y) < 1e4).sort((x, y) => x - y);
  const [lo, hi] = [ys[1] ?? -2, ys[ys.length - 2] ?? 2];
  const pad = Math.max(0.5, (Math.min(hi, 20) - Math.max(lo, -20)) * 0.25);
  return {
    expressions: [
      { id: "terms", latex: "N=3", slider: { min: from, max: 60, step: 1, caption: "כמה איברים מחברים" } },
      { id: "eps", latex: "\\varepsilon=0.2", slider: { min: 0.02, max: 1, step: 0.02, caption: "חצי הרוחב של הרצועה", down: true } },
      { id: "sum", latex: `S\\left(x\\right)=${upTo("200")}${range}`, color: "#2563eb" },
      { id: "strip", latex: `S\\left(x\\right)-\\varepsilon\\le y\\le S\\left(x\\right)+\\varepsilon`, color: "#93c5fd" },
      { id: "part", latex: `y=${upTo("N")}${range}`, color: "#dc2626" },
    ],
    bounds: { left: a - (b - a) * 0.1, right: b + (b - a) * 0.1, bottom: Math.max(lo, -20) - pad, top: Math.min(hi, 20) + pad },
  };
}
