import { arrow, polyline, type P } from "../draw/figures";
import { COLORS, circle, dot, text, line, type Skeleton } from "../probability/shapes";
import { niceStep } from "../sim/plane";

/** A sketch of graphs with a scale of its own on each axis, the way it's drawn by hand after an investigation. */
export interface Sketch {
  curves: { f: (x: number) => number; color?: string; dashed?: boolean; name?: string; from?: number; to?: number }[];
  points: { x: number; y: number; label?: string; open?: boolean; color?: string; below?: boolean }[];
  /** x = a */
  verticals?: number[];
  /** y = a */
  levels?: number[];
  /** The area between two functions. */
  areas?: { from: number; to: number; f: (x: number) => number; g: (x: number) => number; color?: string }[];
  /** Segments from the axis to the graph, at the ends of an area. */
  posts?: { x: number; y: number }[];
  box?: { left: number; right: number; bottom: number; top: number };
  /** Without numbers on the axes: a graph with letters. */
  bare?: boolean;
  /** What is written beside an asymptote. */
  /** The name of the horizontal axis, when it isn't x. */
  variable?: string;
  names?: { x?: number; y?: number; text: string }[];
}
const [W, H] = [460, 340];

/** A window that shows every special point, and a little of what is around. */
export function windowOf(s: Pick<Sketch, "curves" | "points" | "verticals" | "levels">, ends: readonly number[] = []): NonNullable<Sketch["box"]> {
  const xs = [...s.points.map((p) => p.x), ...(s.verticals ?? []), ...ends].filter(Number.isFinite);
  if (!xs.length) xs.push(0);
  let [left, right] = [Math.min(...xs), Math.max(...xs)];
  const wide = Math.max(right - left, 2);
  [left, right] = [left - wide * 0.35, right + wide * 0.35];
  const known = [0, ...s.points.map((p) => p.y), ...(s.levels ?? [])].filter(Number.isFinite);
  const [low, high] = [Math.min(...known), Math.max(...known)];
  const room = high - low > 1e-6 ? (high - low) * 0.8 : Infinity; // sin(π) is not exactly 0
  const ys = [...known];
  for (const c of s.curves) {
    const [a, b] = [Math.max(left, c.from ?? -Infinity), Math.min(right, c.to ?? Infinity)];
    const values = Array.from({ length: 200 }, (_, i) => c.f(a + ((b - a) * (i + 0.5)) / 200)).filter(Number.isFinite).sort((p, q) => p - q);
    if (values.length) ys.push(Math.max(low - room, values[Math.floor(values.length * 0.1)]), Math.min(high + room, values[Math.floor(values.length * 0.9)]));
  }
  const [bottom, top] = [Math.min(...ys), Math.max(...ys)];
  const pad = Math.max(top - bottom, 0.5) * 0.14;
  return { left, right, bottom: bottom - pad, top: top + pad };
}

