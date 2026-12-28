import { COLORS, dot, line, text, type Skeleton } from "../probability/shapes";

/** Screen coordinates: y grows downwards. */
export type P = readonly [number, number];

export const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
export const mult = (a: P, k: number): P => [a[0] * k, a[1] * k];
export const len = (a: P) => Math.hypot(a[0], a[1]);
export const unit = (a: P): P => mult(a, 1 / (len(a) || 1));
export const mid = (a: P, b: P): P => mult(add(a, b), 0.5);
export const along = (a: P, b: P, t: number): P => add(a, mult(sub(b, a), t));
export const centroid = (ps: readonly P[]): P => mult(ps.reduce(add, [0, 0] as P), 1 / ps.length);
/** Point on a circle; the angle is in degrees, counter-clockwise like in class. */
export const onCircle = (c: P, r: number, deg: number): P => [c[0] + r * Math.cos((deg * Math.PI) / 180), c[1] - r * Math.sin((deg * Math.PI) / 180)];

/** Foot of the perpendicular from p to the line ab. */
export function foot(p: P, a: P, b: P): P {
  const d = sub(b, a);
  const t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2);
  return along(a, b, t);
}

export const seg = (a: P, b: P, opts?: Parameters<typeof line>[4]) => line(a[0], a[1], b[0], b[1], opts);

export function polyline(ps: readonly P[], { color = COLORS.ink, width = 2, dashed = false } = {}): Skeleton {
  const [o] = ps;
  return {
    type: "line",
    x: o[0],
    y: o[1],
    points: ps.map((p) => [p[0] - o[0], p[1] - o[1]]) as never,
    strokeColor: color,
    strokeWidth: width,
    strokeStyle: dashed ? "dashed" : "solid",
    roughness: 0,
  };
}

/** Closed outline. */
export const polygon = (ps: readonly P[], opts?: Parameters<typeof polyline>[1]) => polyline([...ps, ps[0]], opts);

export function arrow(a: P, b: P, { color = COLORS.sets[0], width = 2 } = {}): Skeleton {
  return {
    type: "arrow",
    x: a[0],
    y: a[1],
    points: [
      [0, 0],
      [b[0] - a[0], b[1] - a[1]],
    ] as never,
    strokeColor: color,
    strokeWidth: width,
    roughness: 0,
    endArrowhead: "triangle",
    // a thin arrow is an axis, and not a vector that can be added to others
    ...(width === 1 ? { customData: { axis: true } } : {}),
  };
}

/** Part of an ellipse, angles in degrees, counter-clockwise. */
export function arc(c: P, rx: number, ry: number, from: number, to: number, opts?: Parameters<typeof polyline>[1]): Skeleton {
  const n = Math.max(8, Math.ceil(Math.abs(to - from) / 6));
  const ps = Array.from({ length: n + 1 }, (_, i): P => {
    const t = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [c[0] + rx * Math.cos(t), c[1] - ry * Math.sin(t)];
  });
  return polyline(ps, opts);
}

const degrees = (v: P) => (Math.atan2(-v[1], v[0]) * 180) / Math.PI;

/** Arc of the angle at `v` between the rays to a and b (the smaller one). */
export function angleMark(v: P, a: P, b: P, { r = 26, color = COLORS.sets[1], label = "" } = {}): Skeleton[] {
  const from = degrees(sub(a, v));
  let sweep = degrees(sub(b, v)) - from;
  if (sweep > 180) sweep -= 360;
  if (sweep < -180) sweep += 360;
  const out = [arc(v, r, r, from, from + sweep, { color, width: 1 })];
  if (label) {
    // in a narrow angle the label moves away from the vertex until it fits between the sides
    const half = (Math.abs(sweep) / 2) * (Math.PI / 180);
    const p = onCircle(v, Math.max(r + 16, Math.min(90, (6 + label.length * 4) / Math.sin(half))), from + sweep / 2);
    out.push(text(p[0], p[1], label, { size: 18, color }));
  }
  return out;
}

/** The little square of a right angle. */
export function rightAngle(v: P, a: P, b: P, size = 14): Skeleton {
  const u = mult(unit(sub(a, v)), size);
  const w = mult(unit(sub(b, v)), size);
  return polyline([add(v, u), add(add(v, u), w), add(v, w)], { color: COLORS.sets[1], width: 1 });
}

/** Marks for equal segments. */
export function ticks(a: P, b: P, count = 1): Skeleton[] {
  const u = unit(sub(b, a));
  const n: P = [-u[1], u[0]];
  const m = mid(a, b);
  return Array.from({ length: count }, (_, i) => {
    const c = add(m, mult(u, (i - (count - 1) / 2) * 6));
    return seg(add(c, mult(n, 7)), add(c, mult(n, -7)), { color: COLORS.sets[1], width: 2 });
  });
}

/** A vertex letter, moved away from `from`. */
export function vertexLabel(p: P, value: string, from: P, distance = 20): Skeleton {
  const d = unit(sub(p, from));
  const at = add(p, mult(d, distance));
  return text(at[0], at[1], value, { size: 22 });
}

/** A side label, on the side of the segment away from `from`. */
export function sideLabel(a: P, b: P, value: string, from: P, color = COLORS.prob): Skeleton {
  const m = mid(a, b);
  const u = unit(sub(b, a));
  let n: P = [-u[1], u[0]];
  if ((m[0] + n[0] - from[0]) ** 2 + (m[1] + n[1] - from[1]) ** 2 < (m[0] - n[0] - from[0]) ** 2 + (m[1] - n[1] - from[1]) ** 2) n = mult(n, -1);
  const at = add(m, mult(n, 14 + value.length * 3 * Math.abs(n[0])));
  return text(at[0], at[1], value, { size: 18, color });
}

export const point = (p: P, color = COLORS.ink) => dot(p[0], p[1], 4, color);

/** "A B C", "A,B,C" or "ABC" → letters, completed from the defaults. */
export function letters(input: string, defaults: string): string[] {
  const parts = /[\s,]/.test(input.trim()) ? input.trim().split(/[\s,]+/) : (input.trim().match(/[^'\d₀-₉]['\d₀-₉]*/gu) ?? []);
  return defaults.split(" ").map((d, i) => parts[i] || d);
}
