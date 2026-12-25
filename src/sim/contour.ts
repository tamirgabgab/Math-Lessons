import type { P } from "./svg";

/** Level curves of a function on a rectangle, by marching squares. Everything is in the units of the axes. */
export type Fn2 = (x: number, y: number) => number;
export interface Grid { left: number; right: number; bottom: number; top: number; nx: number; ny: number }

const sample = (f: Fn2, g: Grid) => Array.from({ length: g.ny + 1 }, (_, j) => Array.from({ length: g.nx + 1 }, (_, i) => f(g.left + ((g.right - g.left) * i) / g.nx, g.bottom + ((g.top - g.bottom) * j) / g.ny)));

export interface Field { f: Fn2; grid: Grid; z: number[][]; sorted: number[] }
export function field(f: Fn2, grid: Grid): Field {
  const z = sample(f, grid);
  return { f, grid, z, sorted: z.flat().filter(Number.isFinite).sort((a, b) => a - b) };
}

/** The curves f = c, as chains of points. A closed curve ends where it began. */
export function level({ f, grid: g, z }: Field, c: number): P[][] {
  const [w, h] = [(g.right - g.left) / g.nx, (g.top - g.bottom) / g.ny];
  // a corner that lies exactly on the curve is moved a little, so that a curve never passes through a corner
  const v = (i: number, j: number) => { const d = z[j][i] - c; return d === 0 ? 1e-12 : d; };
  const points = new Map<string, P>();
  const next = new Map<string, string[]>();
  const link = (a: string, b: string) => { for (const [p, q] of [[a, b], [b, a]]) { const list = next.get(p); if (list) list.push(q); else next.set(p, [q]); } };
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const [p, q, r, s] = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)];
    if (!Number.isFinite(p + q + r + s)) continue;
    const [x, y] = [g.left + i * w, g.bottom + j * h];
    const spread = Math.max(p, q, r, s) - Math.min(p, q, r, s);
    const cross: string[] = [];
    const add = (key: string, u: number, t: number, at: (k: number) => P) => {
      if (u * t > 0) return;
      // halving along the side: the ends of the side have opposite signs
      let [lo, hi] = [0, 1];
      let here = at(0.5);
      for (let k = 0; k < 14; k++) {
        const d = f(here[0], here[1]) - c;
        if (d === 0) break;
        if (d * u > 0) lo = (lo + hi) / 2; else hi = (lo + hi) / 2;
        here = at((lo + hi) / 2);
      }
      // the sign also changes across a pole or a jump, but there is no curve there
      if (!(Math.abs(f(here[0], here[1]) - c) < spread * 0.02)) return;
      points.set(key, here);
      cross.push(key);
    };
    add(`h${i},${j}`, p, q, (k) => [x + k * w, y]);
    add(`v${i + 1},${j}`, q, r, (k) => [x + w, y + k * h]);
    add(`h${i},${j + 1}`, s, r, (k) => [x + k * w, y + h]);
    add(`v${i},${j}`, p, s, (k) => [x, y + k * h]);
    if (cross.length === 2) link(cross[0], cross[1]);
    // a saddle: the middle decides which sides are joined
    else if (cross.length === 4) {
      const same = (f(x + w / 2, y + h / 2) - c) * p > 0;
      link(cross[0], cross[same ? 1 : 3]);
      link(cross[2], cross[same ? 3 : 1]);
    }
  }
  const used = new Set<string>();
  const chains: P[][] = [];
  const walk = (start: string) => {
    const chain = [points.get(start)!];
    used.add(start);
    for (let now = start; ;) {
      const on = next.get(now)!.find((k) => !used.has(k));
      if (!on) { if (chain.length > 2 && next.get(now)!.includes(start)) chain.push(chain[0]); break; }
      used.add(on);
      chain.push(points.get(on)!);
      now = on;
    }
    chains.push(chain);
  };
  // open curves first, from an end
  for (const [k, list] of next) if (list.length === 1 && !used.has(k)) walk(k);
  for (const k of next.keys()) if (!used.has(k)) walk(k);
  return chains;
}

/** Round levels that show the shape of f, without the few values that run off to infinity. */
export function levels({ sorted }: Field, count = 9): number[] {
  if (!sorted.length) return [];
  const q = (t: number) => sorted[Math.round((sorted.length - 1) * t)];
  const [lo, hi] = [q(0.02), q(0.9)];
  if (hi - lo < 1e-12) return [];
  const raw = (hi - lo) / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = p * ([1, 2, 5].find((k) => k * p >= raw) ?? 10);
  const out: number[] = [];
  for (let k = Math.ceil(lo / step); k * step <= hi && out.length < 14; k++) out.push(Number((k * step).toPrecision(10)));
  return out;
}
