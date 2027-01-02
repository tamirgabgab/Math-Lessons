import { cross, dot, minus, norm, plus, times, type V3 } from "../../spatial/common";
import { H, W, type Handle } from "../types";
import { INK, line, poly, text, type P } from "../svg";

/** The camera of the simulations in space: degrees around the z axis, and degrees above the ground. */
export type Cam = { az: number; el: number };
export const FRONT: Cam = { az: -62, el: 20 };

export interface View {
  to: (p: V3) => P;
  /** From the body to the viewer, of length 1. */
  eye: V3;
  /** To the right of the picture, of length 1. */
  right: V3;
  /** Pixels in one unit. */
  k: number;
  /** The middle of the picture in space. */
  middle: V3;
  /** The size of what is drawn, in units. */
  size: number;
}
const rad = (deg: number) => (deg * Math.PI) / 180;

/** A parallel projection. The scale comes from the points only, so nothing grows or shrinks while the body turns. */
export function viewOf(cam: Cam, points: readonly V3[], radius = 158, at: P = [W / 2, H / 2]): View {
  const [a, e] = [rad(cam.az), rad(cam.el)];
  const eye: V3 = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)];
  const right: V3 = [-Math.sin(a), Math.cos(a), 0];
  const up: V3 = [-Math.sin(e) * Math.cos(a), -Math.sin(e) * Math.sin(a), Math.cos(e)];
  const ends = [0, 1, 2].map((i) => [Math.min(...points.map((p) => p[i])), Math.max(...points.map((p) => p[i]))]);
  const middle = ends.map(([lo, hi]) => (lo + hi) / 2) as unknown as V3;
  const size = Math.max(1e-6, ...points.map((p) => norm(minus(p, middle))));
  const k = radius / size;
  return { eye, right, k, middle, size, to: (p) => { const d = minus(p, middle); return [at[0] + k * dot(d, right), at[1] - k * dot(d, up)]; } };
}
/** Turns the camera with the mouse. Seen from below is fine, upside down isn't. */
export const turned = <S extends Cam>(s: S, dx: number, dy: number): S => ({ ...s, az: Math.round((((s.az - dx * 0.5) % 360) + 360) % 360 * 10) / 10, el: Math.round(Math.max(-88, Math.min(88, s.el + dy * 0.5)) * 10) / 10 });
export const LOOKS = [["front", "רגיל"], ["top", "מלמעלה"], ["side", "מהצד"], ["below", "מלמטה"]] as const;
const LOOK: Record<string, Cam> = { top: { az: -90, el: 88 }, side: { az: -90, el: 0 }, below: { az: -62, el: -30 } };
/** The buttons that turn the body without a mouse. `front` is the usual look. */
export const looks = <S extends Cam>(s: S, front: Cam = FRONT) => ({
  kind: "tools" as const, label: "מבט",
  value: LOOKS.find(([id]) => { const to = id === "front" ? front : LOOK[id]; return Math.abs(((to.az - s.az) % 360 + 540) % 360 - 180) < 0.5 && Math.abs(to.el - s.el) < 0.5; })?.[0] ?? "",
  options: LOOKS,
  set: (id: string): S => ({ ...s, ...(id === "front" ? front : LOOK[id] ?? front) }),
});

/** The axes, up to these points. `both`: to the other side too. */
export const axes = (v: View, ends: readonly V3[], { width = 1.5, gap = 12, both = false } = {}) =>
  ends.map((p, i) => line(v.to(both ? times(-1, p) : [0, 0, 0]), v.to(p), { color: "#ced4da", width }) + nameAt(v, p, "xyz"[i], [0, 0, 0], INK.soft, gap)).join("");

// ---------- what hides what ----------

