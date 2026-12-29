import { field, level } from "../contour";
import type { P } from "../svg";

/**
 * A drawing as one closed line, which is what a Fourier series can follow. A drawing is a list of lines, each kept as whole
 * numbers from 0 to 999 with y down: "x,y x,y|x,y …". A picture is kept as grey levels, so that what counts as dark can change later.
 */
export type Line = P[];
export const SIDE = 999;

const size = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const long = (l: Line) => l.slice(1).reduce((sum, p, i) => sum + size(p, l[i]), 0);

export const readLines = (text: string): Line[] =>
  text.split("|").map((l) => l.trim().split(/\s+/).map((p) => p.split(",").map(Number) as unknown as P).filter((p) => p.length === 2 && p.every(Number.isFinite))).filter((l) => l.length > 1);

/** Points at even distances along a line. */
export function even(l: Line, count: number): Line {
  const step = long(l) / count;
  if (!step) return [l[0]];
  const out: P[] = [];
  let at = 0; // how far the start of this side is
  let next = 0;
  for (let i = 1; i < l.length; i++) {
    const side = size(l[i], l[i - 1]);
    for (; out.length < count && next <= at + side; next += step) {
      const k = side ? (next - at) / side : 0;
      out.push([l[i - 1][0] + k * (l[i][0] - l[i - 1][0]), l[i - 1][1] + k * (l[i][1] - l[i - 1][1])]);
    }
    at += side;
  }
  return out;
}

/** Lines in any units (y down) as text, in a square that they fill. Long drawings keep about `most` points. */
export function writeLines(lines: readonly Line[], most = 700): string {
  const all = lines.flat();
  if (!all.length) return "";
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  // not Math.min(...xs): a long drawing has more points than a call may have arguments
  const [left, right, top, bottom] = [xs.reduce((a, b) => Math.min(a, b)), xs.reduce((a, b) => Math.max(a, b)), ys.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.max(a, b))];
  const k = SIDE / (Math.max(right - left, bottom - top) || 1);
  const [dx, dy] = [(SIDE - k * (right - left)) / 2, (SIDE - k * (bottom - top)) / 2];
  const whole = lines.reduce((sum, l) => sum + long(l), 0) || 1;
  return lines.map((l) => {
    const count = Math.max(4, Math.round((most * long(l)) / whole));
    return [...(l.length > count ? [...even(l, count), l[l.length - 1]] : l)].map(([x, y]) => `${Math.round(dx + k * (x - left))},${Math.round(dy + k * (y - top))}`).filter((p, i, list) => p !== list[i - 1]).join(" ");
  }).filter((l) => l.includes(" ")).join("|");
}

/** A line that Excalidraw bends through its points. */
export const curved = (l: Line): Line => l.flatMap((p, i): Line => {
  if (!i) return [p];
  const [a, b, c, d] = [l[i - 2] ?? l[i - 1], l[i - 1], p, l[i + 1] ?? p];
  return Array.from({ length: 8 }, (_, j): P => {
    const t = (j + 1) / 8;
    const at = (k: 0 | 1) => (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) / 2;
    return [at(0), at(1)];
  });
});

/** A closed line stays, and an open one goes back the way it came, so that no other line is added. */
export function closed(l: Line): Line {
  const near = size(l[0], l[l.length - 1]) <= 0.06 * long(l);
  return near ? [...l, l[0]] : [...l, ...l.slice(0, -1).reverse()];
}

/** All the lines as one closed line. The nearest ones are joined by a bridge, which is passed in both directions. */
export function joined(lines: readonly Line[]): { path: Line; bridges: [P, P][] } {
  // enough points for a bridge to start near the right place
  const loops = lines.map((l) => { const c = closed(l); return [...even(c, Math.max(8, Math.min(400, Math.round(long(c) / 8)))), c[0]]; });
  if (!loops.length) return { path: [], bridges: [] };
  let path = loops[0];
  const bridges: [P, P][] = [];
  const near = loops.map(() => ({ d: Infinity, from: loops[0][0], to: 0 }));
  const wait = new Set(loops.keys());
  wait.delete(0);
  for (let added = 0; wait.size; ) {
    for (const j of wait) loops[added].forEach((p) => loops[j].forEach((q, to) => { const d = size(p, q); if (d < near[j].d) near[j] = { d, from: p, to }; }));
    added = [...wait].reduce((a, b) => (near[b].d < near[a].d ? b : a));
    wait.delete(added);
    const { from, to } = near[added];
    const i = path.indexOf(from);
    const loop = loops[added];
    bridges.push([from, loop[to]]);
    path = [...path.slice(0, i + 1), ...loop.slice(to, -1), ...loop.slice(0, to + 1), ...path.slice(i)];
  }
  return { path, bridges };
}

// ---------- a picture ----------

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ+-";
/** Grey levels from 0 (black) to 1, row after row: "120x90:…", a letter for each point. */
export const writeGrey = (w: number, h: number, grey: ArrayLike<number>) => `${w}x${h}:${Array.from(grey, (g) => DIGITS[Math.round(Math.min(1, Math.max(0, g)) * 63)]).join("")}`;
export function readGrey(text: string): { w: number; h: number; grey: number[] } | null {
  const [, w, h, all] = /^(\d+)x(\d+):(.*)$/.exec(text) ?? [];
  return all && all.length === Number(w) * Number(h) ? { w: Number(w), h: Number(h), grey: Array.from(all, (c) => Math.max(0, DIGITS.indexOf(c)) / 63) } : null;
}

/** The level that divides the picture best into dark and light (Otsu's method). */
export function threshold(grey: readonly number[]): number {
  const bins = Array(64).fill(0) as number[];
  for (const g of grey) bins[Math.round(g * 63)]++;
  const total = bins.reduce((sum, n, i) => sum + n * i, 0);
  let [best, from, to, count, sum] = [-1, 31, 31, 0, 0];
  bins.forEach((n, i) => {
    count += n;
    sum += n * i;
    if (!count || count === grey.length) return;
    const between = (total * count - sum * grey.length) ** 2 / (count * (grey.length - count));
    // empty levels between the two groups are all as good, so the middle one is taken
    if (between > best * (1 + 1e-9)) [best, from, to] = [between, i, i];
    else if (between >= best * (1 - 1e-9)) to = i;
  });
  return (from + to + 1) / 126;
}

const area = (l: Line) => Math.abs(l.reduce((sum, p, i) => { const q = l[(i + 1) % l.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
/** The borders between dark and light, the largest first. Specks are left out. */
export function outlines(picture: string, dark: number): Line[] {
  const g = readGrey(picture);
  if (!g) return [];
  const { w, h, grey } = g;
  const edge = [...grey.slice(0, w), ...grey.slice(-w), ...Array.from({ length: h }, (_, j) => [grey[j * w], grey[j * w + w - 1]]).flat()].sort((a, b) => a - b);
  // around the picture there is more of its own background, so a line that reaches the edge is closed there
  const around = edge[Math.floor(edge.length / 2)];
  const value = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? around : grey[j * w + i]);
  const between = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [a, b] = [x - i, y - j];
    return (1 - b) * ((1 - a) * value(i, j) + a * value(i + 1, j)) + b * ((1 - a) * value(i, j + 1) + a * value(i + 1, j + 1));
  };
  return level(field(between, { left: -1, right: w, bottom: -1, top: h, nx: w + 1, ny: h + 1 }), dark)
    .filter((l) => l.length > 6 && area(l) > 6).sort((a, b) => area(b) - area(a)).slice(0, 60);
}
