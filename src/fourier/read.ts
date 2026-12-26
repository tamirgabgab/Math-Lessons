import { bin, evaluate, substitute, variable, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { readNumber } from "../draw/nice";
import { readTerms } from "../laplace/terms";
import type { Rat } from "../linalg/field";
import { NoWay, tex } from "../steps/common";
import * as N from "./num";
import type { Num } from "./num";

/** A function on one period, given by pieces. */
export interface Part { c: Num; k: number; a: Rat; w: "" | "cos" | "sin"; b: Num }
export interface Piece { f: Expr; from: Num; to: Num; terms: Part[] }
export interface Problem {
  pieces: Piece[];
  /** Half of the period. */
  L: Num;
  /** The value on the period, and anywhere by going back to it. */
  at: (x: number) => number;
  parity: "even" | "odd" | "";
}
const X = variable("x");

/** A field as LaTeX or as plain text: pi and π both work. */
export function readExpr(raw: string): Expr {
  const s = raw.replace(/(?<!\\)\bpi\b|π/g, "\\pi ").trim();
  if (!s) throw new NoWay("חסרה פונקציה באחת השורות");
  const { expr, v, parameters } = readFunction(s);
  if (parameters.length) throw new NoWay(`יש בפונקציה אות ${parameters[0]}. צריך להציב בה מספר`);
  return v === "x" ? expr : substitute(expr, v, X);
}
function readEnd(raw: string, name: string): Num {
  const v = readNumber(raw);
  if (v === null) throw new NoWay(`${name}: צריך מספר, למשל -π או 1/2`);
  const n = N.recognise(v);
  if (!n || n.length > 1) throw new NoWay(`${name}: צריך שבר או כפולה של π`);
  return n;
}
/** What is inside the absolute values of the expression. */
function insides(e: Expr, out: Expr[] = []): Expr[] {
  if (e.t === "call") { if (e.fn === "abs") out.push(e.args[0]); e.args.forEach((x) => insides(x, out)); } else if (e.t === "neg") insides(e.a, out);
  else if (e.t === "bin") { insides(e.a, out); insides(e.b, out); }
  return out;
}
/** |u| is u or −u, according to the sign of u at x. */
function opened(e: Expr, x: number): Expr {
  if (e.t === "call") return e.fn === "abs" ? (evaluate(e.args[0], { x }) < 0 ? { t: "neg", a: opened(e.args[0], x) } : opened(e.args[0], x)) : { ...e, args: e.args.map((a) => opened(a, x)) };
  if (e.t === "neg") return { t: "neg", a: opened(e.a, x) };
  return e.t === "bin" ? bin(e.op, opened(e.a, x), opened(e.b, x)) : e;
}
function partsOf(f: Expr): Part[] {
  const num = (v: number) => { const n = N.recognise(v); if (!n) throw new NoWay(`הכלי עובד עם שברים ועם כפולות של π, ולא עם ${Number(v.toFixed(4))}`); return n; };
  let terms;
  try { terms = readTerms(substitute(f, "x", variable("t"))).terms; } catch { throw new NoWay("אפשר חזקות של x, e^{ax}, sin ו-cos, וגם ערך מוחלט שלהם. את הפונקציה הזאת הכלי לא יודע לפתח"); }
  return terms.map((t) => {
    const a = N.fractionOf(t.a);
    if (!a) throw new NoWay("במעריך של e אפשר רק מספר שהוא שבר");
    return { c: num(t.c), k: t.k, a, w: t.w, b: t.b ? num(t.b) : N.ZERO };
  });
}
export function pieceOf(f: Expr, from: Num, to: Num): Piece[] {
  const [a, b] = [N.value(from), N.value(to)];
  const cuts: Num[] = [];
  for (const u of insides(f)) {
    const g = (x: number) => evaluate(u, { x });
    const M = 240;
    for (let i = 0; i < M; i++) {
      const [p, q] = [a + ((b - a) * (i + 0.137)) / M, a + ((b - a) * (i + 1.137)) / M];
      if (!(g(p) * g(q) < 0)) continue;
      let [lo, hi] = [p, q];
      for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (g(m) * g(lo) > 0) lo = m; else hi = m; }
      const n = N.recognise(Math.abs(lo) < 1e-9 ? 0 : lo);
      if (!n || n.length > 1) throw new NoWay("הסימן בתוך הערך המוחלט מתחלף בנקודה שהיא לא שבר ולא כפולה של π");
      if (N.value(n) > a + 1e-9 && N.value(n) < b - 1e-9 && !cuts.some((c) => N.same(c, n))) cuts.push(n);
    }
  }
  const ends = [from, ...cuts.sort((x, y) => N.value(x) - N.value(y)), to];
  return ends.slice(1).map((end, i) => {
    const own = opened(f, (N.value(ends[i]) + N.value(end)) / 2);
    return { f: own, from: ends[i], to: end, terms: partsOf(own) };
  });
}

