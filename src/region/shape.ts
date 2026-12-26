import { derive, num, bin, type Expr } from "../investigate/expr";
import { solvePoints, type Point } from "../multi/pair";
import { close, Notes, NoWay } from "../steps/common";
import type { Step } from "../linalg/answers";
import type { Constraint } from "./read";

/** The numeric side of a region: what is inside, the corners, how far it goes, and the part of it that is drawn. */
type P = readonly [number, number];
export interface Box { left: number; right: number; bottom: number; top: number }
export interface Meeting {
  i: number;
  j: number;
  points: Point[];
  steps: Step[];
  /** The two boundaries are one line. */
  whole: boolean;
}
export interface Region {
  list: Constraint[];
  meetings: Meeting[];
  /** The meetings that belong to the region (or to its edge), each one once. */
  corners: Point[];
  box: Box;
  /** A point well inside. null: nothing is inside. */
  inner: P | null;
  bounded: boolean;
}

const room = (x: number, y: number) => 1e-7 * (1 + x * x + y * y);
/** Inside or on the edge. */
export const inClosed = (list: readonly Constraint[], x: number, y: number) => list.every((c) => c.value(x, y) >= -room(x, y));
/** Really in the region: a strict inequality doesn't take its edge. */
export const belongs = (list: readonly Constraint[], x: number, y: number) => list.every((c) => { const v = c.value(x, y); return c.strict ? v > room(x, y) : v >= -room(x, y); });
const inOpen = (list: readonly Constraint[], x: number, y: number) => list.every((c) => c.value(x, y) > 0);

/** Points where one boundary turns back: the ends of a circle, the vertex of a parabola. */
export function turns(c: Constraint): P[] {
  const q = c.curve;
  if (!q) return [];
  if (q.kind === "circle") return [[q.c.x - q.r, q.c.y], [q.c.x + q.r, q.c.y], [q.c.x, q.c.y - q.r], [q.c.x, q.c.y + q.r]];
  if (q.kind === "ellipse") return [[q.c.x - q.a, q.c.y], [q.c.x + q.a, q.c.y], [q.c.x, q.c.y - q.b], [q.c.x, q.c.y + q.b]];
  if (q.kind === "parabola") { const t = -q.b / (2 * q.a); const w = q.a * t * t + q.b * t + q.c; return [q.upright ? [t, w] : [w, t]]; }
  return [];
}

export function regionOf(list: Constraint[]): Region {
  const meetings: Meeting[] = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const notes = new Notes();
    try {
      const found = solvePoints(list[i].g, list[j].g, notes);
      meetings.push({ i, j, points: found.points, steps: notes.steps, whole: found.curves.length > 0 });
    } catch (e) {
      if (!(e instanceof NoWay)) throw e;
      // parallel lines, or curves that don't meet
      meetings.push({ i, j, points: [], steps: [], whole: false });
    }
  }
  const corners: Point[] = [];
  for (const p of meetings.flatMap((m) => m.points)) if (inClosed(list, p.x.value, p.y.value) && !corners.some((q) => close(q.x.value, p.x.value) && close(q.y.value, p.y.value))) corners.push(p);

  const far = [1e3, 1e5].map((r) => arcs(list, r).some(([x, y]) => inOpen(list, x, y)));
  const bounded = !far[1];
  const box = windowOf(list, corners, bounded);
  return { list, meetings, corners: around(corners), box, inner: insideOf(list, box), bounded };
}

/** The corners in the order of a walk around the region. */
function around(ps: Point[]): Point[] {
  if (ps.length < 3) return [...ps].sort((a, b) => a.x.value - b.x.value || a.y.value - b.y.value);
  const [x, y] = [ps.reduce((s, p) => s + p.x.value, 0) / ps.length, ps.reduce((s, p) => s + p.y.value, 0) / ps.length];
  const turn = (p: Point) => Math.atan2(p.y.value - y, p.x.value - x);
  const list = [...ps].sort((a, b) => turn(a) - turn(b));
  // it begins at the lowest one on the left
  const first = list.reduce((k, p, i) => (p.x.value + p.y.value < list[k].x.value + list[k].y.value - 1e-9 ? i : k), 0);
  return [...list.slice(first), ...list.slice(0, first)];
}

/** Points on a large circle: every place where a boundary crosses it, and one between every two of them. */
export function arcs(list: readonly Constraint[], r: number): P[] {
  const at = (t: number): P => [r * Math.cos(t), r * Math.sin(t)];
  const N = 1440;
  const cuts: number[] = [0, Math.PI / 2, Math.PI, 1.5 * Math.PI];
  for (const c of list) {
    const f = (t: number) => { const [x, y] = at(t); return c.value(x, y); };
    let [t0, v0] = [0.0007, f(0.0007)];
    for (let i = 1; i <= N; i++) {
      const t = 0.0007 + (2 * Math.PI * i) / N;
      const v = f(t);
      if (v0 > 0 !== v > 0) {
        let [lo, hi] = [t0, t];
        for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (f(m) > 0 === v0 > 0) lo = m; else hi = m; }
        cuts.push(lo % (2 * Math.PI), hi % (2 * Math.PI));
      }
      [t0, v0] = [t, v];
    }
  }
  cuts.sort((a, b) => a - b);
  return [...cuts, ...cuts.map((t, i) => (i + 1 < cuts.length ? (t + cuts[i + 1]) / 2 : (t + cuts[0] + 2 * Math.PI) / 2))].map(at);
}

