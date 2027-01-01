import { angleTo, arcPoints, between, circleThrough, dist, turn, type Point } from "../instruments/geometry";
import { around, wider } from "./ink";
import { isClosed } from "./labels";
import { overlaps, type Box } from "./placement";
import { nearest } from "./straighten";

/** Cutting a drawing where others cross it, and making a line longer until the next one. Pure geometry. */

export interface Shape {
  id: string;
  /** In a closed shape the first point comes again at the end. */
  points: readonly Point[];
  /** A circle, a part of one or a curved line: its points aren't corners. */
  round?: boolean;
  /** A part of a circle goes on along it. */
  arc?: boolean;
}
type Line = readonly Point[];

/** An end that almost touches a line meets it, and a piece that is shorter than this is nothing. */
const TOUCH = 2;
/** How far each point is along the line. */
function along(line: Line): number[] {
  const out = [0];
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + dist(line[i - 1], line[i]));
  return out;
}
const boxes = new WeakMap<Line, Box>();
/** Kept by the line itself, because the same walls are asked about in every move of the mouse. */
function boxOf(line: Line): Box {
  const box = boxes.get(line) ?? wider(around(line), TOUCH);
  boxes.set(line, box);
  return box;
}

/** How far along the line others cross it or end on it, in order. */
export function meets(line: Line, walls: readonly Line[]): number[] {
  const far = along(line);
  const own = boxOf(line);
  const out: number[] = [];
  // only the two ends of the line can be a little short of what they touch
  const [first, last] = isClosed(line) ? [0, 0] : [1, line.length - 1];
  for (const wall of walls) {
    if (!overlaps(own, boxOf(wall))) continue;
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];
      const [dx, dy, size] = [q.x - p.x, q.y - p.y, dist(p, q)];
      for (let j = 1; j < wall.length; j++) {
        const [a, c] = [wall[j - 1], wall[j]];
        const [ex, ey, length] = [c.x - a.x, c.y - a.y, dist(a, c)];
        const det = dx * ey - dy * ex;
        if (Math.abs(det) < 1e-9 * size * length || !size || !length) continue;
        const k = ((a.x - p.x) * ey - (a.y - p.y) * ex) / det;
        const u = ((a.x - p.x) * dy - (a.y - p.y) * dx) / det;
        if (k < (i === first ? -TOUCH / size : -1e-9) || k > 1 + (i === last ? TOUCH / size : 1e-9) || u < -TOUCH / length || u > 1 + TOUCH / length) continue;
        out.push(far[i - 1] + Math.max(0, Math.min(1, k)) * size);
      }
    }
  }
  return out.sort((x, y) => x - y).filter((v, i, all) => !i || v - all[i - 1] > 0.5);
}

/** How far along the line its nearest place to `p` is, and how far that is from `p`. */
export function nearestOn(line: Line, p: Point): { at: number; far: number } {
  let best = { at: 0, far: Infinity };
  let gone = 0;
  for (let i = 1; i < line.length; i++) {
    const q = nearest(p, line[i - 1], line[i]);
    const far = dist(p, q);
    if (far < best.far) best = { at: gone + dist(line[i - 1], q), far };
    gone += dist(line[i - 1], line[i]);
  }
  return best;
}

/** The part of a line between two places along it. */
function part(line: Line, from: number, to: number): Point[] {
  const far = along(line);
  const at = (s: number): Point => {
    const i = Math.max(1, far.findIndex((f) => f >= s - 1e-9));
    return between(line[i - 1], line[i], (s - far[i - 1]) / (far[i] - far[i - 1] || 1));
  };
  return [at(from), ...line.filter((_, i) => far[i] > from + 0.01 && far[i] < to - 0.01), at(to)];
}

