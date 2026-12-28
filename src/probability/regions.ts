import type { Box, Point } from "../board/placement";

/** The regions of a Venn diagram as outlines. A region is a number whose bits say in which circles it is; 0 is outside all of them. Pure. */

const TURN = 2 * Math.PI;
/** Points on a whole circle. */
const FINE = 72;

const at = (o: Box, t: number): Point => ({ x: o.x + (o.width / 2) * (1 + Math.cos(t)), y: o.y + (o.height / 2) * (1 + Math.sin(t)) });
/** Negative inside the circle, positive outside. A circle that was stretched is an ellipse. */
const side = (o: Box, p: Point) => Math.hypot((p.x - o.x) / (o.width / 2) - 1, (p.y - o.y) / (o.height / 2) - 1) - 1;
export const regionAt = (circles: readonly Box[], p: Point) => circles.reduce((mask, o, i) => mask | (side(o, p) < 0 ? 1 << i : 0), 0);
const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

/** Where the circle crosses the others, by the angle on it. */
function crossings(own: Box, others: readonly Box[]): number[] {
  const found: number[] = [];
  for (const o of others) {
    const f = (t: number) => side(o, at(own, t));
    for (let i = 0; i < 360; i++) {
      let [lo, hi] = [(i * TURN) / 360, ((i + 1) * TURN) / 360];
      if (f(lo) < 0 === f(hi) < 0) continue;
      for (const start = f(lo) < 0; hi - lo > 1e-10; ) {
        const m = (lo + hi) / 2;
        if (f(m) < 0 === start) lo = m;
        else hi = m;
      }
      found.push(lo);
    }
  }
  return found.sort((x, y) => x - y);
}

/** The outlines of every region. The arcs of the circles between two crossings are each on the edge of two regions. */
export function outlines(circles: readonly Box[]): Map<number, Point[][]> {
  const arcs = new Map<number, Point[][]>();
  const add = (mask: number, arc: Point[]) => arcs.set(mask, [...(arcs.get(mask) ?? []), arc]);
  circles.forEach((own, i) => {
    const cuts = crossings(own, circles.filter((o) => o !== own));
    const ends = cuts.length ? cuts : [0];
    ends.forEach((from, k) => {
      const to = ends[k + 1] ?? ends[0] + TURN;
      const n = Math.max(2, Math.ceil(((to - from) / TURN) * FINE));
      const arc = Array.from({ length: n + 1 }, (_, j) => at(own, from + ((to - from) * j) / n));
      const others = regionAt(circles, at(own, (from + to) / 2)) & ~(1 << i);
      add(others | (1 << i), arc);
      add(others, [...arc].reverse());
    });
  });
  return new Map([...arcs].map(([mask, list]) => [mask, chained(list)]));
}
/** Arcs that go one after the other become closed lines. */
function chained(arcs: readonly Point[][]): Point[][] {
  const left = [...arcs];
  const loops: Point[][] = [];
  while (left.length) {
    const loop = left.shift()!.slice();
    while (left.length && far(loop[0], loop.at(-1)!) > 1e-3) {
      const next = left.reduce((best, arc) => (far(arc[0], loop.at(-1)!) < far(best[0], loop.at(-1)!) ? arc : best));
      left.splice(left.indexOf(next), 1);
      loop.push(...next.slice(1));
    }
    loops.push(loop);
  }
  return loops;
}

/**
 * What is outside the circles and inside the frame, as one closed line that goes in to the circles and back.
 * shortcut: one outline inside the frame, as in every diagram that the tool draws; circles that were moved apart need a way in to each.
 */
export function around(frame: Box, [hole]: readonly Point[][]): Point[] {
  const first = hole.reduce((best, p, i) => (p.x < hole[best].x ? i : best), 0);
  const ring = [...hole.slice(first), ...hole.slice(0, first + 1)];
  const [left, right, top, bottom] = [frame.x, frame.x + frame.width, frame.y, frame.y + frame.height];
  const gate = { x: left, y: ring[0].y };
  return [gate, { x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }, gate, ...ring, gate];
}
