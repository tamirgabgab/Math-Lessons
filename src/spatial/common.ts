import { eq, W } from "../analytic/curve";
import { Notes, NoWay } from "../steps/common";

/** Vectors of three numbers: arithmetic, how they are written, and the steps that many questions share. */

export type V3 = readonly [number, number, number];
export interface Plane { n: V3; d: number }

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** a + k·b */
export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
export const times = (k: number, a: V3): V3 => [k * a[0] + 0, k * a[1] + 0, k * a[2] + 0];
export const norm = (a: V3) => Math.sqrt(dot(a, a));
export const zero = (v: number) => Math.abs(v) < 1e-9;
export const isZero = (a: V3) => norm(a) < 1e-9;
export const parallel = (a: V3, b: V3) => norm(cross(a, b)) < 1e-9 * (1 + norm(a) * norm(b));

const r = String.raw;
export { eq, W };
export const vec = (a: V3) => r`\left(${a.map((x) => W(x)).join(",\\ ")}\right)`;
/** The letter with the line under it. */
export const under = (name: string) => r`\underline{${name}}`;
export const arrow = (name: string) => r`\overrightarrow{${name}}`;
const isLongSum = (s: string) => /[+-]/.test(s.replace(/\{[^{}]*\}/g, "").slice(1));
export const paren = (v: number) => { const s = W(v); return s.startsWith("-") || isLongSum(s) ? r`\left(${s}\right)` : s; };

/** Σ k·name as it's written by hand: ½u − v, 3 + 2t. A term without a name is a number. */
export function combo(terms: readonly (readonly [number, string])[]): string {
  const live = terms.filter(([k]) => !zero(k));
  if (!live.length) return "0";
  return live.map(([k, name], i) => {
    const size = W(Math.abs(k));
    const body = !name ? size : size === "1" ? name : `${isLongSum(size) ? r`\left(${size}\right)` : size}${/^\d/.test(name) ? r`\cdot ` : ""}${name}`;
    return `${k < 0 ? "-" : i ? "+" : ""}${body}`;
  }).join("");
}
/** What stands under a root, and its value when that is something else. */
export const root = (square: number) => { const [s, v] = [r`\sqrt{${W(square)}}`, eq(Math.sqrt(square))]; return v === `=${s}` ? s : s + v; };

export const degrees = (c: number) => (Math.acos(Math.min(1, Math.max(-1, c))) * 180) / Math.PI;
export const degreesTex = (d: number) => r`${Math.abs(d - Number(d.toFixed(2))) < 1e-7 ? "=" : r`\approx `}${Number(d.toFixed(2))}^{\circ}`;

/** a = b = c, without a part that repeats the one before it. */
export const chain = (...parts: string[]) => parts.filter((p, i) => p !== parts[i - 1]).join("=");
/** 4/5, or 6/3 = 2 */
export const quotient = (a: number, b: number) => { const [s, v] = [r`\frac{${W(a)}}{${W(b)}}`, a === 0 || zero(a) ? "=0" : eq(a / b)]; return v === `=${s}` ? s : s + v; };

/** Divides a vector of whole numbers by their common divisor. Fractions are cleared first. */
export function simplest(a: V3): V3 {
  let v = a;
  for (const k of [2, 3, 4, 5, 6, 8, 10, 12]) if (!v.every((x) => zero(x - Math.round(x)))) { const w = times(k, a); if (w.every((x) => zero(x - Math.round(x)))) v = w; }
  if (!v.every((x) => zero(x - Math.round(x)))) return a;
  const g = v.map(Math.round).reduce((x, y) => { let [p, q] = [Math.abs(x), Math.abs(y)]; while (q) [p, q] = [q, p % q]; return p; }, 0) || 1;
  const s = (v.find((x) => !zero(x)) ?? 1) < 0 ? -1 : 1;
  return v.map((x) => (s * Math.round(x)) / g + 0) as unknown as V3;
}
export function planeThrough(a: V3, b: V3, c: V3): Plane {
  const n = cross(minus(b, a), minus(c, a));
  if (isZero(n)) throw new NoWay("שלוש הנקודות על ישר אחד, ולכן הן לא קובעות מישור");
  const s = simplest(n);
  return { n: s, d: -dot(s, a) + 0 };
}
export const pointPlane = (p: V3, { n, d }: Plane) => Math.abs(dot(n, p) + d) / norm(n);

// ---------- steps that many questions use ----------

