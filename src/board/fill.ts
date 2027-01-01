import { dist } from "../instruments/geometry";
import { around, inside, wider } from "./ink";
import type { Box, Point } from "./placement";
import { corners, nearest } from "./straighten";

/** The area around a point that lines close together, like the paint bucket of a drawing program. Pure geometry. */

export interface Wall { id: string; points: readonly Point[] }
export interface Area { /** One line around it, which goes into each hole and back. */ points: Point[]; /** The lines that close it. */ of: string[] }

const CELL = 2;
/** At most this many cells in a row: on a wide area they are bigger. */
const MOST = 1500;
/** How far the end of a line may be from the next line. The smallest that closes the area is taken. */
const GAPS = [0, 10, 22];
/** What is smaller than this inside the area is a letter or a dot, and the area goes on under it. */
const HOLE = 30;

/** Short lines from open ends to the nearest line. An end that is already on another line needs none. */
function bridges(walls: readonly (Wall & { box: Box })[], gap: number): Point[][] {
  return walls.flatMap(({ points }, i) =>
    [points, [...points].reverse()].flatMap((line) => {
      const p = line[0];
      let best: Point | null = null;
      walls.forEach((other, j) => {
        if (!inside(p, wider(other.box, gap))) return;
        // on its own line only what is far along it counts, or every end would be near itself
        let along = 0;
        const own = j === i ? line : other.points;
        for (let k = 1; k < own.length; k++) {
          const before = along;
          along += dist(own[k - 1], own[k]);
          if (j === i && before < 3 * gap) continue;
          const q = nearest(p, own[k - 1], own[k]);
          if (dist(p, q) <= gap && (!best || dist(p, q) < dist(p, best))) best = q;
        }
      });
      return best ? [[p, best]] : [];
    }));
}

/** The place where two sides meet. */
function meeting([a, b]: readonly Point[], [c, d]: readonly Point[]): Point | null {
  const det = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (Math.abs(det) < 1e-9) return null;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / det;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / det;
  return t >= -0.05 && t <= 1.05 && u >= -0.05 && u <= 1.05 ? { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) } : null;
}

const size = (line: readonly Point[]) => line.reduce((sum, p, i) => { const q = line[(i + 1) % line.length]; return sum + p.x * q.y - q.x * p.y; }, 0) / 2;

/** The lines around the cells of `has`: an area one way around, and its holes the other way. */
function rings(has: (x: number, y: number) => boolean, n: number): Point[][] {
  const next = new Map<number, number[]>(); // from a corner of the cells to the ones after it
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    const from = y1 * (n + 1) + x1;
    next.set(from, [...(next.get(from) ?? []), y2 * (n + 1) + x2]);
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!has(x, y)) continue;
      if (!has(x, y - 1)) add(x, y, x + 1, y);
      if (!has(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!has(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!has(x - 1, y)) add(x, y + 1, x, y);
    }
  const out: Point[][] = [];
  for (const start of next.keys()) {
    const ring: Point[] = [];
    for (let at = start, to = next.get(at)?.pop(); to !== undefined; at = to, to = next.get(at)?.pop()) ring.push({ x: at % (n + 1), y: Math.floor(at / (n + 1)) });
    if (ring.length) out.push(ring);
  }
  return out;
}

