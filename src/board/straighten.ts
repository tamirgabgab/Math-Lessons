import { along, around } from "./ink";
import type { Box, Point } from "./placement";

/** What a drawing by hand was meant to be. Pure geometry: a line, an arrow, a circle, a polygon of three or four sides, a parabola or an arc. */

export type Straight =
  /** In a polygon the first point comes again at the end. */
  | { kind: "line" | "arrow" | "polygon"; points: Point[] }
  | { kind: "rectangle"; box: Box }
  /** `angle` in radians, around the middle. */
  | { kind: "ellipse"; box: Box; angle: number }
  | { kind: "curve"; points: Point[]; arc: boolean };

/** Smaller than this it's handwriting, or a dot. */
const LEAST = 24;
/** A side that leans less than this was meant to be level or upright. */
const LEVEL = 7;

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const lengthOf = (points: readonly Point[]) => points.slice(1).reduce((sum, p, i) => sum + dist(points[i], p), 0);

/** The point of a segment that is nearest to `p`, and how far it is. */
export function nearest(p: Point, a: Point, b: Point): Point {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return { x: a.x + t * dx, y: a.y + t * dy };
}
export const toSegment = (p: Point, a: Point, b: Point) => dist(p, nearest(p, a, b));
const farthest = (points: readonly Point[], by: (p: Point) => number) => points.reduce((best, p, i) => (by(p) > by(points[best]) ? i : best), 0);

/** The points where the line really turns (Ramer–Douglas–Peucker). */
export function corners(points: readonly Point[], near: number): Point[] {
  const [a, b] = [points[0], points[points.length - 1]];
  const i = farthest(points, (p) => toSegment(p, a, b));
  if (points.length < 3 || toSegment(points[i], a, b) <= near) return [a, b];
  return [...corners(points.slice(0, i + 1), near).slice(0, -1), ...corners(points.slice(i), near)];
}

/** Sides that are almost level or upright become exactly so. A corner has one of each at most, or its sides would be on one line. */
function levelled(points: readonly Point[], closed: boolean): Point[] {
  const out = points.map((p) => ({ ...p }));
  for (let i = 0; i < (closed ? out.length : out.length - 1); i++) {
    const [a, b] = [out[i], out[(i + 1) % out.length]];
    const lean = (Math.atan2(Math.abs(b.y - a.y), Math.abs(b.x - a.x)) * 180) / Math.PI;
    if (lean < LEVEL) a.y = b.y = (a.y + b.y) / 2;
    else if (lean > 90 - LEVEL) a.x = b.x = (a.x + b.x) / 2;
  }
  return out;
}

/** y = ax² + bx + c by least squares, for points around x = 0. */
export function parabolaThrough(points: readonly Point[]): [number, number, number] | null {
  const s = [0, 1, 2, 3, 4].map((k) => mean(points.map((p) => p.x ** k)));
  const t = [0, 1, 2].map((k) => mean(points.map((p) => p.y * p.x ** k)));
  const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const rows = [[s[4], s[3], s[2]], [s[3], s[2], s[1]], [s[2], s[1], s[0]]];
  const all = det(rows);
  if (Math.abs(all) < 1e-12) return null;
  const by = (col: number) => det(rows.map((row, i) => row.map((v, j) => (j === col ? t[2 - i] : v)))) / all;
  return [by(0), by(1), by(2)];
}

interface Fit { points: Point[]; error: number; worst: number }
const STEPS = 32;

/** A parabola that opens up or down, or to a side when `turned`. */
function parabola(points: readonly Point[], turned: boolean): Fit | null {
  const flip = (p: Point): Point => (turned ? { x: p.y, y: p.x } : p);
  const own = points.map(flip);
  const [from, to] = [own[0].x, own[own.length - 1].x];
  const [middle, half] = [(from + to) / 2, (to - from) / 2];
  // it goes one way only, apart from a hand that shakes
  if (Math.abs(half) < 5 || Math.max(...own.map((p) => Math.abs(p.x - middle))) > Math.abs(half) * 1.1) return null;
  const found = parabolaThrough(own.map((p) => ({ x: (p.x - middle) / half, y: p.y })));
  if (!found) return null;
  const [a, b, c] = found;
  const off = own.map((p) => {
    const u = (p.x - middle) / half;
    return Math.abs(p.y - (a * u * u + b * u + c)) / Math.hypot(1, (2 * a * u + b) / half);
  });
  const curve = Array.from({ length: STEPS + 1 }, (_, i) => (2 * i) / STEPS - 1).map((u) => flip({ x: middle + half * u, y: a * u * u + b * u + c }));
  return { points: curve, error: mean(off), worst: Math.max(...off) };
}

