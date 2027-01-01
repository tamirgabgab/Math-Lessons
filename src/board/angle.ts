import { dist, type Point } from "../instruments/geometry";

/** The angle between two lines that a click inside it means, also when only their continuations meet. Pure geometry. */

/** One side of a drawing. `id`: of its element. */
export interface Side { id: string; a: Point; b: Point }
export interface Angle {
  p: Point;
  sides: [Side, Side];
  /** The far end of each side, as it goes out of the corner. */
  a: Point;
  b: Point;
  /** From the corner to where a side begins, when it stops before it. */
  more: [Point, Point][];
}

/** A side that is so near the corner touches it, and one that goes past it by less than this has no other half. */
const TOUCH = 2;
const PAST = 5;

/** `reach`: how far from the corner the click can be. */
export function angleAt(sides: readonly Side[], mouse: Point, reach: number): Angle | null {
  const lines = sides.map((side) => {
    const size = dist(side.a, side.b);
    return { side, u: { x: (side.b.x - side.a.x) / size, y: (side.b.y - side.a.y) / size } };
  }).filter(({ side: { a }, u }) => Math.abs((mouse.x - a.x) * u.y - (mouse.y - a.y) * u.x) < reach);
  let best: { angle: Angle; far: number; open: number } | null = null;
  lines.forEach((one, i) => {
    for (const two of lines.slice(i + 1)) {
      const det = one.u.x * two.u.y - one.u.y * two.u.x;
      if (Math.abs(det) < 0.05) continue;
      const k = ((two.side.a.x - one.side.a.x) * two.u.y - (two.side.a.y - one.side.a.y) * two.u.x) / det;
      const p = { x: one.side.a.x + k * one.u.x, y: one.side.a.y + k * one.u.y };
      const far = dist(p, mouse);
      if (far > reach) continue;
      // the half of each line that the mouse is beside
      const m = { x: mouse.x - p.x, y: mouse.y - p.y };
      const ways = [(m.x * two.u.y - m.y * two.u.x) / det, (one.u.x * m.y - one.u.y * m.x) / det].map((v) => (v < 0 ? -1 : 1));
      const rays = [one, two].map(({ side, u }, j) => {
        const along = (q: Point) => ways[j] * ((q.x - p.x) * u.x + (q.y - p.y) * u.y);
        const [near, end] = along(side.a) < along(side.b) ? [side.a, side.b] : [side.b, side.a];
        return { near, end, gap: along(near), long: along(end) };
      });
      if (rays.some((r) => r.long < PAST)) continue;
      const open = Math.acos(ways[0] * ways[1] * (one.u.x * two.u.x + one.u.y * two.u.y));
      const more = rays.filter((r) => r.gap > TOUCH).map((r): [Point, Point] => [p, r.near]);
      // lines that really meet come first, then the nearest corner, and in it the smallest angle around the mouse
      const order = best && (Number(more.length > 0) - Number(best.angle.more.length > 0) || (Math.abs(far - best.far) > TOUCH ? far - best.far : open - best.open));
      if (order === null || order < 0) best = { angle: { p, sides: [one.side, two.side], a: rays[0].end, b: rays[1].end, more }, far, open };
    }
  });
  return (best as { angle: Angle } | null)?.angle ?? null;
}

const GREEK = [..."αβγδθφψω"];
/** The first letter that isn't written on the board yet. */
export const nextGreek = (used: readonly string[]) => GREEK.find((letter) => !used.includes(letter)) ?? GREEK[0];
