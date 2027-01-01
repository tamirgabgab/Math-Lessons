/** The geometry of the ruler, the compass and the protractor. Pure. Angles are in degrees, on the screen: y goes down. */

import { loadSetting } from "../settings";

/** What is called 1: a big square of the grid, unless the teacher chose another length. */
export const unit = () => loadSetting("rulerUnit");

export interface Point { x: number; y: number }
export interface Segment { a: Point; b: Point }
/** A full circle has `sweep` 360. */
export interface Arc { c: Point; r: number; from: number; sweep: number }
export interface Shapes { points: Point[]; segments: Segment[]; arcs: Arc[] }

export const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
export const angleTo = (from: Point, to: Point) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
export const at = (c: Point, r: number, degrees: number): Point => ({ x: c.x + r * Math.cos((degrees * Math.PI) / 180), y: c.y + r * Math.sin((degrees * Math.PI) / 180) });
/** An angle between −180 and 180. */
export const turn = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;
export const between = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** A number as it is written beside a drawing: 3, 2.5, 4.24. */
export const written = (n: number, digits = 2) => String(Number(n.toFixed(digits)));

// ---------- what is already on the board ----------
export interface Drawn {
  type: string; x: number; y: number; width: number; height: number; angle: number;
  points?: readonly (readonly number[])[]; roundness?: unknown; customData?: Record<string, unknown>;
}
/** The circle through three points, or null when they are on one line. */
export function circleThrough(a: Point, b: Point, c: Point): { c: Point; r: number } | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-6) return null;
  const [p, q, s] = [a.x ** 2 + a.y ** 2, b.x ** 2 + b.y ** 2, c.x ** 2 + c.y ** 2];
  const center = { x: (p * (b.y - c.y) + q * (c.y - a.y) + s * (a.y - b.y)) / d, y: (p * (c.x - b.x) + q * (a.x - c.x) + s * (b.x - a.x)) / d };
  return { c: center, r: dist(center, a) };
}

/** The arc that a line with many points goes along, in its direction. */
export function arcThrough(line: readonly Point[]): Arc | null {
  const circle = circleThrough(line[0], line[Math.floor(line.length / 2)], line[line.length - 1]);
  if (!circle) return null;
  const ways = line.map((p) => angleTo(circle.c, p));
  return { ...circle, from: ways[0], sweep: ways.slice(1).reduce((sum, a, i) => sum + turn(a - ways[i]), 0) };
}

/** What is written about a drawing: a line with a size beside a side or between two places, an angle between two lines, and the one of a sector. */
export const isMeasure = ({ customData }: { customData?: Record<string, unknown> }) => Boolean(customData?.dimension || customData?.angle || customData?.measure || (customData?.label as { at?: string } | undefined)?.at?.startsWith("-"));

/** Lines, circles and corners of the drawings on the board, and the points where they meet. */
export function shapesOf(elements: readonly Drawn[]): Shapes {
  const out: Shapes = { points: [], segments: [], arcs: [] };
  for (const el of elements) {
    if (el.customData?.fill || isMeasure(el)) continue; // a colour between lines that are here by themselves, or a size of them
    const mid = { x: el.x + el.width / 2, y: el.y + el.height / 2 };
    const place = (p: Point): Point => (el.angle ? at(mid, dist(mid, p), angleTo(mid, p) + (el.angle * 180) / Math.PI) : p);
    if ((el.type === "line" || el.type === "arrow") && el.points && el.points.length > 1) {
      const xs = el.points.map((p) => p[0]);
      const ys = el.points.map((p) => p[1]);
      // the points of a line may go to the left of its x
      const c = { x: el.x + (Math.min(...xs) + Math.max(...xs)) / 2, y: el.y + (Math.min(...ys) + Math.max(...ys)) / 2 };
      const list = el.points.map((p): Point => { const q = { x: el.x + p[0], y: el.y + p[1] }; return el.angle ? at(c, dist(c, q), angleTo(c, q) + (el.angle * 180) / Math.PI) : q; });
      if (el.customData?.arc) {
        const arc = arcThrough(list);
        if (!arc) continue;
        out.arcs.push(arc);
        out.points.push(arc.c, list[0], list[list.length - 1]);
      } else if (!el.roundness && list.length <= 12) {
        out.points.push(...list);
        for (let i = 1; i < list.length; i++) if (dist(list[i - 1], list[i]) > 1) out.segments.push({ a: list[i - 1], b: list[i] });
      }
    } else if (el.type === "ellipse") {
      out.points.push(mid);
      if (Math.abs(el.width - el.height) < 1 && el.width > 12) out.arcs.push({ c: mid, r: el.width / 2, from: 0, sweep: 360 });
    } else if (el.type === "rectangle" || el.type === "diamond") {
      const corners = (el.type === "diamond" ? [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]] : [[0, 0], [1, 0], [1, 1], [0, 1]]).map(([i, j]) => place({ x: el.x + i * el.width, y: el.y + j * el.height }));
      out.points.push(...corners);
      corners.forEach((p, i) => out.segments.push({ a: p, b: corners[(i + 1) % 4] }));
    }
  }
  out.points.push(...meetings(out));
  return out;
}

