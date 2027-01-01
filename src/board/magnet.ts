import { at, between, dist, shapesOf, type Drawn, type Point, type Segment } from "../instruments/geometry";

/** What the end of a line is drawn to, when it's near enough. Pure. */

export const WHY = { corner: "קצה", center: "מרכז", middle: "אמצע", crossing: "חיתוך", foot: "מאונך" };
export interface Magnet extends Point { why: keyof typeof WHY }
export interface Magnets { points: Magnet[]; segments: Segment[] }

/** Everything on the board that a line can be drawn to. */
export function magnetsOf(elements: readonly Drawn[]): Magnets {
  const shapes = shapesOf(elements);
  const ends = [...shapes.segments.flatMap((s) => [s.a, s.b]), ...shapes.arcs.filter((a) => Math.abs(a.sweep) < 359).flatMap((a) => [at(a.c, a.r, a.from), at(a.c, a.r, a.from + a.sweep)])];
  const centers = [...shapes.arcs.map((a) => a.c), ...elements.filter((el) => el.type === "ellipse").map((el) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 }))];
  const among = (p: Point, list: readonly Point[]) => list.some((q) => dist(p, q) < 1);
  const why = (p: Point) => (among(p, ends) ? "corner" : among(p, centers) ? "center" : "crossing");
  return { points: [...shapes.points.map((p): Magnet => ({ x: p.x, y: p.y, why: why(p) })), ...shapes.segments.map((s): Magnet => ({ ...between(s.a, s.b, 0.5), why: "middle" }))], segments: shapes.segments };
}

/** The nearest of them to `p`. `from`: where the line begins, for the place where it meets a side at a right angle. */
export function pulled(p: Point, { points, segments }: Magnets, reach: number, from?: Point): Magnet | null {
  const near = (list: readonly Magnet[]) => list.filter((q) => dist(p, q) <= reach && !(from && dist(from, q) < 1)).reduce<Magnet | null>((best, q) => (best && dist(p, best) <= dist(p, q) ? best : q), null);
  const point = near(points);
  if (point || !from) return point;
  return near(segments.flatMap((s): Magnet[] => {
    const t = ((from.x - s.a.x) * (s.b.x - s.a.x) + (from.y - s.a.y) * (s.b.y - s.a.y)) / dist(s.a, s.b) ** 2;
    const foot = between(s.a, s.b, t);
    return t > 0 && t < 1 && dist(from, foot) > 2 * reach ? [{ ...foot, why: "foot" }] : [];
  }));
}