/** The area inside this window, or null when it goes out of it. */
function within(at: Point, walls: readonly Wall[], more: readonly Point[][], side: number): Area | null {
  const cell = Math.max(CELL, side / MOST);
  const n = Math.ceil(side / cell);
  const [x0, y0] = [at.x - side / 2, at.y - side / 2];
  const owner = new Int32Array(n * n); // 0: free, -1: a bridge, otherwise the number of the wall
  const draw = (line: readonly Point[], id: number) => {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const steps = Math.ceil((2 * dist(a, b)) / cell) || 1;
      for (let k = 0; k <= steps; k++) {
        const [x, y] = [Math.floor((a.x + ((b.x - a.x) * k) / steps - x0) / cell), Math.floor((a.y + ((b.y - a.y) * k) / steps - y0) / cell)];
        if (x >= 0 && y >= 0 && x < n && y < n) owner[y * n + x] = id;
      }
    }
  };
  for (const line of more) draw(line, -1);
  walls.forEach((wall, i) => draw(wall.points, i + 1));

  const IN = 1;
  const OUT = 2;
  const mark = new Uint8Array(n * n);
  /** Marks everything that is reached from these cells. Returns them, or null when they come to the edge. */
  const spread = (from: number[], as: number, over: (c: number) => boolean, stop: boolean): number[] | null => {
    const found = from.filter((c) => !mark[c] && over(c));
    for (const c of found) mark[c] = as;
    const go = (d: number) => void (!mark[d] && over(d) && (mark[d] = as) && found.push(d));
    for (let i = 0; i < found.length; i++) {
      const c = found[i];
      const x = c % n;
      if (stop && (x === 0 || x === n - 1 || c < n || c >= n * n - n)) return null;
      if (x > 0) go(c - 1);
      if (x < n - 1) go(c + 1);
      if (c >= n) go(c - n);
      if (c < n * n - n) go(c + n);
    }
    return found;
  };
  const middle = Math.floor(n / 2) * n + Math.floor(n / 2);
  // a click exactly on a line is a click beside it
  const start = [middle, middle + 1, middle - 1, middle + n, middle - n, middle + 2, middle - 2, middle + 2 * n, middle - 2 * n].find((c) => !owner[c]);
  if (start === undefined || !spread([start], IN, (c) => !owner[c], true)) return null;

  const edge = Array.from({ length: n }, (_, i) => [i, n * n - 1 - i, i * n, i * n + n - 1]).flat();
  spread(edge, OUT, () => true, false);
  // what is left is inside: lines, and what other lines close
  for (let c = 0; c < n * n; c++) {
    if (mark[c] || owner[c]) continue;
    const found = spread([c], IN, (d) => !owner[d], false)!;
    const box = around(found.map((d) => ({ x: d % n, y: Math.floor(d / n) })));
    if (Math.min(box.width, box.height) * cell > HOLE) for (const d of found) mark[d] = OUT;
  }
  for (let c = 0; c < n * n; c++) if (!mark[c]) mark[c] = [c - 1, c + 1, c - n, c + n].some((d) => mark[d] === OUT) ? OUT : IN;

  // up to the middle of the lines around it
  const of = new Set<number>();
  const isIn = (map: Uint8Array) => (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && map[y * n + x] === IN;
  const has = isIn(mark);
  const wide = new Uint8Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const c = y * n + x;
      if (has(x, y)) wide[c] = 1;
      else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) {
        wide[c] = 1;
        if (owner[c] > 0) of.add(owner[c] - 1);
      }
    }
  const lines = [...walls.map((w) => w.points), ...more];
  const near = 3 * cell;
  const reach = lines.map((line) => ({ line, box: wider(around(line), near) }));
  /** The same corner exactly: of a line, where two lines meet, or at least on a line. */
  const exact = (p: Point): Point => {
    const close = reach.filter(({ box }) => inside(p, box)).flatMap(({ line }) => line.slice(1).map((b, i) => [line[i], b])).filter(([a, b]) => dist(p, nearest(p, a, b)) < near);
    const best = (list: readonly (Point | null)[]) => list.reduce<Point | null>((best, q) => (q && dist(p, q) < near && (!best || dist(p, q) < dist(p, best)) ? q : best), null);
    const meet = close.flatMap((one, i) => close.slice(i + 1).map((other) => meeting(one, other)));
    return best(meet) ?? best(close.map(([a, b]) => nearest(p, a, b))) ?? p;
  };
  const all = rings(isIn(wide), n)
    .map((ring) => {
      const line = ring.map((p) => ({ x: x0 + p.x * cell, y: y0 + p.y * cell }));
      const exactly = corners([...line, line[0]], 0.9 * cell).map(exact);
      return corners([...exactly.slice(0, -1), exactly[0]], 0.3);
    })
    .filter((ring) => Math.abs(size(ring)) > HOLE);
  const [outer] = all.filter((r) => size(r) > 0).sort((a, b) => size(b) - size(a));
  if (!outer) return null;
  const points = all.filter((r) => size(r) < 0).reduce((line, hole) => {
    // in to the hole and back on the shortest way
    let way = { far: Infinity, i: 0, j: 0 };
    line.forEach((p, i) => hole.slice(0, -1).forEach((q, j) => { if (dist(p, q) < way.far) way = { far: dist(p, q), i, j }; }));
    return [...line.slice(0, way.i + 1), ...hole.slice(way.j, -1), ...hole.slice(0, way.j + 1), ...line.slice(way.i)];
  }, outer);
  return { points, of: [...of].map((i) => walls[i].id) };
}

/** The area that is closed around `at`, or null when it's open. */
export function areaAt(at: Point, lines: readonly Wall[]): Area | null {
  const walls = lines.map((w) => ({ ...w, box: around(w.points) }));
  const box = around([at, ...walls.flatMap((w) => w.points)]);
  // the window that holds everything: what gets out of it isn't closed
  const all = 2 * Math.max(at.x - box.x, box.x + box.width - at.x, at.y - box.y, box.y + box.height - at.y) + 20;
  if (!walls.length || !inside(at, box)) return null;
  for (const gap of GAPS) {
    const closing = gap ? bridges(walls, gap) : [];
    for (let side = 500; ; side *= 2.5) {
      const now = Math.min(side, all);
      const window = { x: at.x - now / 2, y: at.y - now / 2, width: now, height: now };
      const here = walls.filter(({ box: b }) => b.x <= window.x + now && b.x + b.width >= window.x && b.y <= window.y + now && b.y + b.height >= window.y);
      const area = within(at, here, closing, now);
      if (area) return area;
      if (now === all) break;
    }
  }
  return null;
}

/** The line around an area after one of its shapes changed: every point that was on the shape stays at the same part of the same side. */
export const followed = (points: readonly Point[], was: readonly Point[], now: readonly Point[]): Point[] =>
  points.map((p) => {
    const at = was.slice(1).map((b, i) => ({ i, q: nearest(p, was[i], b) })).reduce((best, x) => (dist(p, x.q) < dist(p, best.q) ? x : best));
    if (dist(p, at.q) > 3) return p; // it's on another line
    const t = dist(was[at.i], at.q) / (dist(was[at.i], was[at.i + 1]) || 1);
    return { x: now[at.i].x + t * (now[at.i + 1].x - now[at.i].x), y: now[at.i].y + t * (now[at.i + 1].y - now[at.i].y) };
  });
