import { factorsOf } from "../analysis/factors";
import { constant, hasVariable, termsOf, total } from "../analysis/poly";
import { simplify } from "../analysis/simplify";
import { bin, call, derive, evaluate, neg, num, type Expr } from "../investigate/expr";
import { Angles } from "../trig/angles";
import { at, close, isZero, Notes, parts, tex } from "./common";
import { ARC, rangeTex } from "./exact";
import { written } from "./radical";
import type { Root } from "./sets";

/** Equations with arcsin, arccos and arctan. */
type Arc = "asin" | "acos" | "atan";
type Call = Extract<Expr, { t: "call" }>;
type Solve = (L: Expr, R: Expr, v: string, notes: Notes) => Root[] | "all";
export const isArc = (e: Expr): e is Call & { fn: Arc } => e.t === "call" && /^a(sin|cos|tan)$/.test(e.fn);
const DEG = Math.PI / 180;
const NAME: Record<string, string> = { asin: "הסינוס", acos: "הקוסינוס", atan: "הטנגנס" };
const A = new Angles("rad");
const angleTex = (x: number, e: Expr) => (A.exact(x) ? A.tex(x) : tex(e));

/** sin or cos or tan of the other arc: cos(arcsin w) = √(1 − w²) */
function across(of: string, arc: Call & { fn: Arc }): Expr {
  const w = arc.args[0];
  if (ARC[arc.fn].of === of) return w;
  const sq = simplify(bin("^", w, num(2)), {});
  const other = call("sqrt", bin("-", num(1), sq));
  if (arc.fn === "atan") return bin("/", of === "sin" ? w : num(1), call("sqrt", bin("+", num(1), sq)));
  return of === "tan" ? (arc.fn === "asin" ? bin("/", w, other) : bin("/", other, w)) : other;
}