/** What a click at `p` takes away: up to the nearest crossing on each side, or a corner. null when nothing crosses there, and the whole of it would go. */
export function cutAt({ points, round }: Shape, walls: readonly Line[], p: Point): { gone: Point[]; rest: Point[][] } | null {
  const far = along(points);
  const total = far[far.length - 1];
  const { at } = nearestOn(points, p);
  const places = [...meets(points, walls), ...(round ? [] : far.slice(1, -1))].sort((x, y) => x - y);
  const real = (line: Point[]) => along(line)[line.length - 1] > TOUCH;
  if (!isClosed(points)) {
    const inner = places.filter((s) => s > TOUCH && s < total - TOUCH);
    const from = inner.filter((s) => s <= at).at(-1) ?? 0;
    const to = inner.find((s) => s > at) ?? total;
    return from === 0 && to === total ? null : { gone: part(points, from, to), rest: [part(points, 0, from), part(points, to, total)].filter(real) };
  }
  // around a closed line twice, so that a piece can go over its first point
  const twice = [...points, ...points.slice(1)];
  const stops = [...new Set([...(round ? [] : [0]), ...places].map((s) => (s > total - 0.5 ? 0 : s)))].sort((x, y) => x - y);
  if (stops.length < 2) return null;
  const from = stops.filter((s) => s <= at).at(-1) ?? stops[stops.length - 1] - total;
  const to = stops.find((s) => s > at) ?? stops[0] + total;
  const over = from < 0 ? total : 0;
  return { gone: part(twice, from + over, to + over), rest: [part(twice, to < total ? to : to - total, (to < total ? to : to - total) + total - (to - from))].filter(real) };
}

/** What a click near one end of a line adds to it, until the first line that it meets. null: it's closed, or there is nothing in front of it. */
export function stretch({ points, arc }: Shape, walls: readonly Line[], p: Point): { added: Point[]; line: Point[] } | null {
  if (isClosed(points)) return null;
  const back = dist(p, points[0]) < dist(p, points[points.length - 1]);
  const line = back ? [...points].reverse() : [...points];
  const end = line[line.length - 1];
  const before = line.filter((q) => dist(q, end) > 1).at(-1);
  if (!before) return null;
  let path: Point[] = [end, between(before, end, 1 + 20000 / dist(before, end))];
  if (arc) {
    const circle = circleThrough(line[0], line[Math.floor(line.length / 2)], end);
    if (!circle) return null;
    const { c, r } = circle;
    const from = angleTo(c, end);
    const way = Math.sign(turn(from - angleTo(c, before)));
    const left = ((way * (angleTo(c, line[0]) - from)) % 360 + 360) % 360;
    path = arcPoints({ c, r, from, sweep: way * left });
  }
  const to = meets(path, walls).find((s) => s > TOUCH);
  if (to === undefined) return null;
  const added = part(path, 0, to);
  const next = [...(arc ? line : line.slice(0, -1)), ...added.slice(1)];
  return { added, line: back ? next.reverse() : next };
}

/** What was written on the corners and the sides that are still there, by their new places. */
export function keptLabels(labels: ReadonlyMap<string, string>, was: Line, now: Line): Map<string, string> {
  const at = (line: Line, i: number) => (isClosed(line) ? line[(i + line.length - 1) % (line.length - 1)] : line[i]);
  const same = (a?: Point, b?: Point) => Boolean(a && b && dist(a, b) < 1);
  const ahead = (from?: Point, to?: Point) => (from && to ? Math.atan2(to.y - from.y, to.x - from.x) : NaN);
  const alike = (a: number, b: number) => Math.abs(Math.sin((a - b) / 2)) < 0.01;
  const out = new Map<string, string>();
  for (const [key, text] of labels) {
    const [, sign, kind, n] = /^([=/-]?)([vsa])(\d)$/.exec(key) ?? [];
    if (!kind) continue; // lines such as a height belong to the whole shape
    const i = Number(n);
    const j = now.findIndex((p, k) => same(p, at(was, i)) && (kind === "v"
      || (kind === "s" && same(at(now, k + 1), at(was, i + 1)))
      || (kind === "a" && alike(ahead(p, at(now, k + 1)), ahead(p, at(was, i + 1))) && alike(ahead(p, at(now, k - 1)), ahead(p, at(was, i - 1))))));
    if (j >= 0) out.set(`${sign}${kind}${j}`, text);
  }
  return out;
}
