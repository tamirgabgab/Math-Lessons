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
const mod = (k: number) => ((k % SAMPLES) + SAMPLES) % SAMPLES;

export function seriesOf(path: Line): Series {
  const z = even(path, SAMPLES);
  const c = Array.from({ length: 2 * MOST + 1 }, (_, i): P => {
    const n = i - MOST;
    let [re, im] = [0, 0];
    z.forEach(([x, y], j) => { const k = mod(n * j); re += x * COS[k] + y * SIN[k]; im += y * COS[k] - x * SIN[k]; });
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
/** S_N at every point of the line, term after term, so that a bigger N goes on from a smaller one. */
export function sums({ c, z }: Series, N: number): P[] {
  return z.map((_, j) => {
    let [x, y] = [0, 0];
    for (let n = -N; n <= N; n++) { const [re, im] = c[MOST + n]; const k = mod(n * j); x += re * COS[k] - im * SIN[k]; y += re * SIN[k] + im * COS[k]; }
    return [x, y];
  });
}
export const radius = ([x, y]: P) => Math.hypot(x, y);
/** How good S_N is: the greatest distance from the drawing, and how much of the drawing is in the sum (by Parseval). */
export function quality(s: Series, N: number, S = sums(s, N)): { far: number; share: number } {
  const [cx, cy] = s.c[MOST];
  const all = s.z.reduce((sum, [x, y]) => sum + (x - cx) ** 2 + (y - cy) ** 2, 0) / s.z.length;
  const inside = order(N).slice(1).reduce((sum, n) => sum + radius(s.c[MOST + n]) ** 2, 0);
  return { far: Math.max(...s.z.map((p, j) => Math.hypot(p[0] - S[j][0], p[1] - S[j][1]))), share: all ? Math.min(1, inside / all) : 1 };
}
