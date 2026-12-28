import { niceStep } from "../sim/plane";
import { arrow, polyline, seg, type P } from "../draw/figures";
import { circle, COLORS, dot, line, text, type Skeleton } from "../probability/shapes";
import type { Curve, Pt } from "./curve";

/** What is drawn next to a solution: the axes, the curves and the points. */
export interface Figure {
  curves: { curve: Curve; color?: string; dashed?: boolean; name?: string }[];
  points: { p: Pt; name: string; color?: string; /** A hole in the graph. */ open?: boolean }[];
  /** Light lines at every unit. */
  grid?: boolean;
  /** Curves that are given as points. The arrow stands in the middle and shows the direction. */
  traces?: { ps: Pt[]; color?: string; dashed?: boolean; arrow?: boolean; name?: string }[];
  segments?: { a: Pt; b: Pt; color?: string; dashed?: boolean }[];
  /** Filled shapes, under everything. */
  areas?: { ps: Pt[]; color?: string }[];
  /** The window, when it isn't found from the points. */
  box?: Box;
}
const SIZE = 460;
export interface Box { left: number; right: number; bottom: number; top: number }

/** A box that holds the points and the closed curves, and the part of the others that is near them. */
function boxOf(f: Figure): Box {
  const ps: Pt[] = [...f.points.map((x) => x.p), ...(f.segments ?? []).flatMap((s) => [s.a, s.b]), ...(f.traces ?? []).flatMap((t) => t.ps)];
  for (const { curve: c } of f.curves) {
    if (c.kind === "circle") ps.push({ x: c.c.x - c.r, y: c.c.y - c.r }, { x: c.c.x + c.r, y: c.c.y + c.r });
    if (c.kind === "ellipse") ps.push({ x: c.c.x - c.a, y: c.c.y - c.b }, { x: c.c.x + c.a, y: c.c.y + c.b });
    if (c.kind === "hyperbola") for (const s of [1, -1]) ps.push(c.wide ? { x: c.c.x + 2 * s * c.a, y: c.c.y + 1.5 * s * c.b } : { x: c.c.x + 1.5 * s * c.b, y: c.c.y + 2 * s * c.a });
    if (c.kind === "parabola") {
      const v = -c.b / (2 * c.a);
      const w = c.a * v * v + c.b * v + c.c;
      ps.push(c.upright ? { x: v, y: w } : { x: w, y: v });
    }
  }
  if (!ps.length) ps.push({ x: -4, y: -4 }, { x: 4, y: 4 });
  // the origin is shown, unless everything is far from it
  const span = Math.max(...ps.map((p) => p.x)) - Math.min(...ps.map((p) => p.x)) + Math.max(...ps.map((p) => p.y)) - Math.min(...ps.map((p) => p.y));
  if (ps.every((p) => Math.hypot(p.x, p.y) < 4 * Math.max(span, 3))) ps.push({ x: 0, y: 0 });
  let [left, right, bottom, top] = [Math.min(...ps.map((p) => p.x)), Math.max(...ps.map((p) => p.x)), Math.min(...ps.map((p) => p.y)), Math.max(...ps.map((p) => p.y))];
  // the same scale on both axes: a circle has to look like one
  const side = Math.max(right - left, top - bottom, 2) * 1.3;
  const grow = (lo: number, hi: number, least: number) => { const more = (Math.max(least, (hi - lo) * 1.3) - (hi - lo)) / 2; return [lo - more, hi + more]; };
  [left, right] = grow(left, right, side * 0.75);
  [bottom, top] = grow(bottom, top, side * 0.75);
  return { left, right, bottom, top };
}

