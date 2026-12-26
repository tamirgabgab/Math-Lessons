import { W } from "../analytic/curve";
import { paren } from "../progression/givens";
import { written } from "../steps/radical";
import { cross, dot, minus, norm, simplest, type Plane, type V3 } from "../vectors/common";
import { nice, readNumber } from "../draw/nice";
import { evaluate, parseExpr, variable, type Expr } from "../investigate/expr";
import { constant, scaled, total } from "../analysis/poly";
import { latexToGgb } from "../solve/latexToGgb";
import { NoWay, tex, type Solved } from "../steps/common";
import type { Scene } from "./scene";

/** An angle in degrees. */
const degreesExact = (a: number) => Math.abs(a * 8 - Math.round(a * 8)) < 1e-7;
const D = (a: number) => (degreesExact(a) ? `${nice(Math.round(a * 8) / 8, 3).latex.includes("frac") ? Number(a.toFixed(3)) : nice(a).latex}^{\\circ}` : `${Number(a.toFixed(2))}^{\\circ}`);
const eqD = (a: number) => (degreesExact(a) ? "=" : "\\approx ");

export { cross, dot, minus, norm, simplest, paren, W, D, eqD };
export type { Plane, V3 };
export interface SpaceAnswer extends Solved { question: string; scene: Scene }
export interface Line { p: V3; u: V3 }

export const exact = (v: number) => near0(v) || written(v).exact;
export const near0 = (v: number) => Math.abs(v) < 1e-9;
export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]].map((v) => (near0(v) ? 0 : v)) as unknown as V3;
export const same = (a: V3, b: V3) => norm(minus(a, b)) < 1e-8 * (1 + norm(a) + norm(b));
export const parallel = (a: V3, b: V3) => norm(cross(a, b)) < 1e-9 * (1 + norm(a) * norm(b));
export const at = (l: Line, t: number) => plus(l.p, l.u, t);
export const degrees = (cos: number) => (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
export const V = (a: V3) => `\\left(${a.map(W).join(",\\ ")}\\right)`;
export const eqW = (v: number) => `${exact(v) ? "=" : "\\approx "}${W(v)}`;
export const lineTex = (l: Line, t = "t") => `\\underline{x}=${V(l.p)}+${t}${V(l.u)}`;
const XYZ = ["x", "y", "z"].map(variable);
export const planeExpr = ({ n, d }: Plane): Expr => {
  const parts = n.map((c, i) => (near0(c) ? null : scaled(c, XYZ[i]))).filter((x): x is Expr => !!x);
  return total(near0(d) ? parts : [...parts, constant(d)]);
};
export const planeTex = (p: Plane) => `${tex(planeExpr(p))}=0`;
/** u·v written with its numbers. */
export const dotTex = (a: V3, b: V3) => a.map((x, i) => `${i ? paren(x) : W(x)}\\cdot ${paren(b[i])}`).join("+");
/** √(1² + 2² + 2²) */
export const normTex = (a: V3) => { const s = dot(a, a); return `\\sqrt{${a.map((x) => `${/^\d+$/.test(W(x)) ? W(x) : `\\left(${W(x)}\\right)`}^{2}`).join("+")}}${W(Math.sqrt(s)) === `\\sqrt{${W(s)}}` || !exact(s) ? eqW(Math.sqrt(s)) : `=\\sqrt{${W(s)}}${eqW(Math.sqrt(s))}`}`; };
/** Whole numbers without a common divisor, in the direction of a. */
export const direction = (a: V3): V3 => { const s = simplest(a); return dot(s, a) < 0 ? (s.map((x) => -x + 0) as unknown as V3) : s; };

const groups = (s: string) => [...s.replace(/\\left|\\right|\\,|\\ /g, "").matchAll(/\(([^()]*)\)/g)].map((m) => m[1]);
export function readPoint(raw: string, name: string): V3 {
  const s = raw.replace(/\\left|\\right/g, "").replace(/^\s*[A-Z]'?\s*=?\s*(?=\()/, "").trim().replace(/^\(|\)$/g, "");
  const parts = s.split(/[,;]/).map((x) => readNumber(x));
  if (parts.length !== 3 || parts.some((x) => x === null)) throw new NoWay(`${name}: צריך שלושה מספרים עם פסיקים, למשל 1, 2, -3`);
  return parts as unknown as V3;
}
/** "(1,0,2)+t(2,1,-1)", or two points: "(1,0,2) (3,1,1)". */
export function readLine(raw: string, name: string): Line {
  const g = groups(raw);
  if (g.length !== 2) throw new NoWay(`${name}: כותבים (1,0,2)+t(2,1,-1), או שתי נקודות: (1,0,2) (3,1,1)`);
  const [a, b] = g.map((x) => readPoint(x, name));
  const u = /[tsλ]|\\lambda/.test(raw) ? b : minus(b, a);
  if (norm(u) < 1e-9) throw new NoWay(`${name}: וקטור הכיוון לא יכול להיות אפס`);
  return { p: a, u: /[tsλ]|\\lambda/.test(raw) ? u : direction(u) };
}
/** "2x-y+2z=6", or three points. */
export function readPlane(raw: string, name: string): Plane & { points?: [V3, V3, V3] } {
  const g = groups(raw);
  if (!raw.includes("=") && g.length === 3) {
    const [a, b, c] = g.map((x) => readPoint(x, name));
    const n = cross(minus(b, a), minus(c, a));
    if (norm(n) < 1e-9) throw new NoWay("שלוש הנקודות על ישר אחד, ולכן הן לא קובעות מישור");
    const s = simplest(n);
    return { n: s, d: -dot(s, a) + 0, points: [a, b, c] };
  }
  const how = `${name}: כותבים משוואה, למשל 2x-y+2z=6, או שלוש נקודות: (1,0,0) (0,2,0) (0,0,3)`;
  const sides = raw.split("=");
  if (sides.length !== 2) throw new NoWay(how);
  let f: (x: number, y: number, z: number) => number;
  try {
    const [L, R] = sides.map((s) => parseExpr(latexToGgb(s).ggb));
    f = (x, y, z) => evaluate(L, { x, y, z }) - evaluate(R, { x, y, z });
  } catch {
    throw new NoWay(how);
  }
  const d = f(0, 0, 0);
  const n: V3 = [f(1, 0, 0) - d, f(0, 1, 0) - d, f(0, 0, 1) - d];
  if (![d, ...n].every(Number.isFinite) || Math.abs(f(2, -3, 5) - (2 * n[0] - 3 * n[1] + 5 * n[2] + d)) > 1e-9) throw new NoWay(how);
  if (norm(n) < 1e-9) throw new NoWay(`${name}: אין במשוואה x, y או z`);
  return { n: n.map((x) => x + 0) as unknown as V3, d: d + 0 };
}
export const value = (p: Plane, a: V3) => dot(p.n, a) + p.d;
export const onPlane = (p: Plane, a: V3) => Math.abs(value(p, a)) < 1e-8 * (1 + norm(p.n) * (1 + norm(a)));