/** The window of the drawing: the corners, the closed curves and the origin, with the same unit on both axes. */
function windowOf(list: readonly Constraint[], corners: readonly Point[], bounded: boolean): Box {
  const ps: P[] = [[0, 0], ...corners.map((p): P => [p.x.value, p.y.value])];
  for (const c of list) ps.push(...turns(c).filter(([x, y]) => inClosed(list, x, y) || c.curve?.kind === "circle" || c.curve?.kind === "ellipse"));
  // a line that isn't seen would not explain anything
  for (const c of list) if (c.curve?.kind === "line") {
    const [, , A, B, C] = c.curve.q;
    const d = A * A + B * B;
    ps.push([(-A * C) / d, (-B * C) / d]);
  }
  const reach = bounded ? 1.35 : 1.8;
  let [left, right, bottom, top] = [Math.min(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1])), Math.max(...ps.map((p) => p[1]))];
  const side = Math.max(right - left, top - bottom, 2) * reach;
  const grow = (lo: number, hi: number) => { const w = Math.max((hi - lo) * reach, side * 0.8); const more = (w - (hi - lo)) / 2; return [lo - more, hi + more]; };
  [left, right] = grow(left, right);
  [bottom, top] = grow(bottom, top);
  return { left, right, bottom, top };
}

/** The point of a grid that is farthest from every edge. */
function insideOf(list: readonly Constraint[], b: Box): P | null {
  let best: P | null = null;
  let most = 0;
  const n = 48;
  const size = list.map((c) => { let m = 0; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const v = Math.abs(c.value(b.left + ((b.right - b.left) * i) / 8, b.bottom + ((b.top - b.bottom) * j) / 8)); if (Number.isFinite(v)) m = Math.max(m, v); } return m || 1; });
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [x, y] = [b.left + ((b.right - b.left) * (i + 0.5)) / n, b.bottom + ((b.top - b.bottom) * (j + 0.5)) / n];
    const d = Math.min(...list.map((c, k) => { const v = c.value(x, y); return Number.isFinite(v) ? v / size[k] : -1; }));
    if (d > most) [most, best] = [d, [x, y]];
  }
  return best;
}

/** For one x, the intervals of y that belong to the region inside the window. */
function column(list: readonly Constraint[], x: number, b: Box): P[] {
  const cuts = [b.bottom, b.top];
  const n = 90;
  for (const c of list) {
    let [y0, v0] = [b.bottom, c.value(x, b.bottom)];
    for (let i = 1; i <= n; i++) {
      const y = b.bottom + ((b.top - b.bottom) * i) / n;
      const v = c.value(x, y);
      if (v0 > 0 !== v > 0) {
        let [lo, hi] = [y0, y];
        for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (c.value(x, m) > 0 === v0 > 0) lo = m; else hi = m; }
        cuts.push((lo + hi) / 2);
      }
      [y0, v0] = [y, v];
    }
  }
  cuts.sort((p, q) => p - q);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    if (cuts[i + 1] - cuts[i] < 1e-12 || !inOpen(list, x, (cuts[i] + cuts[i + 1]) / 2)) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(last[1] - cuts[i]) < 1e-12) last[1] = cuts[i + 1];
    else out.push([cuts[i], cuts[i + 1]]);
  }
  return out;
}

/** The region inside the window as polygons. */
export function polygons({ list, corners, box: b }: Region, n = 110): P[][] {
  const wide = b.right - b.left;
  const own = [...corners.map((p) => p.x.value), ...list.flatMap(turns).map((p) => p[0]), ...list.flatMap((c) => (c.curve?.kind === "line" && Math.abs(c.curve.q[3]) < 1e-12 ? [-c.curve.q[4] / c.curve.q[2]] : []))].filter((x) => x > b.left && x < b.right);
  const e = wide * 1e-7;
  const xs = [...Array.from({ length: n + 1 }, (_, i) => b.left + (wide * i) / n), ...own.flatMap((x) => [x - e, x + e])].sort((p, q) => p - q);
  const done: P[][] = [];
  let open: { low: P[]; high: P[] }[] = [];
  const close_ = (r: { low: P[]; high: P[] }) => { if (r.low.length > 1) done.push([...r.low, ...r.high.reverse()]); };
  for (const x of xs) {
    const now = column(list, x, b);
    const next: typeof open = [];
    const used = new Set<(typeof open)[number]>();
    for (const [lo, hi] of now) {
      const touching = open.filter((r) => { const [l, h] = [r.low[r.low.length - 1][1], r.high[r.high.length - 1][1]]; return l < hi && h > lo; });
      const alone = touching.length === 1 && now.filter(([l, h]) => { const r = touching[0]; return r.low[r.low.length - 1][1] < h && r.high[r.high.length - 1][1] > l; }).length === 1;
      if (alone) {
        used.add(touching[0]);
        touching[0].low.push([x, lo]);
        touching[0].high.push([x, hi]);
        next.push(touching[0]);
      } else next.push({ low: [[x, lo]], high: [[x, hi]] });
    }
    for (const r of open) if (!used.has(r)) close_(r);
    open = next;
  }
  open.forEach(close_);
  return done;
}

/** The points of a boundary where the line ax + by = k only touches it: its gradient is parallel to (a, b). */
export function touching(c: Constraint, a: number, b: number): Expr {
  return bin("-", bin("*", num(b), derive(c.g, "x")), bin("*", num(a), derive(c.g, "y")));
}