export interface Wall { n: V3; d: number; ps: P[] }
export const wallOf = (v: View, ps: readonly V3[]): Wall => {
  let n: V3 = [0, 0, 0];
  ps.forEach((p, i) => { n = plus(n, cross(minus(p, ps[0]), minus(ps[(i + 1) % ps.length], ps[0]))); });
  const size = norm(n) || 1;
  n = times(1 / size, n);
  return { n, d: -dot(n, ps[0]), ps: ps.map(v.to) };
};
const inside = ([x, y]: P, ps: readonly P[]) => {
  let [pos, neg] = [false, false];
  ps.forEach((p, i) => { const q = ps[(i + 1) % ps.length]; const c = (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); if (c > 1e-6) pos = true; if (c < -1e-6) neg = true; });
  return !(pos && neg);
};
/** Whether one of the convex walls stands between the point and the viewer. */
export function hidden(v: View, p: V3, walls: readonly Wall[]): boolean {
  return walls.some((w) => {
    const toward = dot(w.n, v.eye);
    if (Math.abs(toward) < 1e-6) return false;
    return -(dot(w.n, p) + w.d) / toward > 1e-3 * v.size && inside(v.to(p), w.ps);
  });
}
export interface Ink { color?: string; width?: number; opacity?: number }
/** A segment in space. The parts of it that are behind a wall are dashed. */
export function stroke(v: View, a: V3, b: V3, walls: readonly Wall[], { color = INK.line, width = 2 }: Ink = {}): string {
  const N = 48;
  const at = (i: number) => plus(a, minus(b, a), i / N);
  const out: string[] = [];
  let from = 0;
  let now = hidden(v, at(0.5), walls);
  for (let i = 1; i <= N; i++) {
    const next = i < N ? hidden(v, at(i + 0.5), walls) : !now;
    if (next === now) continue;
    out.push(line(v.to(at(from)), v.to(at(i)), { color, width: now ? Math.min(width, 2) : width, dashed: now }));
    [from, now] = [i, next];
  }
  return out.join("");
}
export const fill = (v: View, ps: readonly V3[], color: string, opacity: number) => poly(ps.map(v.to), { color: "none", width: 0, fill: color, opacity }, true);

/** An arrow head at the end of a segment. */
export function head(v: View, a: V3, b: V3, color: string, size = 11): string {
  const [p, q] = [v.to(a), v.to(b)];
  const n = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (n < 6) return "";
  const [x, y] = [(q[0] - p[0]) / n, (q[1] - p[1]) / n];
  return poly([[q[0] - size * x - 0.45 * size * y, q[1] - size * y + 0.45 * size * x], q, [q[0] - size * x + 0.45 * size * y, q[1] - size * y - 0.45 * size * x]], { color, fill: color, width: 1 }, true);
}
/** A vector with its head, or nothing when it is zero. */
export const arrow = (v: View, to: V3, color: string, width = 4, dashed = false, from: V3 = [0, 0, 0]) => (norm(minus(to, from)) < 1e-9 ? "" : line(v.to(from), v.to(to), { color, width, dashed }) + head(v, from, to, color, width > 3 ? 13 : 10));
export const unit = (a: V3) => times(1 / (norm(a) || 1), a);
/** The mark of a right angle at v, lying in its own plane, so it turns with the body. */
export function rightMark(v: View, at: V3, a: V3, b: V3, color: string = INK.line): string {
  const s = Math.min(12 / v.k, norm(minus(a, at)) / 2, norm(minus(b, at)) / 2);
  const [p, q] = [times(s, unit(minus(a, at))), times(s, unit(minus(b, at)))];
  return poly([plus(at, p), plus(plus(at, p), q), plus(at, q)].map(v.to), { color, width: 1.6 });
}
/** The arc of an angle, in its own plane, and its label. */
export function angleArc(v: View, at: V3, a: V3, b: V3, label: string, color: string = INK.red): string {
  const [p, q] = [unit(minus(a, at)), unit(minus(b, at))];
  const r = Math.min(34 / v.k, norm(minus(a, at)) * 0.6, norm(minus(b, at)) * 0.6);
  const w = Math.acos(Math.max(-1, Math.min(1, dot(p, q))));
  if (w < 1e-6) return "";
  const dir = (t: number) => plus(times(Math.sin((1 - t) * w) / Math.sin(w), p), q, Math.sin(t * w) / Math.sin(w));
  const mid = v.to(plus(at, dir(0.5), r + 15 / v.k));
  return poly(Array.from({ length: 15 }, (_, i) => v.to(plus(at, dir(i / 14), r))), { color, width: 2.5 }) + (label ? text(mid[0], mid[1], label, { color, size: 18, bold: true }) : "");
}
/** A name near a point, on the side that looks away from `from`. */
export function nameAt(v: View, p: V3, name: string, from: V3 = v.middle, color: string = INK.line, gap = 16): string {
  const [q, c] = [v.to(p), v.to(from)];
  const n = Math.hypot(q[0] - c[0], q[1] - c[1]);
  const [x, y] = n < 8 ? [0.7, -0.7] : [(q[0] - c[0]) / n, (q[1] - c[1]) / n];
  return text(q[0] + gap * x, q[1] + gap * y, name, { size: 18, color });
}
/** The label of a segment, beside its middle. */
export function sideName(v: View, a: V3, b: V3, label: string, color: string, from: V3 = v.middle): string {
  const [p, q, c] = [v.to(a), v.to(b), v.to(from)];
  const n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  const m: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let [x, y] = [-(q[1] - p[1]) / n, (q[0] - p[0]) / n];
  if ((m[0] - c[0]) * x + (m[1] - c[1]) * y < 0) [x, y] = [-x, -y];
  return text(m[0] + 15 * x, m[1] + 15 * y, label, { size: 17, color, bold: true });
}

