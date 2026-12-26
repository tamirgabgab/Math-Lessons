import { evaluate, bin, isConstant, num, substitute, type Expr } from "../investigate/expr";
import { same, tidy } from "../multi/common";
import { pieces } from "../ode/read";
import { readIn } from "../stats/read";
import { NoWay } from "../steps/common";
import { readTerms, type Term } from "../laplace/terms";

/** Reads x' = f, y' = g, and the values at t = 0. */
export interface System {
  /** The right sides, in x, y and t. */
  f: Expr;
  g: Expr;
  start: [number, number] | null;
}
export interface Linear {
  A: [[number, number], [number, number]];
  F: [Term[], Term[]];
  start: [number, number] | null;
}

const D = String.raw`(?:d|\\mathrm\{d\}|\\differentialD)\s*`;
const rate = (v: string) => new RegExp(String.raw`\\d?frac\{${D}${v}\}\{${D}t\}|\\dot\{?\s*${v}\}?|${v}\s*(?:'|\^\{?\s*(?:\\prime|')\s*\}?)(?:\s*(?:\\left)?\(\s*t\s*(?:\\right)?\))?`, "g");
const CONDITION = /^\s*(?:\\[,;:! ]\s*)*([xy])\s*(?:\\left)?\(\s*(-?[\d.]+)\s*(?:\\right)?\)\s*=(.*)$/s;

export const looksLikeSystem = (latex: string) => latex.includes("=") && latex.search(rate("x")) >= 0 && latex.search(rate("y")) >= 0;

export function readSystem(latex: string): System {
  if (!latex.trim()) throw new Error("חסרה מערכת");
  const start: Record<string, number> = {};
  const lines: string[] = [];
  for (const p of pieces(latex)) {
    const m = CONDITION.exec(p);
    if (!m) {
      lines.push(p);
      continue;
    }
    if (Number(m[2]) !== 0) throw new NoWay("תנאי ההתחלה צריכים להיות ב-t=0");
    start[m[1]] = evaluate(readIn(m[3], [], "none").e, {});
    if (!Number.isFinite(start[m[1]])) throw new Error("בתנאי ההתחלה צריך מספר");
  }
  if (lines.length !== 2) throw new Error("צריך שתי משוואות, כל אחת בשורה: x'=x+2y ו-y'=2x+y");
  const right: Record<string, Expr> = {};
  for (const line of lines) {
    const s = line.replace(rate("x"), " P ").replace(rate("y"), " Q ").replace(/([xy])\s*(?:\\left)?\(\s*t\s*(?:\\right)?\)/g, "$1");
    const sides = s.split("=");
    if (sides.length !== 2) throw new Error("בכל שורה צריכה להיות משוואה אחת");
    const [L, R] = sides.map((x) => {
      try {
        return readIn(x, ["x", "y", "t", "P", "Q"], "none").e;
      } catch (e) {
        const why = e instanceof Error && /האות (\S+)/.exec(e.message);
        throw why ? new Error(`הפונקציות הן x(t) ו-y(t). במקום האות ${why[1]} צריך לכתוב מספר`) : e;
      }
    });
    const E = bin("-", L, R);
    const own = ["P", "Q"].filter((v) => !isConstant(E, v));
    if (own.length !== 1) throw new Error(own.length ? "בכל משוואה צריכה להיות נגזרת אחת בלבד" : "חסרה נגזרת. כותבים x'=… ו-y'=…");
    const [v] = own;
    const at = (k: number) => substitute(E, v, num(k));
    const spots = [[0.4, 1.7, 0.6], [1.3, 0.8, 2.1]].map(([x, y, t]) => ({ x, y, t }));
    const slopes = spots.flatMap((p) => [evaluate(at(1), p) - evaluate(at(0), p), evaluate(at(3), p) - evaluate(at(2), p)]).filter(Number.isFinite);
    if (!slopes.length || Math.abs(slopes[0]) < 1e-9 || slopes.some((k) => Math.abs(k - slopes[0]) > 1e-8)) throw new NoWay("הנגזרת צריכה להופיע לבדה, עם מקדם מספרי");
    const name = v === "P" ? "x" : "y";
    if (right[name]) throw new Error(`הנגזרת של ${name} מופיעה פעמיים`);
    right[name] = L.t === "var" && L.name === v ? R : tidy(bin("/", at(0), num(-slopes[0])));
  }
  const given = Object.keys(start).length;
  if (given === 1) throw new Error("צריך את שני תנאי ההתחלה: x(0)=1, y(0)=0");
  return { f: right.x, g: right.y, start: given ? [start.x, start.y] : null };
}

/** The matrix and the free part. null when the system isn't linear with constant coefficients. */
export function asLinear({ f, g, start }: System): Linear | null {
  const row = (e: Expr): { a: [number, number]; F: Expr } | null => {
    const zero = (v: Expr) => substitute(substitute(v, "x", num(0)), "y", num(0));
    const free = tidy(zero(e));
    const at = (x: number, y: number, t: number) => evaluate(e, { x, y, t });
    const a: [number, number] = [at(1, 0, 0.7) - at(0, 0, 0.7), at(0, 1, 0.7) - at(0, 0, 0.7)].map((v) => Number(v.toPrecision(13))) as [number, number];
    if (!a.every(Number.isFinite)) return null;
    const line = bin("+", bin("+", bin("*", num(a[0]), { t: "var", name: "x" }), bin("*", num(a[1]), { t: "var", name: "y" })), free);
    return same(line, e) && [0.4, 2.6].every((t) => Math.abs(evaluate(line, { x: 1.7, y: -2.2, t }) - at(1.7, -2.2, t)) < 1e-8 * (1 + Math.abs(at(1.7, -2.2, t)))) ? { a, F: free } : null;
  };
  const [p, q] = [row(f), row(g)];
  if (!p || !q) return null;
  return { A: [p.a, q.a], F: [readTerms(p.F).terms, readTerms(q.F).terms], start };
}