const onSegment = (s: Segment, p: Point) => {
  const l = dist(s.a, s.b);
  const t = ((p.x - s.a.x) * (s.b.x - s.a.x) + (p.y - s.a.y) * (s.b.y - s.a.y)) / l ** 2;
  return t > -1 / l && t < 1 + 1 / l;
};
export const onArc = (a: Arc, p: Point) => {
  if (Math.abs(a.sweep) >= 359.9) return true;
  const way = Math.sign(a.sweep) || 1;
  const gone = (((way * (angleTo(a.c, p) - a.from)) % 360) + 360) % 360;
  return gone <= Math.abs(a.sweep) + 1 || gone >= 359;
};
/** The points where the lines and the circles really meet. */
export function meetings({ segments, arcs }: Shapes): Point[] {
  const out: Point[] = [];
  segments.forEach((s, i) => {
    const d = { x: s.b.x - s.a.x, y: s.b.y - s.a.y };
    for (const t of segments.slice(i + 1)) {
      const e = { x: t.b.x - t.a.x, y: t.b.y - t.a.y };
      const det = d.x * e.y - d.y * e.x;
      if (Math.abs(det) < 1e-6 * dist(s.a, s.b) * dist(t.a, t.b)) continue;
      const k = ((t.a.x - s.a.x) * e.y - (t.a.y - s.a.y) * e.x) / det;
      const p = between(s.a, s.b, k);
      if (onSegment(s, p) && onSegment(t, p)) out.push(p);
    }
    for (const a of arcs) {
      const l = dist(s.a, s.b);
      const k = ((a.c.x - s.a.x) * d.x + (a.c.y - s.a.y) * d.y) / l ** 2;
      const foot = between(s.a, s.b, k);
      const h2 = a.r ** 2 - dist(a.c, foot) ** 2;
      if (h2 < -1) continue;
      const h = Math.sqrt(Math.max(0, h2)) / l;
      for (const p of [between(s.a, s.b, k - h), between(s.a, s.b, k + h)]) if (onSegment(s, p) && onArc(a, p)) out.push(p);
    }
  });
  arcs.forEach((a, i) => {
    for (const b of arcs.slice(i + 1)) {
      const d = dist(a.c, b.c);
      if (d < 1 || d > a.r + b.r + 0.5 || d < Math.abs(a.r - b.r) - 0.5) continue;
      const along = (d ** 2 + a.r ** 2 - b.r ** 2) / (2 * d);
      const up = (Math.acos(Math.max(-1, Math.min(1, along / a.r))) * 180) / Math.PI;
      for (const sign of [1, -1]) {
        const p = at(a.c, a.r, angleTo(a.c, b.c) + sign * up);
        if (onArc(a, p) && onArc(b, p)) out.push(p);
      }
    }
  });
  return out;
}

/** The nearest point of a drawing, and only if there's none, the nearest crossing of the grid. */
export function snap(p: Point, points: readonly Point[], reach: number, grid?: number): Point {
  let best: Point | null = null;
  for (const q of points) if (dist(p, q) <= reach && (!best || dist(p, q) < dist(p, best))) best = q;
  if (best) return best;
  if (!grid) return p;
  const near = { x: Math.round(p.x / grid) * grid, y: Math.round(p.y / grid) * grid };
  return dist(p, near) <= reach * 0.7 ? near : p;
}

/** The direction of an arm of the protractor: a line through the vertex, a point, or a whole degree from `zero`. */
export function snapAngle(degrees: number, v: Point, shapes: Shapes, zero: number): number {
  const ways = shapes.segments.flatMap((s) => {
    const l = dist(s.a, s.b);
    const off = Math.abs((s.b.x - s.a.x) * (s.a.y - v.y) - (s.a.x - v.x) * (s.b.y - s.a.y)) / l;
    return off < 4 && onSegment(s, v) ? [s.a, s.b].filter((p) => dist(p, v) > 12).map((p) => angleTo(v, p)) : [];
  });
  const points = shapes.points.filter((p) => dist(p, v) > 12).map((p) => angleTo(v, p));
  for (const [list, reach] of [[ways, 3], [points, 1]] as const) {
    const near = [...list].sort((a, b) => Math.abs(turn(a - degrees)) - Math.abs(turn(b - degrees)))[0];
    if (near !== undefined && Math.abs(turn(near - degrees)) <= reach) return near;
  }
  return zero + Math.round(turn(degrees - zero));
}

/** The points of an arc, close enough to look round. */
export function arcPoints({ c, r, from, sweep }: Arc): Point[] {
  const n = Math.max(2, Math.ceil(Math.abs(sweep) / 3));
  return Array.from({ length: n + 1 }, (_, i) => at(c, r, from + (sweep * i) / n));
}

/** How far along the line from a to b the point is, in units, rounded to a tenth. */
export const along = (a: Point, b: Point, p: Point) => Math.round((((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / dist(a, b) / unit()) * 10) / 10;
