import type { Skeleton } from "../probability/shapes";
import { drawSketch, type Sketch } from "../study/sketch";

const [LEFT, RIGHT] = ["#a5d8ff", "#ffd8a8"];

/** A region with the line that splits it, each part in a colour of its own. */
export function drawSplit({ f, g, line, k, lo, hi, axis, inner }: {
  f: (x: number) => number;
  g: (x: number) => number;
  /** The line y = …, or null for x = k. */
  line: ((x: number) => number) | null;
  k: number | null;
  lo: number;
  hi: number;
  /** g is the x-axis, which is there anyway. */
  axis: boolean;
  /** Where the part between f and the line begins and ends. */
  inner: number[] | null;
}): Skeleton[] {
  const wide = hi - lo;
  const curves: Sketch["curves"] = [{ f }, ...(axis ? [] : [{ f: g, color: "#2f9e44" }])];
  const areas: NonNullable<Sketch["areas"]> = [];
  if (k !== null) areas.push({ from: lo, to: k, f, g, color: LEFT }, { from: k, to: hi, f, g, color: RIGHT });
  else if (line) {
    areas.push({ from: lo, to: hi, f, g, color: RIGHT });
    if (inner && inner.length > 1) areas.push({ from: inner[0], to: inner[inner.length - 1], f, g: line, color: LEFT });
    curves.push({ f: line, color: "#e8590c", from: lo - wide * 0.15, to: hi + wide * 0.15 });
  }
  const at = (x: number) => ({ x, y: g(x) });
  const points = [at(lo), at(hi)].filter((p) => Number.isFinite(p.y));
  const top = Array.from({ length: 60 }, (_, i) => lo + (wide * (i + 0.5)) / 60).map((x) => ({ x, y: f(x) })).reduce((a, b) => (Math.abs(b.y - g(b.x)) > Math.abs(a.y - g(a.x)) ? b : a));
  const ys = [0, f(lo), f(hi), top.y, ...points.map((p) => p.y)].filter(Number.isFinite);
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  const tall = Math.max(high - low, 0.5);
  const xs = [0, lo, hi];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  return drawSketch({
    curves, areas, points,
    verticals: k !== null ? [k] : [],
    box: { left: left - wide * 0.25, right: right + wide * 0.25, bottom: low - tall * 0.25, top: high + tall * 0.25 },
  });
}
