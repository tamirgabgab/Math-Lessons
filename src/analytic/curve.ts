import { bin, evaluate, neg, num, parseExpr, variable, type Expr } from "../investigate/expr";
import { need } from "../draw/nice";
import { latexToGgb } from "../solve/latexToGgb";
import { fraction, gcd, NoWay, tex } from "../steps/common";
import { written } from "../steps/radical";

export interface Pt { x: number; y: number }
/** Ax² + By² + Cx + Dy + E = 0 (there is never an xy). */
export type Quad = readonly [number, number, number, number, number];
export type Curve =
  | { kind: "line"; q: Quad }
  | { kind: "circle"; q: Quad; c: Pt; r: number }
  /** x²/a² + y²/b² = 1 around c. */
  | { kind: "ellipse"; q: Quad; c: Pt; a: number; b: number }
  /** x²/a² − y²/b² = 1 around c, or y²/a² − x²/b² = 1 when it isn't wide. `side`: only the branch on the right or above (1), or the other one (−1). */
  | { kind: "hyperbola"; q: Quad; c: Pt; a: number; b: number; wide: boolean; side?: 1 | -1 }
  /** y = ax² + bx + c, or x = ay² + by + c. */
  | { kind: "parabola"; q: Quad; upright: boolean; a: number; b: number; c: number }
  /** Any other y = f(x). It can be cut with another curve and drawn. */
  | { kind: "graph"; f: (x: number) => number };
export interface Read { L: Expr; R: Expr; curve: Curve; latex: string }

export const X = variable("x");
export const Y = variable("y");
const ZERO = 1e-9;
const small = (v: number) => Math.abs(v) < ZERO;

// ---------- numbers ----------

export const W = (v: number) => tex(written(small(v) ? 0 : v).expr);
/** A number after an operation: (−3), and a sum in brackets. */
export const paren = (v: number) => { const s = W(v); return s.startsWith("-") || /[+-]/.test(s.replace(/\{[^{}]*\}/g, "")) ? `\\left(${s}\\right)` : s; };
export const eq = (v: number) => `${written(v).exact ? "=" : "\\approx "}${W(v)}`;
export const point = (p: Pt) => `\\left(${W(p.x)},${W(p.y)}\\right)`;
export const same = (a: number, b: number) => Math.abs(a - b) < 1e-7 * (1 + Math.abs(a) + Math.abs(b));
export const distance = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const samePoint = (a: Pt, b: Pt) => same(a.x, b.x) && same(a.y, b.y);

/** Σ k·e, where the numbers are written exactly and a product with 1 or 0 disappears. */
export function sum(terms: readonly (readonly [number, Expr | null])[]): Expr {
  let out: Expr | null = null;
  for (const [k, e] of terms) {
    if (small(k)) continue;
    let size = written(Math.abs(k)).expr;
    // a number with a root keeps its own sign: + (1 − √17)/2 · x
    const own = written(k).expr;
    const whole = /[+-]/.test(tex(own).slice(1)) && !tex(own).startsWith("-");
    if (whole) size = own;
    const minus = k < 0 && !whole;
    // (1 − √2)x keeps its brackets, and −(√2/2)x its sign
    const part = !e ? size : same(Math.abs(k), 1) ? e : bin("*", size, e);
    out = !out ? (minus ? neg(part) : part) : bin(minus ? "-" : "+", out, part);
  }
  return out ?? num(0);
}
/** x − 3, x + 2 or x. */
export const shift = (v: Expr, by: number): Expr => sum([[1, v], [-by, null]]);
const square = (e: Expr) => bin("^", e, num(2));
const X2 = square(X);
const Y2 = square(Y);

// ---------- equations ----------

