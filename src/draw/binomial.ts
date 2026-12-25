import { COLORS, line, rect, text, type Skeleton } from "../probability/shapes";

export function binomial(n: number, p: number): number[] {
  if (!Number.isInteger(n) || n < 1 || n > 200) throw new Error("מספר הניסויים צריך להיות שלם בין 1 ל-200");
  if (!(p >= 0 && p <= 1)) throw new Error("ההסתברות להצלחה צריכה להיות בין 0 ל-1");
  if (p === 0 || p === 1) return Array.from({ length: n + 1 }, (_, k) => Number(k === (p === 1 ? n : 0)));
  // logarithms keep C(n, k) from overflowing for large n
  let logC = 0;
  return Array.from({ length: n + 1 }, (_, k) => {
    if (k > 0) logC += Math.log(n - k + 1) - Math.log(k);
    return Math.exp(logC + k * Math.log(p) + (n - k) * Math.log(1 - p));
  });
}

export const inRange = (from: number, to: number) => (k: number) => k >= from && k <= to;
export const probability = (dist: readonly number[], test: (k: number) => boolean) => dist.reduce((s, x, k) => (test(k) ? s + x : s), 0);
/** P(A | B) for two conditions on the number of successes. */
export function conditional(dist: readonly number[], a: (k: number) => boolean, b: (k: number) => boolean): number | null {
  const given = probability(dist, b);
  return given > 0 ? probability(dist, (k) => a(k) && b(k)) / given : null;
}

export const round4 = (v: number) => String(Number(v.toFixed(4)));

/** Bar chart of P(X = k); the chosen values are drawn in another colour. `start` is the value of the first entry. */
export function buildBinomialChart(dist: readonly number[], chosen: (index: number) => boolean, start = 0): Skeleton[] {
  const last = dist.reduce((m, x, k) => (x > 1e-4 ? k : m), 0);
  const first = dist.findIndex((x) => x > 1e-4);
  const shown = dist.slice(first, last + 1);
  const w = Math.max(18, Math.min(46, 620 / shown.length));
  const h = 200;
  const max = Math.max(...shown);
  const width = shown.length * w;
  const out: Skeleton[] = [line(-10, h, width + 10, h, { width: 1 }), text(width + 24, h, "k", { size: 18 }), text(width / 2, -34, "P(X = k)", { size: 18 })];
  shown.forEach((x, i) => {
    const k = i + first;
    const height = (x / max) * (h - 10);
    out.push(rect(i * w + w * 0.12, h - height, w * 0.76, Math.max(1, height), { fill: chosen(k) ? "#a5d8ff" : "#e9ecef", stroke: chosen(k) ? COLORS.sets[0] : COLORS.grid }));
    out.push(text(i * w + w / 2, h + 16, String(k + start), { size: w < 26 ? 12 : 16 }));
    if (w >= 34) out.push(text(i * w + w / 2, h - height - 10, String(Number(x.toFixed(3))), { size: 12, color: COLORS.muted }));
  });
  return out;
}
