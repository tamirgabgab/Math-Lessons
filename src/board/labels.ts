import type { Point } from "./placement";

/** Where names of corners, lengths of sides and sizes of angles are written on a drawn polygon or a line. Pure geometry. */

export interface LabelSpot {
  /** v0, s0, a0: the first corner, the side after it and its angle. */
  key: string;
  kind: "corner" | "side" | "angle";
  /** What is clicked. */
  dot: Point;
  /** The text goes from here in the direction `way`, `off` and then as much as its own size needs. */
  from: Point;
  way: Point;
  off: number;
  /** The directions of the two sides of an angle, and how far from the corner its mark is. */
  arc?: { u: Point; w: Point; r: number };
}

const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const plus = (a: Point, way: Point, by: number): Point => ({ x: a.x + way.x * by, y: a.y + way.y * by });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const long = (a: Point) => Math.hypot(a.x, a.y);
const unit = (a: Point): Point => ({ x: a.x / (long(a) || 1), y: a.y / (long(a) || 1) });

/** `line`: the corners in order. In a closed shape the first one comes again at the end. */
export function spotsOf(line: readonly Point[]): LabelSpot[] {
  const closed = line.length > 3 && long(minus(line[0], line[line.length - 1])) < 1;
  const points = closed ? line.slice(0, -1) : line;
  const n = points.length;
  const middle = { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
  const at = (i: number): Point | undefined => (closed ? points[(i + n) % n] : points[i]);
  return points.flatMap((p, i): LabelSpot[] => {
    const [before, after] = [at(i - 1), at(i + 1)];
    const [u, w] = [before, after].map((q) => q && unit(minus(q, p)));
    const both = plus(u ?? { x: 0, y: 0 }, w ?? { x: 0, y: 0 }, 1);
    // a corner that is flat has its angle on the side of the shape
    const flat = long(both) < 0.05;
    const across = u ?? w ?? { x: 1, y: 0 };
    const inward = flat ? unit({ x: -across.y, y: across.x }) : unit(both);
    const outward = { x: -inward.x, y: -inward.y };
    const out: LabelSpot[] = [{ key: `v${i}`, kind: "corner", dot: p, from: p, way: outward, off: 6 }];
    if (after) {
      const mid = { x: (p.x + after.x) / 2, y: (p.y + after.y) / 2 };
      const along = unit(minus(after, p));
      let way = { x: along.y, y: -along.x };
      const side = dot(way, minus(mid, middle));
      // away from the shape. A line alone has its length over it
      if (Math.abs(side) > 1 ? side < 0 : way.y > 0.01 || (Math.abs(way.y) <= 0.01 && way.x < 0)) way = { x: -way.x, y: -way.y };
      out.push({ key: `s${i}`, kind: "side", dot: mid, from: mid, way, off: 5 });
    }
    if (u && w && !flat) {
      const shorter = Math.min(long(minus(before!, p)), long(minus(after!, p)));
      const r = Math.min(30, shorter * 0.35);
      // in a narrow angle the text needs to be further, where there is room for it
      const half = Math.acos(Math.max(-1, Math.min(1, dot(u, w)))) / 2;
      const off = Math.max(r + 3, Math.min(shorter * 0.5, 13 / Math.sin(half) - 10));
      out.push({ key: `a${i}`, kind: "angle", dot: plus(p, inward, r), from: p, way: inward, off, arc: { u, w, r } });
    }
    return out;
  });
}

/** The left upper corner of a text of this size. */
export function textPlace({ from, way, off }: Pick<LabelSpot, "from" | "way" | "off">, width: number, height: number): Point {
  const c = plus(from, way, off + (Math.abs(way.x) * width) / 2 + (Math.abs(way.y) * height) / 2);
  return { x: c.x - width / 2, y: c.y - height / 2 };
}

/** The mark of an angle: a part of a circle, or a small square for 90. */
export function angleMark({ from, arc }: LabelSpot, right: boolean): Point[] {
  const { u, w, r } = arc!;
  if (right) {
    const s = Math.min(16, r * 0.7);
    return [plus(from, u, s), plus(plus(from, u, s), w, s), plus(from, w, s)];
  }
  const [start, end] = [Math.atan2(u.y, u.x), Math.atan2(w.y, w.x)];
  const sweep = Math.atan2(Math.sin(end - start), Math.cos(end - start));
  return Array.from({ length: 13 }, (_, i) => start + (sweep * i) / 12).map((t) => ({ x: from.x + r * Math.cos(t), y: from.y + r * Math.sin(t) }));
}

/** A number in an angle is in degrees. */
export const written = (kind: LabelSpot["kind"], text: string) => (kind === "angle" && /^\d+([.,]\d+)?$/.test(text.trim()) ? `${text.trim()}°` : text.trim());
export const isRight = (text: string) => text === "90°";

/** The first letter that isn't on the shape yet. */
export function nextLetter(used: readonly string[]): string {
  for (let i = 0; ; i++) {
    const letter = String.fromCharCode(65 + (i % 26)) + (i < 26 ? "" : String(Math.floor(i / 26)));
    if (!used.includes(letter)) return letter;
  }
}