/** The same equation with whole numbers when there are such, and with a positive beginning. */
export function whole(q: Quad): Quad {
  const parts = q.map((c) => fraction(c));
  const lead = q.find((c) => !small(c)) ?? 1;
  if (parts.some((p) => !p)) return lead < 0 ? (q.map((c) => -c) as unknown as Quad) : q;
  const m = parts.reduce((s, p) => (s * p![1]) / gcd(s, p![1]), 1);
  const g = q.reduce((s, c) => gcd(s, Math.round(c * m)), 0) || 1;
  return q.map((c) => Math.round(c * m) / g * Math.sign(lead) || 0) as unknown as Quad;
}
/** x² + y² − 4x + 6y − 12 = 0 */
export const general = (q: Quad) => `${tex(sum([[q[0], X2], [q[1], Y2], [q[2], X], [q[3], Y], [q[4], null]]))}=0`;
export const lineOf = (m: number, n: number): Quad => [0, 0, m, -1, n];
/** y = mx + n, or x = c. */
export function lineTex(q: Quad): string {
  const [, , a, b, c] = q;
  return small(b) ? `x=${W(-c / a)}` : `y=${tex(sum([[-a / b, X], [-c / b, null]]))}`;
}
export const circleQuad = (c: Pt, r2: number): Quad => [1, 1, -2 * c.x, -2 * c.y, c.x ** 2 + c.y ** 2 - r2];
export const circleTex = (c: Pt, r2: number) => `${tex(sum([[1, square(shift(X, c.x))], [1, square(shift(Y, c.y))]]))}=${W(r2)}`;
export const ellipseTex = (a2: number, b2: number, c: Pt = { x: 0, y: 0 }) => `\\frac{${tex(square(shift(X, c.x)))}}{${W(a2)}}+\\frac{${tex(square(shift(Y, c.y)))}}{${W(b2)}}=1`;
type Hyperbola = Pick<Extract<Curve, { kind: "hyperbola" }>, "a" | "b" | "c" | "wide">;
/** The squares over a² and b², with a minus before the second one. */
export function hyperbolaTex({ a, b, c, wide }: Hyperbola): string {
  const over = (v: Expr, k: number, s2: number) => { const s = tex(square(shift(v, k))); return same(s2, 1) ? s : `\\frac{${s}}{${W(s2)}}`; };
  const [first, second] = wide ? [over(X, c.x, a * a), over(Y, c.y, b * b)] : [over(Y, c.y, a * a), over(X, c.x, b * b)];
  return `${first}-${second}=1`;
}
/** The two asymptotes: the one that goes up first. */
export const asymptotes = ({ a, b, c, wide }: Hyperbola) => [1, -1].map((s) => { const m = (s * (wide ? b : a)) / (wide ? a : b); return lineOf(m, c.y - m * c.x); });

/** The way this curve is written in class. */
export function curveTex(c: Curve): string {
  if (c.kind === "line") return lineTex(c.q);
  if (c.kind === "circle") return circleTex(c.c, c.r ** 2);
  if (c.kind === "ellipse") return ellipseTex(c.a ** 2, c.b ** 2, c.c);
  if (c.kind === "hyperbola") return hyperbolaTex(c);
  if (c.kind === "graph") return "";
  if (!c.upright && small(c.b) && small(c.c)) return `y^{2}=${tex(sum([[1 / c.a, X]]))}`;
  return c.upright ? `y=${tex(sum([[c.a, X2], [c.b, X], [c.c, null]]))}` : `x=${tex(sum([[c.a, Y2], [c.b, Y], [c.c, null]]))}`;
}

export function curveOf(q: Quad): Curve {
  const [A, B, C, D, E] = q;
  if (small(A) && small(B)) {
    if (small(C) && small(D)) throw new NoWay("זו לא משוואה של קו: אין בה x ואין בה y");
    return { kind: "line", q };
  }
  if (small(A)) {
    if (small(C)) throw new NoWay("המשוואה הזאת מתארת ישרים אופקיים ולא עקומה אחת");
    return { kind: "parabola", q, upright: false, a: -B / C, b: -D / C, c: -E / C };
  }
  if (small(B)) {
    if (small(D)) throw new NoWay("המשוואה הזאת מתארת ישרים אנכיים ולא עקומה אחת");
    return { kind: "parabola", q, upright: true, a: -A / D, b: -C / D, c: -E / D };
  }
  const c = { x: -C / (2 * A), y: -D / (2 * B) };
  const right = A * c.x ** 2 + B * c.y ** 2 - E;
  if (A * B < 0) {
    if (small(right)) throw new NoWay(`המשוואה הזאת מתארת שני ישרים שנחתכים ולא עקומה אחת: ${asymptotes({ a: 1 / Math.sqrt(Math.abs(A)), b: 1 / Math.sqrt(Math.abs(B)), c, wide: true }).map((l) => lineTex(l).replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)").replace(/\\sqrt\{([^{}]*)\}/g, "√$1")).join(" ו-")}`);
    const wide = right / A > 0;
    const [a, b] = [Math.sqrt(Math.abs(right / A)), Math.sqrt(Math.abs(right / B))];
    return { kind: "hyperbola", q, c, a: wide ? a : b, b: wide ? b : a, wide };
  }
  if (right / A < -ZERO) throw new NoWay("אין נקודות שמקיימות את המשוואה הזאת: סכום של ריבועים שווה למספר שלילי");
  if (right / A < ZERO) throw new NoWay(`המשוואה הזאת מתארת רק נקודה אחת: (${written(c.x).expr.t === "num" ? c.x : c.x.toFixed(2)}, ${written(c.y).expr.t === "num" ? c.y : c.y.toFixed(2)})`);
  if (same(A, B)) return { kind: "circle", q, c, r: Math.sqrt(right / A) };
  return { kind: "ellipse", q, c, a: Math.sqrt(right / A), b: Math.sqrt(right / B) };
}

