import { arrow, polyline } from "../draw/figures";
import type { Rat } from "../linalg/field";
import { circle, COLORS, text, type Skeleton } from "../probability/shapes";
import { inDecimals, isLine, plain, type Chain } from "./chain";

/** The transition diagram. The drawing on the board and the simulation share one layout. */
type P = [number, number];
export interface Edge {
  from: number;
  to: number;
  /** From the rim of one state to the rim of the other. */
  points: P[];
  label: P;
  text: string;
}
export interface Layout { nodes: P[]; r: number; edges: Edge[] }
export interface Box { x: number; y: number; w: number; h: number }

const bezier = ([ax, ay]: P, [bx, by]: P, [cx, cy]: P, t: number): P => [(1 - t) ** 2 * ax + 2 * t * (1 - t) * bx + t * t * cx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * by + t * t * cy];

/** States that only move to a neighbour stand in a line, and others on a circle. */
export function layoutOf(c: Chain, box: Box): Layout {
  const { P: M } = c;
  const n = M.length;
  const inLine = n === 2 || isLine(M);
  const longest = Math.max(...c.names.map((s) => s.length));
  const middle: P = [box.x + box.w / 2, box.y + box.h / 2];
  const gap = box.w / n;
  // room for the loops and their labels outside the circle
  const R = Math.min(box.w, box.h) / 2 - 58;
  const apart = inLine ? gap : 2 * R * Math.sin(Math.PI / n);
  const r = Math.max(13, Math.min(longest > 2 ? 28 : 22, apart * 0.27));
  const nodes = M.map((_, i): P => {
    if (inLine) return [box.x + gap * (i + 0.5), middle[1] + 8];
    const a = (2 * Math.PI * i) / n - Math.PI / 2;
    return [middle[0] + R * Math.cos(a), middle[1] + R * Math.sin(a)];
  });
  const edges: Edge[] = [];
  M.forEach((row, i) => row.forEach((x: Rat, j) => {
    if (!x.n) return;
    const [a, b] = [nodes[i], nodes[j]];
    const label = plain(x, inDecimals(c));
    if (i === j) {
      // a loop on the outer side
      const out: P = inLine ? [0, -1] : [(a[0] - middle[0]) / R, (a[1] - middle[1]) / R];
      const side: P = [-out[1], out[0]];
      const point = (u: number, v: number): P => [a[0] + out[0] * u + side[0] * v, a[1] + out[1] * u + side[1] * v];
      const k = 0.9 * r;
      const points = Array.from({ length: 21 }, (_, m): P => {
        const t = m / 20;
        const s = 3 * t * (1 - t);
        // a cubic curve that leaves and enters at the rim
        const [p0, p1, p2, p3] = [point(r * 0.86, -r * 0.5), point(r + 1.7 * k, -1.3 * k), point(r + 1.7 * k, 1.3 * k), point(r * 0.86, r * 0.5)];
        return [0, 1].map((d) => (1 - t) ** 3 * p0[d] + s * (1 - t) * p1[d] + s * t * p2[d] + t ** 3 * p3[d]) as P;
      });
      edges.push({ from: i, to: j, points, label: point(r + 1.28 * k + 13, 0), text: label });
      return;
    }
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const d = Math.hypot(dx, dy);
    // each direction bends to its own side
    const back = M[j][i].n > 0n;
    const bend = (inLine ? 0.5 : back ? 0.26 : 0) * d;
    const normal: P = [dy / d, -dx / d];
    const pull: P = [(a[0] + b[0]) / 2 + normal[0] * bend, (a[1] + b[1]) / 2 + normal[1] * bend];
    const points = Array.from({ length: 61 }, (_, m) => bezier(a, pull, b, m / 60)).filter((p) => Math.hypot(p[0] - a[0], p[1] - a[1]) >= r && Math.hypot(p[0] - b[0], p[1] - b[1]) >= r + 2);
    // on a circle the middle is where the diagonals meet, so the label stands closer to the first state
    const at = bezier(a, pull, b, inLine ? 0.5 : 0.4);
    edges.push({ from: i, to: j, points, label: [at[0] + normal[0] * 13, at[1] + normal[1] * 13], text: label });
  }));
  return { nodes, r, edges };
}

export function chainPicture(c: Chain): Skeleton[] {
  const n = c.P.length;
  const line = n === 2 || isLine(c.P);
  const { nodes, r, edges } = layoutOf(c, { x: 0, y: 0, w: line ? n * 130 : 460, h: line ? 190 : 430 });
  return [
    ...edges.flatMap(({ points, from: a, to: b }) => {
      // Excalidraw makes the head of a short arrow small
      const end = points[points.length - 1];
      let from = points.length - 2;
      while (from > 1 && Math.hypot(points[from][0] - end[0], points[from][1] - end[1]) < (a === b ? 14 : 24)) from--;
      return [polyline(points.slice(0, from + 1), { color: COLORS.muted, width: 2 }), arrow(points[from], end, { color: COLORS.muted, width: 2 })];
    }),
    ...nodes.flatMap(([x, y], i) => [circle(x, y, r, { stroke: COLORS.prob, strokeWidth: 2 }), text(x, y, c.names[i], { size: c.names[i].length > 2 ? 16 : 20 })]),
    ...edges.map((e) => text(e.label[0], e.label[1], e.text, { size: 17, color: COLORS.prob })),
  ];
}