const squares = (v: V3) => v.map((x) => `${paren(x)}^2`).join("+");
export function lengthOf(name: string, v: V3, notes: Notes, why = "אורך הווקטור"): number {
  notes.say(why, r`|${name}|=\sqrt{${squares(v)}}=${root(dot(v, v))}`);
  return norm(v);
}
export const dotTex = (a: V3, b: V3) => a.map((x, i) => r`${i ? paren(x) : W(x)}\cdot ${paren(b[i])}`).join("+");
/** The angle from the scalar product. */
export function angleOf(a: string, b: string, u: V3, v: V3, notes: Notes) {
  const [s, cos] = [dot(u, v), dot(u, v) / (norm(u) * norm(v))];
  notes.say("הזווית לפי המכפלה הסקלרית", r`\cos\alpha=\frac{${a}\cdot ${b}}{|${a}|\,|${b}|}=\frac{${W(s)}}{${W(norm(u))}\cdot ${W(norm(v))}}${zero(cos) ? "=0" : eq(cos)}`);
  notes.say("הזווית", r`\alpha${degreesTex(degrees(cos))}`);
}
/** The vector product, and a shorter vector in the same direction. */
export function normalOf(a: string, b: string, u: V3, v: V3, notes: Notes, shorten = true): V3 {
  const n = cross(u, v);
  const part = (i: number, j: number) => r`${W(u[i])}\cdot ${paren(v[j])}-${paren(u[j])}\cdot ${paren(v[i])}`;
  notes.say("מכפלה וקטורית: וקטור שמאונך לשניהם", r`${a}\times ${b}=\left(${part(1, 2)},\ ${part(2, 0)},\ ${part(0, 1)}\right)=${vec(n)}`);
  const s = simplest(n);
  if (!shorten || isZero(n)) return n;
  if (!isZero(minus(s, n))) notes.say("רק הכיוון חשוב, ולכן בוחרים וקטור פשוט יותר באותו כיוון", r`\underline{n}=${vec(s)}`);
  else notes.aside("זה הנורמל", r`\underline{n}=${vec(s)}`);
  return s;
}
const row = (a: readonly number[], names: readonly string[]) => `${combo(names.map((x, i) => [a[i], x] as const))}=${W(a[names.length])}`;

/**
 * A linear system, each row [a₁, …, aₙ, b], by substitution. Returns null when there is no solution.
 * The callers know that the solution is unique.
 */
export function solveLinear(rows: readonly (readonly number[])[], names: readonly string[], notes: Notes): number[] | null {
  const n = names.length;
  let live = rows.map((x) => [...x]);
  const once = (list: readonly number[][]) => list.filter((a, i) => !list.slice(0, i).some((b) => a.every((x, j) => zero(x - b[j]))));
  const found: (number | null)[] = names.map(() => null);
  const kept: { i: number; row: number[] }[] = [];
  const unknowns = (a: readonly number[]) => names.map((_, i) => i).filter((i) => !zero(a[i]));
  const put = (i: number, v: number) => { live = live.map((a) => a.map((x, j) => (j === i ? 0 : j === n ? x - a[i] * v : x))); };
  const show = (all: readonly number[][]) => { const list = once(all); return (list.length === 1 ? row(list[0], names) : r`\begin{cases}${list.map((a) => row(a, names)).join(r`\\`)}\end{cases}`); };
  notes.say("מסדרים: הנעלמים באגף שמאל", show(live.filter((a) => unknowns(a).length || !zero(a[n]))));
  while (live.length) {
    const bad = live.find((a) => !unknowns(a).length && !zero(a[n]));
    if (bad) {
      notes.say("סתירה, ולכן אין פתרון", r`0=${W(bad[n])}\ \times`);
      return null;
    }
    live = live.filter((a) => unknowns(a).length);
    if (!live.length) break;
    const one = live.find((a) => unknowns(a).length === 1);
    if (one) {
      const [i] = unknowns(one);
      found[i] = one[n] / one[i] + 0;
      notes.say("משוואה עם נעלם אחד", `${names[i]}=${W(found[i])}`);
      put(i, found[i]!);
      const rest = live.filter((a) => unknowns(a).length || !zero(a[n]));
      if (rest.length) notes.say("מציבים בשאר המשוואות", show(rest));
      continue;
    }
    // the unknown that is easiest to isolate
    const options = live.flatMap((a) => unknowns(a).map((i) => ({ a, i, cost: unknowns(a).length * 10 + (zero(Math.abs(a[i]) - 1) ? 0 : 5) + (a[i] < 0 ? 1 : 0) })));
    const best = options.reduce((x, y) => (y.cost < x.cost ? y : x));
    const line = best.a.map((x) => x / best.a[best.i]);
    kept.unshift({ i: best.i, row: line });
    notes.say(`מבודדים את $${names[best.i]}$`, `${names[best.i]}=${combo([[line[n], ""], ...names.flatMap((x, j) => (j === best.i ? [] : [[-line[j], x] as const]))])}`);
    live = live.filter((a) => a !== best.a).map((a) => a.map((x, j) => x - a[best.i] * line[j]));
    const rest = live.filter((a) => unknowns(a).length || !zero(a[n]));
    if (rest.length) notes.say("מציבים במשוואות האחרות", show(rest));
  }
  for (const { i, row: a } of kept) {
    found[i] = a[n] - names.reduce((s, _, j) => (j === i ? s : s + a[j] * (found[j] ?? 0)), 0) + 0;
    notes.say("מציבים בחזרה", `${names[i]}=${W(found[i])}`);
  }
  return found.map((x) => x ?? 0);
}