/** The curve as lines inside the box. */
function sample(c: Curve, b: Box): Pt[][] {
  const N = 160;
  const range = (lo: number, hi: number, f: (t: number) => Pt) => Array.from({ length: N + 1 }, (_, i) => f(lo + ((hi - lo) * i) / N));
  if (c.kind === "hyperbola" && !c.side) return [1, -1].flatMap((side) => sample({ ...c, side: side as 1 | -1 }, b));
  let list: Pt[];
  if (c.kind === "line") {
    const [, , A, B, C] = c.q;
    list = Math.abs(B) > Math.abs(A) ? range(b.left, b.right, (x) => ({ x, y: (-C - A * x) / B })) : range(b.bottom, b.top, (y) => ({ x: (-C - B * y) / A, y }));
  } else if (c.kind === "graph") list = range(b.left, b.right, (x) => ({ x, y: c.f(x) }));
  else if (c.kind === "parabola") {
    const g = (t: number) => c.a * t * t + c.b * t + c.c;
    list = c.upright ? range(b.left, b.right, (x) => ({ x, y: g(x) })) : range(b.bottom, b.top, (y) => ({ x: g(y), y }));
  } else if (c.kind === "hyperbola") {
    const far = (t: number, mid: number) => c.side! * c.a * Math.hypot(1, (t - mid) / c.b);
    list = c.wide ? range(b.bottom, b.top, (y) => ({ x: c.c.x + far(y, c.c.y), y })) : range(b.left, b.right, (x) => ({ x, y: c.c.y + far(x, c.c.x) }));
  } else {
    const [rx, ry] = c.kind === "circle" ? [c.r, c.r] : [c.a, c.b];
    list = range(0, 2 * Math.PI, (t) => ({ x: c.c.x + rx * Math.cos(t), y: c.c.y + ry * Math.sin(t) }));
  }
  const inside = (p: Pt) => p.x >= b.left - 1e-9 && p.x <= b.right + 1e-9 && p.y >= b.bottom - 1e-9 && p.y <= b.top + 1e-9;
  /** Where the way from p (inside) to q (outside) leaves the box. */
  const exit = (p: Pt, q: Pt): Pt => {
    const t = Math.min(1, ...[[p.x, q.x, b.left, b.right], [p.y, q.y, b.bottom, b.top]].map(([u, v, lo, hi]) => (v > hi ? (hi - u) / (v - u) : v < lo ? (lo - u) / (v - u) : 1)));
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
  };
  const out: Pt[][] = [];
  let run: Pt[] = [];
  list.forEach((p, i) => {
    const before = list[i - 1];
    const real = Number.isFinite(p.x) && Number.isFinite(p.y);
    const jump = before && Math.abs(p.y - before.y) > (b.top - b.bottom) * 2 && c.kind === "graph";
    if (real && inside(p)) {
      if (!run.length && before && Number.isFinite(before.y) && !jump) run.push(exit(p, before));
      run.push(p);
    } else if (run.length) {
      if (real && !jump) run.push(exit(run[run.length - 1], p));
      out.push(run);
      run = [];
    }
  });
  if (run.length) out.push(run);
  return out.filter((r) => r.length > 1);
}

const PALETTE = [COLORS.sets[0], COLORS.sets[1], COLORS.sets[2], "#e8590c", "#9c36b5"];

