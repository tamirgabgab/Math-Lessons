import { constant, termsOf, total } from "../analysis/poly";
import { tex } from "../multi/common";
import { fraction } from "../steps/common";

export type Matrix2 = readonly [readonly [number, number], readonly [number, number]];
export interface Eigen { tr: number; det: number; disc: number; /** Real: both. Complex: the real part and β > 0. */ l1: number; l2: number; complex: boolean }
const clean = (v: number) => (Math.abs(v) < 1e-10 ? 0 : v);
export function eigenOf([[a, b], [c, d]]: Matrix2): Eigen {
  const [tr, det] = [clean(a + d), clean(a * d - b * c)];
  const disc = clean((a - d) ** 2 + 4 * b * c);
  const s = Math.sqrt(Math.abs(disc)) / 2;
  return disc < 0 ? { tr, det, disc, l1: tr / 2, l2: s, complex: true } : { tr, det, disc, l1: clean(tr / 2 - s), l2: clean(tr / 2 + s), complex: false };
}
export type Stability = "stable" | "unstable" | "neutral" | "open";
export interface Kind { name: string; stability: Stability; /** Is the linear part enough for a nonlinear system? */ sure: boolean }
/** What the origin is for X' = AX. */
export function kindOf(A: Matrix2): Kind {
  const { tr, det, disc } = eigenOf(A);
  if (det < 0) return { name: "אוכף", stability: "unstable", sure: true };
  if (det === 0) return { name: tr === 0 && !A.flat().some((v) => Math.abs(v) > 1e-10) ? "כל נקודה היא שיווי משקל" : "ישר שלם של נקודות שיווי משקל", stability: tr < 0 ? "neutral" : A.flat().some((v) => Math.abs(v) > 1e-10) ? "unstable" : "neutral", sure: false };
  if (disc < 0) return tr === 0 ? { name: "מרכז", stability: "neutral", sure: false } : { name: "מוקד (ספירלה)", stability: tr < 0 ? "stable" : "unstable", sure: true };
  const star = disc === 0 && Math.abs(A[0][1]) < 1e-10 && Math.abs(A[1][0]) < 1e-10;
  return { name: disc > 0 ? "צומת" : star ? "צומת כוכב" : "צומת מנוון", stability: tr < 0 ? "stable" : "unstable", sure: true };
}
export const STABILITY: Record<Stability, string> = { stable: "יציב אסימפטוטית", unstable: "לא יציב", neutral: "יציב, אבל לא אסימפטוטית", open: "לא הוכרע" };
export const kindText = (k: Kind) => (k.name === "מרכז" || !/^ישר|^כל/.test(k.name) ? `${k.name}, ${STABILITY[k.stability]}` : k.name);

/** −1 − √2 and not −(1 + √2). */
export const write = (v: number) => tex(total(termsOf(constant(Math.abs(v) < 1e-11 ? 0 : v))));
const n = write;
export const matrixTex = (A: readonly (readonly number[])[]) => `\\begin{pmatrix}${A.map((r) => r.map(n).join("&")).join("\\\\")}\\end{pmatrix}`;
export const columnTex = (parts: readonly string[]) => `\\begin{pmatrix}${parts.join("\\\\")}\\end{pmatrix}`;
/** λ₁ and λ₂, or α ± βi. */
export function eigenTex({ tr, l1, l2, complex, disc }: Eigen): string {
  const s = Math.sqrt(Math.abs(disc)) / 2;
  if (disc > 0 && !fraction(s, 200)) return `\\lambda_{1,2}=${tr ? n(tr / 2) : ""}\\pm ${n(s)}`;
  if (!complex) return disc === 0 ? `\\lambda_1=\\lambda_2=${n(l1)}` : `\\lambda_1=${n(l1)},\\quad\\lambda_2=${n(l2)}`;
  const i = l2 === 1 ? "i" : `${n(l2)}i`;
  return `\\lambda_{1,2}=${l1 ? n(l1) : ""}\\pm ${i}`;
}
/** λ² − tr λ + det */
export const charTex = ({ tr, det }: Eigen, v = "\\lambda ") => {
  const part = (c: number, what: string) => (c === 0 ? "" : `${c < 0 ? "-" : "+"}${Math.abs(c) === 1 && what ? "" : n(Math.abs(c))}${what}`);
  return `${v}^2${part(-tr, v)}${part(det, "")}`;
};