/** f² on a piece. A polynomial is multiplied exactly. */
export function squared(p: Piece): Piece[] {
  if (p.terms.some((t) => t.w || t.a.n)) return pieceOf(bin("^", p.f, { t: "num", v: 2 }), p.from, p.to);
  return [{ ...p, terms: p.terms.flatMap((x) => p.terms.map((y) => ({ ...x, c: N.mul(x.c, y.c), k: x.k + y.k }))) }];
}
/** Rows of a function and its ends. The rows have to fill one period without holes. */
export function readRows(rows: readonly { f: string; from: string; to: string }[]): Problem {
  if (!rows.length) throw new NoWay("צריך לפחות שורה אחת");
  const read = rows.map((r) => ({ f: readExpr(r.f), from: readEnd(r.from, "תחילת הקטע"), to: readEnd(r.to, "סוף הקטע") })).sort((a, b) => N.value(a.from) - N.value(b.from));
  read.forEach((r, i) => {
    if (!(N.value(r.from) < N.value(r.to))) throw new NoWay("בכל שורה ההתחלה צריכה להיות קטנה מהסוף");
    if (i && !N.same(read[i - 1].to, r.from)) throw new NoWay("הקטעים צריכים להיות צמודים: כל שורה מתחילה איפה שהקודמת נגמרה");
  });
  const pieces = read.flatMap((r) => pieceOf(r.f, r.from, r.to));
  const [start, end] = [pieces[0].from, pieces[pieces.length - 1].to];
  const L = N.times(N.r0(1, 2), N.sub(end, start));
  if (L.length !== 1) throw new NoWay("אורך המחזור צריך להיות שבר או כפולה של π");
  for (const p of pieces) for (let i = 1; i < 8; i++) if (!Number.isFinite(evaluate(p.f, { x: N.value(p.from) + ((N.value(p.to) - N.value(p.from)) * i) / 8 }))) throw new NoWay("הפונקציה לא מוגדרת בכל הקטע");
  const [s, T] = [N.value(start), 2 * N.value(L)];
  const at = (x: number) => {
    const y = s + ((((x - s) % T) + T) % T);
    const p = pieces.find((q) => y < N.value(q.to) - 1e-12) ?? pieces[pieces.length - 1];
    return evaluate(p.f, { x: y });
  };
  const tests = Array.from({ length: 23 }, (_, i) => (N.value(L) * (i + 0.37)) / 23);
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * (1 + Math.abs(a));
  const parity = tests.every((x) => near(at(x), at(-x))) ? "even" : tests.every((x) => near(at(x), -at(-x))) ? "odd" : "";
  return { pieces, L, at, parity };
}
/** "0~-π~0; x~0~π": the rows in one line, as a simulation keeps them. */
export const readLine = (line: string): Problem => readRows(rowsOf(line));
export const rowsOf = (line: string) => line.split(";").map((r) => { const [f = "", from = "", to = ""] = r.split("~").map((x) => x.trim()); return { f, from, to }; });
export const lineOf = (rows: readonly { f: string; from: string; to: string }[]) => rows.map((r) => `${r.f}~${r.from}~${r.to}`).join(";");

/** The pieces on (0, L) only, for a function with a symmetry. The period may have been given from 0 to 2L. */
export function rightHalf(p: Problem): Piece[] {
  const L = N.value(p.L);
  const out: Piece[] = [];
  for (const q of p.pieces) {
    const [a, b] = [N.value(q.from), N.value(q.to)];
    if (b <= 1e-9 || a >= L - 1e-9) continue;
    out.push({ ...q, from: a < 0 ? N.ZERO : q.from, to: b > L ? p.L : q.to });
  }
  return out;
}
export const pieceTex = (p: Piece) => tex(p.f);
/** f(x) with its pieces, as in the exercise. */
export function functionTex(p: Problem, pieces = p.pieces): string {
  const range = (q: Piece) => `${N.latex(q.from)}<x<${N.latex(q.to)}`;
  return pieces.length === 1 ? `f(x)=${pieceTex(pieces[0])},\\quad ${range(pieces[0])}` : `f(x)=\\begin{cases}${pieces.map((q) => `${pieceTex(q)} & ${range(q)}`).join("\\\\ ")}\\end{cases}`;
}