export function drawFigure(f: Figure): Skeleton[] {
  const b = f.box ?? boxOf(f);
  const k = SIZE / Math.max(b.right - b.left, b.top - b.bottom);
  const at = (p: Pt): P => [(p.x - b.left) * k, (b.top - p.y) * k];
  const out: Skeleton[] = [];
  const [w, h] = [(b.right - b.left) * k, (b.top - b.bottom) * k];
  for (const { ps, color = "#a5d8ff" } of f.areas ?? []) out.push({ ...polyline([...ps, ps[0]].map(at), { color: "transparent", width: 1 }), backgroundColor: color, fillStyle: "solid", opacity: 60 } as Skeleton);
  if (f.grid) {
    const light = { color: "#dee2e6", width: 1 };
    for (let x = Math.ceil(b.left); x <= b.right; x++) out.push(seg(at({ x, y: b.bottom }), at({ x, y: b.top }), light));
    for (let y = Math.ceil(b.bottom); y <= b.top; y++) out.push(seg(at({ x: b.left, y }), at({ x: b.right, y }), light));
  }
  // an axis that is out of the picture is drawn at its edge
  const [ox, oy] = [Math.min(w, Math.max(0, -b.left * k)), Math.min(h, Math.max(0, b.top * k))];
  out.push(arrow([0, oy], [w + 16, oy], { color: COLORS.muted, width: 1 }), arrow([ox, h], [ox, -16], { color: COLORS.muted, width: 1 }));
  out.push(text(w + 28, oy, "x", { size: 18, color: COLORS.muted }), text(ox, -30, "y", { size: 18, color: COLORS.muted }));
  const step = niceStep(b.right - b.left, 9);
  const label = (v: number) => String(Number(v.toPrecision(8))).replace("-", "−");
  const taken = f.points.map((x) => at(x.p));
  const free = (x: number, y: number) => taken.every((p) => Math.hypot(p[0] - x, p[1] - y) > 20);
  for (let i = Math.ceil(b.left / step + 0.2); i * step < b.right - step * 0.2; i++) {
    if (!i) continue;
    const x = (i * step - b.left) * k;
    out.push(line(x, oy - 4, x, oy + 4, { color: COLORS.muted, width: 1 }));
    if (free(x, oy + 14)) out.push(text(x, oy + 15, label(i * step), { size: 14, color: COLORS.muted }));
  }
  for (let i = Math.ceil(b.bottom / step + 0.2); i * step < b.top - step * 0.2; i++) {
    if (!i) continue;
    const y = (b.top - i * step) * k;
    out.push(line(ox - 4, y, ox + 4, y, { color: COLORS.muted, width: 1 }));
    if (free(ox - 16, y)) out.push(text(ox - 8, y, label(i * step), { size: 14, color: COLORS.muted, anchor: "right" }));
  }
  for (const s of f.segments ?? []) out.push(line(...at(s.a), ...at(s.b), { color: s.color ?? COLORS.ink, width: 2, dashed: s.dashed }));
  for (const { ps, color = COLORS.sets[0], dashed, arrow: pointed, name } of f.traces ?? []) {
    out.push(polyline(ps.map(at), { color, width: 2, dashed }));
    if (name) { const [x, y] = at(ps[ps.length - 1]); out.push(text(Math.min(w - 20, Math.max(20, x)), y < h / 2 ? Math.max(-12, y - 12) : Math.min(h + 14, y + 14), name, { size: 15, color })); }
    if (!pointed) continue;
    const [p, q] = ps.length > 2 ? [ps[Math.floor(ps.length * 0.3)], ps[Math.floor(ps.length * 0.3) + 1]].map(at) : [at(ps[0]), at({ x: (ps[0].x + ps[1].x) / 2, y: (ps[0].y + ps[1].y) / 2 })];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    out.push(arrow([q[0] - ((q[0] - p[0]) / l) * 14, q[1] - ((q[1] - p[1]) / l) * 14], q, { color, width: 2 }));
  }
  f.curves.forEach(({ curve, color = PALETTE[f.curves.findIndex((c) => c.curve === curve) % PALETTE.length], dashed, name }) => {
    const pieces = sample(curve, b);
    for (const ps of pieces) out.push(polyline(ps.map(at), { color, width: 2, dashed }));
    const last = pieces[0]?.[Math.floor(pieces[0].length * 0.94)];
    if (name && last) { const [x, y] = at(last); out.push(text(x - 14, y - 14, name, { size: 18, color })); }
  });
  const middle: P = [w / 2, h / 2];
  for (const { p, name, color = COLORS.ink, open } of f.points) {
    const [x, y] = at(p);
    const d = Math.hypot(x - middle[0], y - middle[1]) || 1;
    // away from the middle, and never on an axis that goes through the point
    const right = x - middle[0] < -d / 3 ? -1 : 1;
    const down = y - middle[1] > d / 3 ? 1 : -1;
    out.push(open ? { ...circle(x, y, 5, { stroke: color }), backgroundColor: "#ffffff", fillStyle: "solid" } as Skeleton : dot(x, y, f.grid ? 5 : 4, color));
    if (name) out.push(text(x + right * 17, y + down * 17, name, { size: 20, color }));
  }
  return out;
}