// ---------- a convex body ----------

export interface Mesh {
  v: Record<string, V3>;
  faces: string[][];
  /** Circles and side lines of a round body: `rings` are drawn as curves, and a side line only on the outline. */
  rings?: string[][];
}
const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const edgesOf = (m: Mesh): [string, string][] => [...new Set(m.faces.flatMap((f) => f.map((x, i) => key(x, f[(i + 1) % f.length]))))].map((e) => e.split("|") as [string, string]);

/** Which faces look at the viewer. */
export function facing(v: View, m: Mesh): boolean[] {
  const all = Object.values(m.v);
  const c = times(1 / all.length, all.reduce((a, b) => plus(a, b)));
  return m.faces.map((f) => {
    const { n, d } = wallOf(v, f.map((x) => m.v[x]));
    return (dot(n, c) + d > 0 ? -1 : 1) * dot(n, v.eye) > 1e-6;
  });
}
/** The body itself, and the walls that hide what is inside it. */
export function drawMesh(v: View, m: Mesh, ink: Ink = {}, paint = INK.blue): { svg: string; walls: Wall[] } {
  const shows = facing(v, m);
  const sides = new Map<string, boolean[]>();
  m.faces.forEach((f, i) => f.forEach((x, j) => { const e = key(x, f[(j + 1) % f.length]); sides.set(e, [...(sides.get(e) ?? []), shows[i]]); }));
  const { color = INK.line, width = 2.2 } = ink;
  const style = (seen: boolean) => ({ color: seen ? color : INK.soft, width: seen ? width : 1.6, dashed: !seen });
  const back: string[] = [];
  const front: string[] = [];
  const round = new Set((m.rings ?? []).flatMap((r) => r.map((x, i) => key(x, r[(i + 1) % r.length]))));
  for (const r of m.rings ?? []) {
    const seen = r.map((x, i) => sides.get(key(x, r[(i + 1) % r.length]))!.some(Boolean));
    // each run of sides that look the same is one curve, so that the dashes are even
    const start = Math.max(0, seen.findIndex((s, i) => s !== seen[(i + r.length - 1) % r.length]));
    let run: string[] = [r[start]];
    for (let i = 0; i < r.length; i++) {
      const j = (start + i) % r.length;
      run.push(r[(j + 1) % r.length]);
      if (i === r.length - 1 || seen[(j + 1) % r.length] !== seen[j]) { (seen[j] ? front : back).push(poly(run.map((x) => v.to(m.v[x])), style(seen[j]))); run = [r[(j + 1) % r.length]]; }
    }
  }
  for (const [e, s] of sides) {
    if (round.has(e) || (m.rings && s[0] === s[1])) continue;
    const [a, b] = e.split("|");
    const seen = s.some(Boolean);
    (seen ? front : back).push(line(v.to(m.v[a]), v.to(m.v[b]), style(seen)));
  }
  const tint = m.faces.filter((_, i) => shows[i]).map((f) => fill(v, f.map((x) => m.v[x]), paint, m.rings ? 0.05 : 0.07)).join("");
  return { svg: tint + back.join("") + front.join(""), walls: m.faces.filter((_, i) => shows[i]).map((f) => wallOf(v, f.map((x) => m.v[x]))) };
}