/** A part of a circle. */
function arc(points: readonly Point[]): Fit | null {
  const o = { x: mean(points.map((p) => p.x)), y: mean(points.map((p) => p.y)) };
  const own = points.map((p) => ({ x: p.x - o.x, y: p.y - o.y }));
  const m = (f: (p: Point) => number) => mean(own.map(f));
  const [xx, yy, xy] = [m((p) => p.x * p.x), m((p) => p.y * p.y), m((p) => p.x * p.y)];
  const [zx, zy] = [m((p) => p.x * (p.x * p.x + p.y * p.y)) / 2, m((p) => p.y * (p.x * p.x + p.y * p.y)) / 2];
  const det = xx * yy - xy * xy;
  if (Math.abs(det) < 1e-9) return null;
  const c = { x: (zx * yy - zy * xy) / det, y: (zy * xx - zx * xy) / det };
  const r = Math.sqrt(c.x * c.x + c.y * c.y + xx + yy);
  const angles = own.map((p) => Math.atan2(p.y - c.y, p.x - c.x));
  const sweep = angles.slice(1).reduce((sum, t, i) => sum + Math.atan2(Math.sin(t - angles[i]), Math.cos(t - angles[i])), 0);
  const off = own.map((p) => Math.abs(dist(p, c) - r));
  const curve = Array.from({ length: STEPS + 1 }, (_, i) => angles[0] + (sweep * i) / STEPS).map((t) => ({ x: o.x + c.x + r * Math.cos(t), y: o.y + c.y + r * Math.sin(t) }));
  return { points: curve, error: mean(off), worst: Math.max(...off) };
}

function ellipse(points: readonly Point[]): { shape: Straight; error: number } {
  const o = { x: mean(points.map((p) => p.x)), y: mean(points.map((p) => p.y)) };
  const m = (f: (x: number, y: number) => number) => mean(points.map((p) => f(p.x - o.x, p.y - o.y)));
  let angle = Math.atan2(2 * m((x, y) => x * y), m((x) => x * x) - m((_, y) => y * y)) / 2;
  const seen = (t: number) => {
    const [cos, sin] = [Math.cos(t), Math.sin(t)];
    const b = around(points.map((p) => ({ x: (p.x - o.x) * cos + (p.y - o.y) * sin, y: (p.y - o.y) * cos - (p.x - o.x) * sin })));
    const mid = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    return { width: b.width, height: b.height, center: { x: o.x + mid.x * cos - mid.y * sin, y: o.y + mid.x * sin + mid.y * cos } };
  };
  let { width, height, center } = seen(angle);
  const round = Math.min(width, height) / Math.max(width, height) > 0.8;
  // almost straight is straight. A quarter of a turn only changes the names of the sides
  const lean = Math.abs(Math.sin(2 * angle)) / 2;
  if (round || lean < Math.sin((LEVEL * Math.PI) / 180)) {
    angle = 0;
    ({ width, height, center } = seen(0));
  }
  if (round) width = height = (width + height) / 2;
  const error = mean(points.map((p) => {
    const [dx, dy] = [p.x - center.x, p.y - center.y];
    const [x, y] = [dx * Math.cos(angle) + dy * Math.sin(angle), dy * Math.cos(angle) - dx * Math.sin(angle)];
    const far = Math.hypot(x / (width / 2), y / (height / 2)) || 1e-9;
    return Math.abs(1 - 1 / far) * Math.hypot(x, y);
  }));
  return { shape: { kind: "ellipse", box: { x: center.x - width / 2, y: center.y - height / 2, width, height }, angle }, error };
}

/** Three or four corners, or null. */
function polygon(points: readonly Point[], size: number): { shape: Straight; error: number } | null {
  const o = { x: mean(points.map((p) => p.x)), y: mean(points.map((p) => p.y)) };
  // from a real corner, wherever the hand began
  const start = farthest(points, (p) => dist(p, o));
  const loop = [...points.slice(start), ...points.slice(0, start + 1)];
  const other = farthest(loop, (p) => dist(p, loop[0]));
  const found = [...corners(loop.slice(0, other + 1), size * 0.05).slice(0, -1), ...corners(loop.slice(other), size * 0.05).slice(0, -1)];
  const apart = found.filter((p, i) => dist(p, found[(i + 1) % found.length]) > size * 0.12);
  const sharp = apart.filter((p, i) => {
    const [a, b] = [apart[(i + apart.length - 1) % apart.length], apart[(i + 1) % apart.length]];
    return toSegment(p, a, b) > dist(a, b) * 0.08;
  });
  if (sharp.length !== 3 && sharp.length !== 4) return null;
  const error = mean(points.map((p) => Math.min(...sharp.map((a, i) => toSegment(p, a, sharp[(i + 1) % sharp.length])))));
  const level = levelled(sharp, true);
  const box = around(level);
  const square = level.length === 4 && level.every((p) => (p.x === box.x || Math.abs(p.x - box.x - box.width) < 1e-6) && (p.y === box.y || Math.abs(p.y - box.y - box.height) < 1e-6));
  return { shape: square ? { kind: "rectangle", box } : { kind: "polygon", points: [...level, level[0]] }, error };
}

