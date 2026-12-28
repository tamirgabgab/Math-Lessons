import { amount, isExact, isPre, scaled, tidy, unit } from "../physics/core";

/** Complex numbers as they are written in circuits: j and not i, and an angle in degrees. A direct current is a number with no imaginary part. */
export interface Cx { re: number; im: number }
export const cx = (re: number, im = 0): Cx => ({ re, im });
export const J = cx(0, 1);
export const polar = (r: number, degrees: number): Cx => cx(r * Math.cos((degrees * Math.PI) / 180), r * Math.sin((degrees * Math.PI) / 180));
export const add = (...list: Cx[]): Cx => list.reduce((s, z) => cx(s.re + z.re, s.im + z.im), cx(0));
export const neg = (z: Cx): Cx => cx(-z.re || 0, -z.im || 0);
export const sub = (a: Cx, b: Cx): Cx => cx(a.re - b.re, a.im - b.im);
export const mul = (a: Cx, b: Cx): Cx => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const div = (a: Cx, b: Cx): Cx => { const d = b.re * b.re + b.im * b.im; return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
export const inv = (z: Cx): Cx => div(cx(1), z);
export const conj = (z: Cx): Cx => cx(z.re, -z.im || 0);
export const abs = (z: Cx) => Math.hypot(z.re, z.im);
export const arg = (z: Cx) => tidy((Math.atan2(clean(z).im, clean(z).re) * 180) / Math.PI, 180);
/** Drops the part that is only a round-off. */
export const clean = (z: Cx, size = 0): Cx => { const s = Math.max(abs(z), size); return cx(tidy(z.re, s), tidy(z.im, s)); };
export const near = (a: Cx, b: Cx, size = 0) => abs(sub(a, b)) <= 1e-7 * (abs(a) + abs(b) + size) + 1e-300;
export const isReal = (z: Cx) => clean(z).im === 0;

/** 3+j4. */
export function rect(z: Cx): string {
  const { re, im } = clean(z);
  if (!im) return amount(re);
  const j = `j${Math.abs(im) === 1 ? "" : amount(Math.abs(im))}`;
  return re ? `${amount(re)}${im < 0 ? "-" : "+"}${j}` : `${im < 0 ? "-" : ""}${j}`;
}
export const angle = (z: Cx) => { const a = amount(arg(z)); return `${a.includes("^") ? `{${a}}` : a}^{\\circ}`; };
export const phasor = (z: Cx, u = "") => (isReal(z) && z.re >= 0 ? `${amount(clean(z).re)}${unit(u)}` : `${amount(abs(z))}\\angle{${angle(z)}}${unit(u)}`);
/** In a product or as a denominator that isn't alone. */
export const paren = (z: Cx) => { const c = clean(z); return (c.re && c.im) || c.re < 0 || (!c.re && c.im < 0) ? `\\left(${rect(z)}\\right)` : rect(z); };
export const exact = (z: Cx) => { const c = clean(z); return isExact(c.re) && isExact(c.im); };

/** "=5 A" for a direct current, and both forms for a phasor. */
export function eq(z: Cx, u: string): string {
  const c = clean(z);
  if (!c.im) return isPre(c.re, u);
  // one prefix for the two parts
  const [m, name] = scaled(abs(c), u);
  const k = m / abs(c);
  const w = cx(c.re * k, c.im * k);
  const form = rect(w);
  const flat = `${exact(w) ? "=" : "\\approx "}${c.re && c.im ? `\\left(${form}\\right)` : form}${unit(name)}`;
  return `${flat}${isExact(m) && isExact(arg(c)) ? "=" : "\\approx "}${amount(m)}\\angle{${angle(c)}}${unit(name)}`;
}

/** Solves Ax = b. null when there isn't exactly one solution. */
export function gauss(A: Cx[][], b: Cx[]): Cx[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (abs(M[i][c]) > abs(M[p][c])) p = i;
    const size = Math.max(...A.map((row) => abs(row[c])), 1e-300);
    if (abs(M[p][c]) <= 1e-11 * size) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let i = 0; i < n; i++) {
      if (i === c) continue;
      const f = div(M[i][c], M[c][c]);
      for (let k = c; k <= n; k++) M[i][k] = sub(M[i][k], mul(f, M[c][k]));
    }
  }
  return M.map((row, i) => div(row[n], row[i]));
}