// ---------- vectors that are dragged ----------

const LIFT = 27;
const EDGE = 12;
/** The two points that move the end of a vector: one along the floor, and an empty one above it that changes only the height. */
export const tipHandles = (v: View, id: string, name: string, tip: V3, color: string): Handle[] => {
  const [x, y] = v.to(tip);
  return [
    { id, label: `קצה הווקטור ${name}, במקביל לרצפה`, x, y, color },
    // from above the height can't be seen
    ...(Math.sqrt(1 - v.eye[2] ** 2) > 0.25 ? [{ id: `${id}-up`, label: `הגובה של ${name}`, x, y: y - LIFT, color, hollow: true }] : []),
  ];
};
/** How far the axes go: the first of these that has room for the vectors. */
export const roomFor = (values: readonly number[]) => { const most = Math.max(...values.map(Math.abs)); return [3, 5, 8, 12, 20, 30, 50, 80].find((s) => s >= most) ?? Math.ceil(most); };
/** Where the end of the vector goes when its point is dragged to (x, y): half units, not further than `most` and not out of the picture. What the point doesn't move stays as it was typed. */
export function moveTip(v: View, tip: V3, up: boolean, x: number, y: number, most: number): V3 {
  const [cosA, sinA, cosE, sinE] = [v.right[1], -v.right[0], Math.hypot(v.eye[0], v.eye[1]), v.eye[2]];
  const step = most > 6 ? 1 : 0.5;
  const round = (c: number) => Math.max(-most, Math.min(most, Math.round(c / step) * step)) + 0;
  [x, y] = [Math.max(EDGE, Math.min(W - EDGE, x)), Math.max(EDGE, Math.min(H - EDGE, y))];
  if (up) return [tip[0], tip[1], round(tip[2] + (v.to(tip)[1] - LIFT - y) / (v.k * cosE))];
  const [ox, oy] = v.to([0, 0, 0]);
  const side = (x - ox) / v.k;
  // from the side the floor is a line, so only the part along it can be dragged
  const near = Math.abs(sinE) < 0.12 ? tip[0] * cosA + tip[1] * sinA : (tip[2] * cosE + (y - oy) / v.k) / sinE;
  return [round(near * cosA - side * sinA), round(near * sinA + side * cosA), tip[2]];
}
/** A look at which no plane is seen from its side and no line from its end. `flats`: the normals of the planes. */
export function bestLook(flats: readonly V3[], ways: readonly V3[]): Cam {
  let best = { cam: { az: 28, el: 20 }, score: -1 };
  for (const el of [20, 32, 10]) for (const az of [28, 45, 12, 65, -20, -45, 95, 130]) {
    const { eye } = viewOf({ az, el }, [[0, 0, 0], [1, 1, 1]]);
    const score = Math.min(0.42, ...flats.map((n) => Math.abs(dot(unit(n), eye))), ...ways.map((u) => norm(cross(unit(u), eye)) * 0.6));
    if (score > best.score + 1e-6) best = { cam: { az, el }, score };
  }
  return best.cam;
}