/** An arrow in one line: a straight way to the tip, and from there a short way back to one side or to both. */
function arrow(points: readonly Point[]): Point[] | null {
  const [a, b] = [points[0], points[farthest(points, (p) => dist(p, points[0]))]];
  const length = dist(a, b);
  // the hand may come to the tip twice
  const tip = points.findIndex((p) => dist(p, a) > length * 0.95);
  const tail = points.slice(tip);
  if (tail.length < 3 || points.slice(0, tip).some((p) => toSegment(p, a, b) > length * 0.07) || tail.some((p) => dist(p, b) > length * 0.45)) return null;
  const back = Math.max(...tail.map((p) => ((b.x - p.x) * (b.x - a.x) + (b.y - p.y) * (b.y - a.y)) / length));
  const aside = Math.max(...tail.map((p) => Math.abs((p.x - b.x) * (b.y - a.y) - (p.y - b.y) * (b.x - a.x)) / length));
  return back > length * 0.05 && aside > length * 0.04 ? [a, b] : null;
}

/** null: it isn't close enough to any of the shapes. */
export function straightened(drawn: readonly Point[]): Straight | null {
  if (drawn.length < 2) return null;
  const { width, height } = around(drawn);
  const size = Math.hypot(width, height);
  if (size < LEAST) return null;
  const points = [...along(drawn, size / 80), drawn[drawn.length - 1]];
  const [a, b] = [points[0], points[points.length - 1]];
  const length = lengthOf(points);

  if (dist(a, b) < 0.3 * Math.max(width, height) && length > 1.6 * Math.max(width, height) && Math.min(width, height) > size * 0.1) {
    const round = ellipse(points);
    const straight = polygon(points, size);
    const best = straight && straight.error < round.error ? straight : round;
    return best.error < size * 0.045 && length < 1.35 * Math.PI * size ? best.shape : null;
  }
  const chord = dist(a, b);
  if (length < 1.15 * chord && points.every((p) => toSegment(p, a, b) < chord * 0.05)) return { kind: "line", points: levelled([a, b], false) };
  const shaft = arrow(points);
  if (shaft) return { kind: "arrow", points: levelled(shaft, false) };
  const curves = [parabola(points, false), parabola(points, true)].filter((f) => f !== null);
  const bent = curves.sort((x, y) => x.error - y.error)[0];
  const circle = arc(points);
  // the graph of a parabola is close to a circle at its bottom, and it's what is drawn more often
  const best = circle && (!bent || circle.error < bent.error * 0.6) ? circle : bent;
  return best && best.worst < size * 0.07 && best.error < size * 0.025 ? { kind: "curve", points: best.points, arc: best === circle } : null;
}

/** The line of the shape, to show it before the button is up. */
export function lineOfShape(shape: Straight): Point[] {
  if ("points" in shape) {
    if (shape.kind !== "arrow") return shape.points;
    const [a, b] = shape.points;
    const [way, head] = [Math.atan2(b.y - a.y, b.x - a.x), Math.min(24, dist(a, b) / 3)];
    const side = (by: number) => ({ x: b.x - head * Math.cos(way + by), y: b.y - head * Math.sin(way + by) });
    return [a, b, side(0.4), b, side(-0.4)];
  }
  const { x, y, width, height } = shape.box;
  if (shape.kind === "rectangle") return [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }, { x, y }];
  return Array.from({ length: 49 }, (_, i) => {
    const [u, v] = [(width / 2) * Math.cos((i * Math.PI) / 24), (height / 2) * Math.sin((i * Math.PI) / 24)];
    return { x: x + width / 2 + u * Math.cos(shape.angle) - v * Math.sin(shape.angle), y: y + height / 2 + u * Math.sin(shape.angle) + v * Math.cos(shape.angle) };
  });
}
