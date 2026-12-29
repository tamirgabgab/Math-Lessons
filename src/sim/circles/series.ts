import type { P } from "../svg";
import { even, type Line } from "./trace";

/** The complex Fourier series of a closed line, as sums over many points of it: c_n = (1/M)·Σ z_j·e^{−2πi·n·j/M}. */
export interface Series { z: P[]; /** c_n is at MOST + n. */ c: P[] }
export const MOST = 150;
export const SAMPLES = 2048;

/** The order in which the circles are joined: 0, 1, −1, 2, −2, … */
export const order = (N: number) => Array.from({ length: 2 * N + 1 }, (_, i) => (i % 2 ? (i + 1) / 2 : -i / 2 + 0));

const COS = Array.from({ length: SAMPLES }, (_, k) => Math.cos((2 * Math.PI * k) / SAMPLES));
const SIN = Array.from({ length: SAMPLES }, (_, k) => Math.sin((2 * Math.PI * k) / SAMPLES));
const mod = (k: number) => k & (SAMPLES - 1); // SAMPLES is a power of 2

export function seriesOf(path: Line): Series {
  const z = even(path, SAMPLES);
  const c = Array.from({ length: 2 * MOST + 1 }, (_, i): P => {
    const n = i - MOST;
    let [re, im] = [0, 0];
    for (let j = 0; j < z.length; j++) { const p = z[j]; const k = mod(n * j); re += p[0] * COS[k] + p[1] * SIN[k]; im += p[1] * COS[k] - p[0] * SIN[k]; }
    return [re / z.length, im / z.length];
  });
  return { z, c };
}
/** c_n·e^{2πi·n·t} */
export function turned([re, im]: P, n: number, t: number): P {
  const [a, b] = [Math.cos(2 * Math.PI * n * t), Math.sin(2 * Math.PI * n * t)];
  return [re * a - im * b, re * b + im * a];
}
/** The ends of the circles at the time t, from the origin: the last one is S_N(t). */
export function chain({ c }: Series, N: number, t: number): P[] {
  let [x, y] = [0, 0];
  return order(N).map((n): P => { const [a, b] = turned(c[MOST + n], n, t); return [(x += a), (y += b)]; });
}
let last: { s: Series; N: number; path: P[] } | null = null;
/** S_N at every point of the line. A bigger N goes on from the last one. */
export function sums(s: Series, N: number): P[] {
  const known = last?.s === s && last.N <= N ? last : null;
  const path = s.z.map((_, j): P => {
    let [x, y] = known?.path[j] ?? [0, 0];
    const add = (n: number) => { const c = s.c[MOST + n]; const k = mod(n * j); x += c[0] * COS[k] - c[1] * SIN[k]; y += c[0] * SIN[k] + c[1] * COS[k]; };
    for (let n = known ? known.N + 1 : 0; n <= N; n++) { add(n); if (n) add(-n); }
    return [x, y];
  });
  last = { s, N, path };
  return path;
}
export const radius = ([x, y]: P) => Math.hypot(x, y);
/** How good S_N is: the greatest distance from the drawing, and how much of the drawing is in the sum (by Parseval). */
export function quality(s: Series, N: number, S = sums(s, N)): { far: number; share: number } {
  const [cx, cy] = s.c[MOST];
  const all = s.z.reduce((sum, [x, y]) => sum + (x - cx) ** 2 + (y - cy) ** 2, 0) / s.z.length;
  const inside = order(N).slice(1).reduce((sum, n) => sum + radius(s.c[MOST + n]) ** 2, 0);
  return { far: Math.max(...s.z.map((p, j) => Math.hypot(p[0] - S[j][0], p[1] - S[j][1]))), share: all ? Math.min(1, inside / all) : 1 };
}
