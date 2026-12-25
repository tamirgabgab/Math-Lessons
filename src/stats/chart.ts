import { buildBinomialChart } from "../draw/binomial";
import { COLORS, line, text, type Skeleton } from "../probability/shapes";
import type { Distribution } from "./distributions";

const W = 560;
const H = 220;

/** An open or closed path through the points, made of straight segments. */
export function path(points: [number, number][], { color = COLORS.sets[0], fill = "transparent", width = 2, dashed = false } = {}): Skeleton {
  const [x, y] = points[0];
  return {
    type: "line",
    x,
    y,
    points: points.map(([px, py]) => [px - x, py - y]) as never,
    strokeColor: color,
    backgroundColor: fill,
    fillStyle: "solid",
    strokeWidth: width,
    strokeStyle: dashed ? "dashed" : "solid",
    roughness: 0,
  };
}

const short = (v: number) => String(Number(v.toPrecision(4)));

/** The window that holds almost all of the distribution. */
export function range(d: Distribution): [number, number] {
  const [lo, hi] = d.support;
  const a = Number.isFinite(lo) ? lo : d.quantile(0.0005);
  const b = Number.isFinite(hi) ? hi : d.quantile(d.support[0] === -Infinity ? 0.9995 : 0.995);
  const pad = (b - a) * 0.08;
  return [a - pad, b + pad];
}

/** The graph of a density, with the area between two values filled. */
export function buildDensityChart(d: Distribution, from: number, to: number): Skeleton[] {
  const [left, right] = range(d);
  const xs = Array.from({ length: 121 }, (_, i) => left + ((right - left) * i) / 120);
  const [lo, hi] = d.support;
  // the ends of the support, so that a jump is drawn upright
  for (const s of [lo, hi]) if (Number.isFinite(s)) xs.push(s - 1e-9 * (right - left), s + 1e-9 * (right - left));
  xs.sort((a, b) => a - b);
  // a density can be infinite at its end (gamma with α < 1)
  const max = Math.max(...xs.map(d.pdf).filter((y) => y < 50 * d.pdf(d.quantile(0.5))));
  const X = (x: number) => ((x - left) / (right - left)) * W;
  const Y = (y: number) => H - (Math.min(y, max) / max) * (H - 12);
  const curve = (x: number): [number, number] => [X(x), Y(d.pdf(x))];
  const out: Skeleton[] = [];
  const a = Math.max(from, left);
  const b = Math.min(to, right);
  if (b > a) {
    const inner = [a, ...xs.filter((x) => x > a && x < b), b];
    out.push(path([[X(a), H], ...inner.map(curve), [X(b), H], [X(a), H]], { color: "transparent", fill: "#a5d8ff", width: 1 }));
  }
  out.push(line(-10, H, W + 10, H, { width: 1 }), path(xs.map(curve)));
  const marks = [...new Set([from, to, d.mean, lo, hi].filter((x) => Number.isFinite(x) && x >= left && x <= right))].sort((p, q) => p - q);
  let last = -Infinity;
  for (const x of marks) {
    out.push(line(X(x), H, X(x), H + 6, { width: 1 }));
    if (x === from || x === to) out.push(line(X(x), H, X(x), Y(d.pdf(x)), { width: 1, color: COLORS.sets[0] }));
    if (X(x) - last < 34) continue; // labels must not cover each other
    out.push(text(X(x), H + 20, short(x), { size: 16 }));
    last = X(x);
  }
  out.push(text(W + 24, H, "x", { size: 18 }), text(W / 2, -20, "f(x)", { size: 18 }));
  return out;
}

export function buildChart(d: Distribution, from: number, to: number): Skeleton[] {
  if (d.kind === "continuous") return buildDensityChart(d, from, to);
  const [lo] = d.support;
  const last = Math.min(d.support[1], d.quantile(0.9995));
  return buildBinomialChart(Array.from({ length: last - lo + 1 }, (_, i) => d.pdf(i + lo)), (i) => i + lo >= from && i + lo <= to, lo);
}