/** The coefficients of a second degree expression without xy, or null when it's something else. */
export function quadOf(e: Expr): Quad | null {
  const f = (x: number, y: number) => evaluate(e, { x, y });
  const E = f(0, 0);
  const [xp, xm, yp, ym] = [f(1, 0), f(-1, 0), f(0, 1), f(0, -1)];
  const q: Quad = [(xp + xm) / 2 - E, (yp + ym) / 2 - E, (xp - xm) / 2, (yp - ym) / 2, E];
  if (!q.every(Number.isFinite)) return null;
  for (const [x, y] of [[2, 3], [-1.7, 0.6], [3.3, -2.9], [0.4, 5.1]]) {
    const v = f(x, y);
    if (!(Math.abs(v - at(q, { x, y })) < 1e-8 * (1 + Math.abs(v)))) return null;
  }
  return q.map((c) => (Math.abs(c - Math.round(c)) < 1e-11 ? Math.round(c) : c)) as unknown as Quad;
}
export const at = (q: Quad, p: Pt) => q[0] * p.x ** 2 + q[1] * p.y ** 2 + q[2] * p.x + q[3] * p.y + q[4];
/** Is the point on the curve? */
export function on(c: Curve, p: Pt): boolean {
  if (c.kind === "graph") return same(c.f(p.x), p.y);
  const size = c.q.reduce((s, k, i) => s + Math.abs(k * [p.x ** 2, p.y ** 2, p.x, p.y, 1][i]), 0);
  return Math.abs(at(c.q, p)) < 1e-8 * (1 + size);
}

const letters = (e: Expr, out = new Set<string>()): Set<string> => {
  if (e.t === "var") out.add(e.name);
  else if (e.t === "neg") letters(e.a, out);
  else if (e.t === "bin") { letters(e.a, out); letters(e.b, out); }
  else if (e.t === "call") e.args.forEach((x) => letters(x, out));
  return out;
};

/** "y=2x+3", "x^2+y^2=25", "y^2=4x", "f(x)=…". What is typed is read as an equation in x and y. */
export function readCurve(latex: string): Read {
  const text = latex.trim().replace(/[.,;]\s*$/, "").replace(/^[a-zA-Z]\s*(\\left)?\(\s*x\s*(\\right)?\)\s*=/, "y=");
  if (!text) throw new NoWay("חסרה משוואה");
  const sides = text.split("=");
  if (sides.length !== 2 || sides.some((s) => !s.trim())) throw new NoWay("צריך משוואה אחת עם סימן שוויון, למשל x^2+y^2=25");
  const [L, R] = sides.map((s) => parseExpr(latexToGgb(s).ggb));
  const other = [...letters(L), ...letters(R)].find((l) => l !== "x" && l !== "y");
  if (other) throw new NoWay(`במשוואה צריכים להיות רק x ו-y, ויש בה גם ${other}`);
  const q = quadOf(bin("-", L, R));
  if (q) return { L, R, curve: curveOf(q), latex: `${tex(L)}=${tex(R)}` };
  if (L.t === "var" && L.name === "y" && !letters(R).has("y")) return { L, R, curve: { kind: "graph", f: (x) => evaluate(R, { x }) }, latex: `${tex(L)}=${tex(R)}` };
  // 1/x = y − 2: the denominators go first
  throw new NoWay("הכלי עובד עם ישר, מעגל, פרבולה, אליפסה והיפרבולה שהצירים שלהם מקבילים לצירי המערכת");
}

/** "(3,-1)", "3, -1" or "A(3,-1)". */
export function readPoint(text: string, name: string): Pt {
  const inner = text.trim().replace(/^[A-Za-z]?\s*\(([\s\S]*)\)$/, "$1");
  const parts = inner.split(/[,;]/);
  if (parts.length !== 2) throw new NoWay(`הנקודה ${name} צריכה להיות מהצורה (3, -1)`);
  return { x: need(parts[0], `x של ${name}`), y: need(parts[1], `y של ${name}`) };
}