export function drawSketch(s: Sketch): Skeleton[] {
  const b = s.box ?? windowOf(s);
  const X = (x: number) => ((x - b.left) / (b.right - b.left)) * W;
  const Y = (y: number) => ((b.top - y) / (b.top - b.bottom)) * H;
  const out: Skeleton[] = [];

  for (const a of s.areas ?? []) {
    const n = 60;
    const at = (i: number) => a.from + ((a.to - a.from) * i) / n;
    const clamp = (y: number) => Math.min(H, Math.max(0, Y(y)));
    const side = (g: (x: number) => number) => Array.from({ length: n + 1 }, (_, i): P => {
      // just inside, where a value at the end may not exist
      const x = i === 0 ? at(1e-4) : i === n ? at(n - 1e-4) : at(i);
      return [X(at(i)), clamp(g(x))];
    });
    const ring = [...side(a.f), ...side(a.g).reverse()];
    out.push({ ...polyline([...ring, ring[0]], { color: "transparent", width: 1 }), backgroundColor: a.color ?? "#a5d8ff", fillStyle: "solid", opacity: 60 } as Skeleton);
  }

  const [ox, oy] = [Math.min(W, Math.max(0, X(0))), Math.min(H, Math.max(0, Y(0)))];
  out.push(arrow([-8, oy], [W + 18, oy], { color: COLORS.muted, width: 1 }), arrow([ox, H + 8], [ox, -18], { color: COLORS.muted, width: 1 }));
  out.push(text(W + 30, oy, s.variable ?? "x", { size: 18, color: COLORS.muted }), text(ox, -30, "y", { size: 18, color: COLORS.muted }));

  const taken: P[] = s.points.map((p) => [X(p.x), Y(p.y)]);
  const free = (x: number, y: number) => taken.every((p) => Math.abs(p[0] - x) > 26 || Math.abs(p[1] - y) > 26);
  const label = (v: number) => String(Number(v.toPrecision(8))).replace("-", "−");
  const sx = niceStep(b.right - b.left, 8);
  for (let i = Math.ceil(b.left / sx + 0.2); i * sx < b.right - sx * 0.2; i++) {
    if (!i || s.bare) continue;
    out.push(line(X(i * sx), oy - 4, X(i * sx), oy + 4, { color: COLORS.muted, width: 1 }));
    if (free(X(i * sx), oy + 14)) out.push(text(X(i * sx), oy + 16, label(i * sx), { size: 13, color: COLORS.muted }));
  }
  const sy = niceStep(b.top - b.bottom, 6);
  for (let i = Math.ceil(b.bottom / sy + 0.2); i * sy < b.top - sy * 0.2; i++) {
    if (!i || s.bare) continue;
    out.push(line(ox - 4, Y(i * sy), ox + 4, Y(i * sy), { color: COLORS.muted, width: 1 }));
    if (free(ox - 18, Y(i * sy))) out.push(text(ox - 8, Y(i * sy), label(i * sy), { size: 13, color: COLORS.muted, anchor: "right" }));
  }

  for (const x of s.verticals ?? []) out.push(line(X(x), 0, X(x), H, { color: COLORS.grid, width: 1, dashed: true }));
  for (const y of s.levels ?? []) out.push(line(0, Y(y), W, Y(y), { color: COLORS.grid, width: 1, dashed: true }));
  for (const n of s.names ?? []) out.push(n.x !== undefined ? text(X(n.x), H + 20, n.text, { size: 14, color: COLORS.muted }) : text(W + 6, Y(n.y!) - 12, n.text, { size: 14, color: COLORS.muted, anchor: "right" }));
  for (const p of s.posts ?? []) out.push(line(X(p.x), oy, X(p.x), Y(p.y), { color: COLORS.muted, width: 1, dashed: true }));

  s.curves.forEach((c, k) => {
    const color = c.color ?? COLORS.sets[k % COLORS.sets.length];
    const pieces = pathOf(c, b, s.verticals ?? []);
    for (const ps of pieces) out.push(polyline(ps.map(([x, y]): P => [X(x), Y(y)]), { color, width: 2, dashed: c.dashed }));
    const last = pieces[pieces.length - 1];
    if (c.name && last) {
      const [x, y] = last[Math.floor(last.length * 0.92)];
      out.push(text(Math.min(W - 6, X(x)) + 12, Math.max(10, Y(y) - 16), c.name, { size: 18, color }));
    }
  });

  for (const p of s.points) {
    const [x, y] = [X(p.x), Y(p.y)];
    out.push(p.open ? circle(x, y, 5, { stroke: p.color ?? COLORS.ink }) : dot(x, y, 4, p.color ?? COLORS.ink));
    if (p.label) out.push(text(x, y + (p.below ? 18 : -18), p.label, { size: 15, color: p.color ?? COLORS.ink }));
  }
  return out;
}

/** The curve as lines, cut at the asymptotes and at the edges of the window. */
function pathOf(c: Sketch["curves"][number], b: NonNullable<Sketch["box"]>, verticals: readonly number[]): P[][] {
  const [lo, hi] = [Math.max(b.left, c.from ?? -Infinity), Math.min(b.right, c.to ?? Infinity)];
  const n = 420;
  const e = (hi - lo) * 1e-6;
  const xs = [...Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n), ...verticals.flatMap((v) => [v - e, v + e])].filter((x) => x >= lo && x <= hi).sort((p, q) => p - q);
  const inside = (y: number) => y >= b.bottom && y <= b.top;
  const cross = (x0: number, y0: number, x1: number, y1: number): P => {
    const edge = y1 > b.top ? b.top : b.bottom;
    return [x0 + ((x1 - x0) * (edge - y0)) / (y1 - y0), edge];
  };
  const out: P[][] = [];
  let run: P[] = [];
  const close = () => { if (run.length > 1) out.push(run); run = []; };
  xs.forEach((x, i) => {
    const y = c.f(x);
    const [px, py] = i ? [xs[i - 1], c.f(xs[i - 1])] : [NaN, NaN];
    const cut = verticals.some((v) => px < v && v < x);
    if (!Number.isFinite(y) || cut) close();
    if (!Number.isFinite(y)) return;
    if (inside(y)) {
      if (!run.length && Number.isFinite(py) && !cut && !inside(py)) run.push(cross(x, y, px, py));
      run.push([x, y]);
    } else if (run.length) {
      run.push(cross(run[run.length - 1][0], run[run.length - 1][1], x, y));
      close();
    }
  });
  close();
  return out.map(thin);
}
/** Fewer points, where the line is straight anyway. */
function thin(ps: P[]): P[] {
  return ps.length < 90 ? ps : ps.filter((_, i) => i % 3 === 0 || i === ps.length - 1);
}
