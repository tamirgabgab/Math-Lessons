import { cross, degrees, dot, minus, norm, plus, times, type V3 } from "../../spatial/common";
import { exactly } from "../plane";
import type { View } from "./view";

/** Points on the edges of a body, and the polygon in which a plane cuts it. */
export type Edge = readonly [string, string];
export interface OnEdge { edge: number; t: number }

/** The points where the plane meets the body, in their order around the polygon. */
export function cutBy(v: Record<string, V3>, edges: readonly Edge[], at: V3, n: V3): V3[] {
  const size = norm(n);
  const side = (p: V3) => dot(minus(p, at), n) / size;
  const big = Math.max(...Object.values(v).map((p) => norm(minus(p, at)))) || 1;
  const eps = 1e-7 * big;
  const found: V3[] = [];
  const add = (p: V3) => { if (!found.some((q) => norm(minus(p, q)) < 1e-6 * big)) found.push(p); };
  for (const [a, b] of edges) {
    const [p, q] = [side(v[a]), side(v[b])];
    if (Math.abs(p) < eps) add(v[a]);
    if (Math.abs(q) < eps) add(v[b]);
    if (p * q < 0 && Math.abs(p) >= eps && Math.abs(q) >= eps) add(plus(v[a], minus(v[b], v[a]), p / (p - q)));
  }
  if (found.length < 3) return found;
  const c = times(1 / found.length, found.reduce((x, y) => plus(x, y)));
  const e1 = minus(found[0], c);
  const e2 = cross(times(1 / size, n), e1);
  const turn = (p: V3) => Math.atan2(dot(minus(p, c), e2), dot(minus(p, c), e1));
  return [...found].sort((x, y) => turn(x) - turn(y));
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6 * (1 + Math.abs(a));
/** What the polygon is called. */
export function shapeName(ps: readonly V3[]): string {
  const n = ps.length;
  const side = ps.map((p, i) => minus(ps[(i + 1) % n], p));
  const len = side.map(norm);
  const corner = ps.map((_, i) => degrees(-dot(side[i], side[(i + n - 1) % n]) / (len[i] * len[(i + n - 1) % n])));
  const equal = len.every((x) => near(x, len[0]));
  const right = corner.map((x) => near(x, 90));
  if (n === 3) {
    if (equal) return "משולש שווה צלעות";
    const two = near(len[0], len[1]) || near(len[1], len[2]) || near(len[0], len[2]);
    return `משולש${two ? " שווה שוקיים" : ""}${right.some(Boolean) ? (two ? " וישר זווית" : " ישר זווית") : ""}`;
  }
  if (n === 4) {
    const flat = (i: number) => norm(cross(side[i], side[i + 2])) < 1e-6 * len[i] * len[i + 2];
    const [p, q] = [flat(0), flat(1)];
    if (p && q) return right.every(Boolean) ? (equal ? "ריבוע" : "מלבן") : equal ? "מעוין" : "מקבילית";
    if (p || q) return `טרפז${near(...(p ? [len[1], len[3]] : [len[0], len[2]]) as [number, number]) ? " שווה שוקיים" : ""}`;
    return (near(len[0], len[1]) && near(len[2], len[3])) || (near(len[1], len[2]) && near(len[3], len[0])) ? "דלתון" : "מרובע";
  }
  const name = { 5: "מחומש", 6: "משושה" }[n] ?? `מצולע עם ${n} צלעות`;
  return equal && corner.every((x) => near(x, corner[0])) ? `${name} משוכלל` : name;
}

/** Round values of the place on an edge: the ends, the middle, thirds, quarters. */
export const STOPS = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];
export const stop = (t: number, within = 0.03) => STOPS.find((s) => Math.abs(s - t) < within) ?? Number(t.toFixed(2));

/** The point of an edge nearest to the mouse. The edge that the point is on now is preferred a little, so that it doesn't jump. */
export function nearestOn(v: View, points: Record<string, V3>, edges: readonly Edge[], now: number, x: number, y: number): OnEdge {
  let best = { edge: now, t: 0, d: Infinity };
  edges.forEach(([a, b], edge) => {
    const [p, q] = [v.to(points[a]), v.to(points[b])];
    const u = [q[0] - p[0], q[1] - p[1]];
    const t = Math.max(0, Math.min(1, ((x - p[0]) * u[0] + (y - p[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2 || 1)));
    const d = Math.hypot(p[0] + t * u[0] - x, p[1] + t * u[1] - y) - (edge === now ? 12 : 0);
    if (d < best.d) best = { edge, t, d };
  });
  return { edge: best.edge, t: stop(best.t) };
}
/** "PB = ⅓·AB", or the vertex that the point is on. */
export function placeText([a, b]: Edge, t: number, name: string): string {
  if (t <= 0) return `${name} = ${a}`;
  if (t >= 1) return `${name} = ${b}`;
  const k = Math.abs(t - 0.5) < 1e-9 ? "1:1" : (() => { for (const q of [3, 4, 5]) for (let p = 1; p < q; p++) if (Math.abs(t - p / q) < 1e-9) return `${p}:${q - p}`; return `${exactly(t, 2)}:${exactly(1 - t, 2)}`; })();
  return `${a}${name}:${name}${b} = ${k}`;
}