/** null when this isn't an equation that can be solved here. */
export function solveArcs(L: Expr, R: Expr, v: string, notes: Notes, solve: Solve): Root[] | "all" | null {
  const D = bin("-", L, R);
  const arcs = parts(D, (x) => isArc(x) && hasVariable(x)) as (Call & { fn: Arc })[];
  if (!arcs.length || arcs.length > 2) return null;
  const rest: Expr[] = [];
  const ks = arcs.map(() => 0);
  for (const t of termsOf(D)) {
    const i = arcs.findIndex((a) => JSON.stringify(t).includes(JSON.stringify(a)));
    if (i < 0) { rest.push(t); continue; }
    const f = factorsOf(t);
    if (f.items.length !== 1 || f.items[0].power !== 1 || JSON.stringify(f.items[0].base) !== JSON.stringify(arcs[i])) return null;
    ks[i] += f.c;
  }
  if (ks.some((k) => !k)) return null;
  const free = total(rest);
  if (hasVariable(free)) return monotone(D, v, notes);
  const c = -evaluate(free, {});

  if (arcs.length === 1) {
    const [a] = arcs;
    const value = c / ks[0];
    const known = A.exact(value);
    const right = known ? A.tex(value) : tex(written(value).expr);
    notes.say("מבודדים את הפונקציה ההפוכה", `${tex(a)}=${right}`);
    const [lo, hi] = ARC[a.fn].range.map((d) => d * DEG);
    const inside = ARC[a.fn].open ? value > lo + 1e-12 && value < hi - 1e-12 : value > lo - 1e-12 && value < hi + 1e-12;
    if (!inside) {
      notes.aside(`הערכים של $${ARC[a.fn].name}$ הם רק בתחום הזה, ולכן אין פתרון`, rangeTex(a.fn, "rad", tex(a)));
      return [];
    }
    const fn = ARC[a.fn].of;
    const y = { sin: Math.sin, cos: Math.cos, tan: Math.tan, cot: NaN as never }[fn](value);
    const w = written(Math.abs(y) < 1e-12 ? 0 : y);
    const image = w.exact ? w.expr : call(fn, constant(value));
    notes.say(`מפעילים את ${NAME[a.fn]} על שני האגפים`, `${tex(a.args[0])}=\\${fn}\\left(${right}\\right)${w.exact ? `=${tex(w.expr)}` : ""}`);
    return solve(a.args[0], w.exact ? w.expr : num(evaluate(image, {})), v, notes);
  }

  const [a, b] = arcs;
  const k = ks[1] / ks[0];
  if (!close(Math.abs(k), 1)) return null;
  const c1 = c / ks[0];
  // a + k·b = c1
  if (a.fn === b.fn && k === -1 && close(c1, 0)) {
    notes.say(`$${ARC[a.fn].name}$ היא פונקציה חד־חד־ערכית, ולכן גם מה שבתוכה שווה`, `${tex(a.args[0])}=${tex(b.args[0])}`);
    return solve(a.args[0], b.args[0], v, notes);
  }
  const right: Expr = k === -1 ? b : neg(b);
  const head = close(c1, 0) ? tex(right) : k === -1 ? `${angleTex(c1, constant(c1))}+${tex(b)}` : `${angleTex(c1, constant(c1))}-${tex(b)}`;
  notes.say("משאירים פונקציה הפוכה אחת בכל אגף", `${tex(a)}=${head}`);
  const fn = ARC[a.fn].of;
  const [s, co] = [Math.sin(c1), Math.cos(c1)].map((x) => written(Math.abs(x) < 1e-12 ? 0 : x).expr);
  const times = (x: Expr, y: Expr) => (isZero(x) ? num(0) : simplify(bin("*", x, y), {}));
  const [sb, cb] = [across("sin", b), across("cos", b)];
  let image: Expr;
  if (fn === "tan") {
    const w = across("tan", b);
    if (Math.abs(Math.cos(c1)) < 1e-9) {
      // tan(π/2 − β) = cot β
      image = simplify(bin("/", num(k === 1 ? 1 : -1), w), {});
      notes.say(`מפעילים טנגנס. $\\tan\\left(\\frac{\\pi}{2}-\\beta\\right)=\\frac{1}{\\tan\\beta}$`, `${tex(a.args[0])}=${tex(image)}`);
    } else {
      const t = written(Math.tan(c1)).expr;
      image = close(c1, 0) ? (k === 1 ? neg(w) : w) : bin("/", bin(k === 1 ? "-" : "+", t, w), bin(k === 1 ? "+" : "-", num(1), times(t, w)));
      notes.say(close(c1, 0) ? "מפעילים טנגנס על שני האגפים" : `מפעילים טנגנס על שני האגפים, לפי הנוסחה לטנגנס של ${k === 1 ? "הפרש" : "סכום"}`, `${tex(a.args[0])}=${tex(image)}`);
    }
  } else {
    // sin(c − β) = sin c cos β − cos c sin β, cos(c − β) = cos c cos β + sin c sin β
    const [p, q] = fn === "sin" ? [times(s, cb), times(co, sb)] : [times(co, cb), times(s, sb)];
    const sign = fn === "sin" ? -k : k;
    image = isZero(p) ? (sign < 0 ? neg(q) : q) : isZero(q) ? p : bin(sign < 0 ? "-" : "+", p, q);
    const why = close(c1, 0) || close(Math.abs(c1), Math.PI / 2) ? `מפעילים ${fn === "sin" ? "סינוס" : "קוסינוס"} על שני האגפים` : `מפעילים ${fn === "sin" ? "סינוס" : "קוסינוס"} על שני האגפים, לפי הנוסחה ל${fn === "sin" ? "סינוס" : "קוסינוס"} של ${k === 1 ? "הפרש" : "סכום"}`;
    notes.say(ARC[b.fn].of === fn && isZero(p) ? why : `${why}. $\\sin^2\\beta+\\cos^2\\beta=1$`, `${tex(a.args[0])}=${tex(image)}`);
  }
  return solve(a.args[0], image, v, notes);
}

/** arcsin x + x = 0: a function that only rises meets zero once. */
function monotone(D: Expr, v: string, notes: Notes): Root[] | null {
  const d = derive(D, v);
  const slopes = Array.from({ length: 81 }, (_, i) => at(d, v, (i - 40) / 8 + 0.0137)).concat(Array.from({ length: 41 }, (_, i) => at(d, v, (i - 20) / 20.5))).filter(Number.isFinite);
  if (slopes.length < 5) return null;
  const sign = slopes.every((x) => x > 0) ? 1 : slopes.every((x) => x < 0) ? -1 : 0;
  if (!sign) return null;
  const found = [0, 1, -1, 0.5, -0.5, 2, -2].find((x) => Math.abs(at(D, v, x)) < 1e-12);
  if (found === undefined) return null;
  const e = written(found).expr;
  notes.aside(`הנגזרת תמיד ${sign > 0 ? "חיובית" : "שלילית"}, ולכן הפונקציה ${sign > 0 ? "עולה" : "יורדת"} ומתאפסת לכל היותר פעם אחת`, `\\left(${tex(D)}\\right)'=${tex(simplify(d, {}))}${sign > 0 ? ">" : "<"}0`);
  notes.say("הפתרון היחיד נמצא בהצבה", `${v}=${tex(e)}`);
  return [{ expr: e, value: found }];
}
