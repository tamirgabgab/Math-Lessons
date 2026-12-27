import { along, angleMark, arc, arrow, centroid, polygon, rightAngle, seg, sideLabel, type P } from "../draw/figures";
import { cross, dot, minus, norm, type Plane, type V3 } from "./common";
import { COLORS, dot as spot, text, type Skeleton } from "../probability/shapes";

const [BLUE, RED, GREEN] = COLORS.sets;
export const PENS = { first: BLUE, second: RED, third: GREEN };

/** Points, lines and planes with coordinates. */
export interface Scene {
  points: { p: V3; name: string; color?: string }[];
  segments?: { a: V3; b: V3; color?: string; dashed?: boolean; arrow?: boolean; label?: string }[];
  /** A line is drawn a little past its marks. */
  lines?: { p: V3; u: V3; name: string; marks: V3[]; color?: string }[];
  planes?: { plane: Plane; name: string; marks: V3[]; color?: string }[];
  /** The right angle at the first point. */
  right?: (readonly [V3, V3, V3])[];
}
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
/** How the depth is drawn: so much to the side, and so much up. */
type Depth = readonly [number, number];
/** The angle between two directions of the picture, up to 90°. A direction that turns into a point counts as 0. */
const turn = (a: P, b: P) => { const n = Math.hypot(...a) * Math.hypot(...b); return n < 1e-9 ? 0 : Math.asin(Math.min(1, Math.abs(a[0] * b[1] - a[1] * b[0]) / n)); };
/** The first of the views in which no two of the directions almost cover each other, or the best one. */
function clearest(views: readonly Depth[], pairs: readonly (readonly [V3, V3])[], flat: (p: V3, d: Depth) => P): Depth {
  const real = pairs.filter(([a, b]) => norm(cross(a, b)) > 1e-6 * norm(a) * norm(b));
  const score = (d: Depth) => Math.min(0.2, ...real.map(([a, b]) => turn(flat(a, d), flat(b, d))));
  return views.reduce((best, d) => (score(d) > score(best) + 1e-6 ? d : best));
}
/** Where a letter near a point has the most room, away from the lines of the picture. */
export function freeLabel(p: P, name: string, middle: P, lines: readonly (readonly [P, P])[], size = 20): Skeleton {
  const away = Math.atan2(p[1] - middle[1], p[0] - middle[0]);
  const gap = (q: P) => Math.min(20, ...lines.map(([a, b]) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
  }));
  let best = { q: p, score: -Infinity };
  for (let k = 0; k < 16; k++) {
    const t = away + (k * Math.PI) / 8;
    const q: P = [p[0] + 19 * Math.cos(t), p[1] + 19 * Math.sin(t)];
    const score = gap(q) + 2.5 * Math.cos(t - away);
    if (score > best.score + 1e-6) best = { q, score };
  }
  return text(best.q[0], best.q[1], name, { size });
}

/** x comes towards the viewer, y to the right, z up. */
const flatten = ([x, y, z]: V3, [side, up]: Depth): P => [y - side * x, -z + up * x];

export function drawScene(s: Scene): Skeleton[] {
  const marks = [...s.points.map((x) => x.p), ...(s.segments ?? []).flatMap((x) => [x.a, x.b])];
  const size = Math.max(1, ...marks.map((m) => norm(minus(m, marks[0]))));
  const lines = (s.lines ?? []).map((l) => {
    const ts = l.marks.map((m) => dot(minus(m, l.p), l.u) / dot(l.u, l.u));
    const more = Math.max(0.3 * (Math.max(...ts) - Math.min(...ts)), (0.35 * size) / norm(l.u));
    return { ...l, a: add(l.p, l.u, Math.min(...ts) - more), b: add(l.p, l.u, Math.max(...ts) + more) };
  });
  const planes = (s.planes ?? []).map((x) => {
    const n = x.plane.n;
    const foot = (m: V3) => add(m, n, -(dot(n, m) + x.plane.d) / dot(n, n));
    const own = x.marks.map(foot);
    const c = own.reduce((a, b) => add(a, b), [0, 0, 0] as V3).map((v) => v / own.length) as unknown as V3;
    const across: V3 = Math.hypot(n[0], n[1]) < 1e-9 ? [0, 1, 0] : [n[1], -n[0], 0];
    const e1 = across.map((v) => v / norm(across)) as unknown as V3;
    const up = cross(n, e1);
    const e2 = up.map((v) => v / norm(up)) as unknown as V3;
    const reach = (e: V3) => Math.max(...own.map((m) => Math.abs(dot(minus(m, c), e))), 0.4 * size) * 1.35;
    const [r1, r2] = [reach(e1), reach(e2)];
    return { ...x, corners: ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => add(add(c, e1, i * r1), e2, j * r2)) };
  });
  const all = [...marks, ...lines.flatMap((l) => [l.a, l.b]), ...planes.flatMap((x) => x.corners)];
  const ends = [0, 1, 2].map((i) => Math.max(1, ...all.map((p) => p[i])) * 1.08);
  const axes = ends.map((v, i) => [0, 1, 2].map((j) => (i === j ? v : 0)) as unknown as V3);
  const ways: V3[] = [...lines.map((l) => l.u), ...(s.segments ?? []).map((x) => minus(x.b, x.a)), [1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const view = clearest([[0.5, 0.36], [0.7, 0.4], [0.35, 0.3], [0.6, 0.25]], ways.flatMap((a, i) => ways.slice(i + 1).map((b) => [a, b] as const)), flatten);
  const flat = (p: V3) => flatten(p, view);
  const spread = [...all, ...axes, [0, 0, 0] as V3].map(flat);
  const width = Math.max(...spread.map((p) => p[0])) - Math.min(...spread.map((p) => p[0]));
  const height = Math.max(...spread.map((p) => p[1])) - Math.min(...spread.map((p) => p[1]));
  const k = 380 / Math.max(width, height);
  const to = (a: V3): P => { const [x, y] = flat(a); return [x * k, y * k]; };

  const out: Skeleton[] = [];
  const o = to([0, 0, 0]);
  axes.forEach((a, i) => {
    out.push(arrow(o, to(a), { color: COLORS.muted, width: 1 }));
    const e = to(a);
    out.push(text(e[0] + [-12, 14, 0][i], e[1] + [10, 0, -14][i], "xyz"[i], { size: 18, color: COLORS.muted }));
  });
  planes.forEach((x, i) => {
    const ps = x.corners.map(to);
    const color = x.color ?? GREEN;
    out.push(polygon(ps, { color, width: 1 }));
    // the name of the first plane is at its top, and of the second at its bottom: two that cross share the middle
    const corner = ps.reduce((a, b) => ((i ? b[1] > a[1] : b[1] < a[1]) ? b : a));
    const inside = along(corner, centroid(ps), 0.16);
    out.push(text(inside[0], inside[1], x.name, { size: 20, color }));
  });
  for (const l of lines) {
    const [a, b] = [to(l.a), to(l.b)];
    out.push(seg(a, b, { color: l.color ?? BLUE }));
    out.push(text(b[0] + 12, b[1] - 10, l.name, { size: 20, color: l.color ?? BLUE }));
  }
  const middle = centroid(s.points.map((x) => to(x.p)));
  const drawn = [...axes.map((a) => [o, to(a)] as const), ...lines.map((l) => [to(l.a), to(l.b)] as const), ...(s.segments ?? []).map((x) => [to(x.a), to(x.b)] as const)];
  for (const x of s.segments ?? []) {
    const [a, b] = [to(x.a), to(x.b)];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1) continue;
    out.push(x.arrow ? arrow(a, b, { color: x.color ?? RED }) : seg(a, b, { color: x.color ?? COLORS.ink, dashed: x.dashed, width: x.dashed ? 1 : 2 }));
    if (x.label) out.push(sideLabel(a, b, x.label, middle, x.color ?? RED));
  }
  for (const [v, a, b] of s.right ?? []) if (norm(minus(v, a)) > 1e-9 && norm(minus(v, b)) > 1e-9) out.push(rightAngle(to(v), to(a), to(b), 11));
  for (const x of s.points) {
    const p = to(x.p);
    out.push(spot(p[0], p[1], 4, x.color ?? COLORS.ink), freeLabel(p, x.name, s.points.length > 1 ? middle : [p[0] - 10, p[1] + 10], drawn));
  }
  return out;
}

// ---------- a solid ----------

/** A convex solid: its vertices by name and its faces, seen from the front and a little from the right and from above. */
export interface Solid {
  vertices: Record<string, V3>;
  faces: string[][];
  /** Points that aren't vertices. */
  points?: Record<string, V3>;
  segments?: { from: string; to: string; color?: string; label?: string; arrow?: boolean; dashed?: boolean }[];
  right?: (readonly [string, string, string])[];
  angles?: { at: string; from: string; to: string; label: string; color?: string }[];
  labels?: { from: string; to: string; label: string; color?: string }[];
}
const oblique = ([x, y, z]: V3, [side, up]: Depth): P => [x + side * y, -z - up * y];

export function drawSolid(s: Solid, size = 300): Skeleton[] {
  const names = Object.keys(s.vertices);
  const every = { ...s.vertices, ...s.points };
  const sides = [...new Set(s.faces.flatMap((f) => f.map((x, i) => [x, f[(i + 1) % f.length]].sort().join("|"))))].map((x) => x.split("|"));
  const from = (n: string) => sides.filter((x) => x.includes(n)).map((x) => minus(s.vertices[x[0] === n ? x[1] : x[0]], s.vertices[n]));
  const view = clearest([[0.5, 0.38], [0.62, 0.3], [0.35, 0.42], [0.3, 0.25]], names.flatMap((n) => from(n).flatMap((a, i, all) => all.slice(i + 1).map((b) => [a, b] as const))), oblique);
  const eye: V3 = [view[0], -1, view[1]];
  const raw = Object.values(every).map((p) => oblique(p, view));
  const spread = (i: 0 | 1) => Math.max(...raw.map((p) => p[i])) - Math.min(...raw.map((p) => p[i]));
  const k = size / Math.max(spread(0), spread(1));
  const at = (name: string): P => { const [x, y] = oblique(every[name], view); return [x * k, y * k]; };
  const middle3 = names.map((n) => s.vertices[n]).reduce((a, b) => add(a, b)).map((v) => v / names.length) as unknown as V3;
  // an edge is hidden when both of its faces look away
  const seen = new Map<string, boolean>();
  for (const f of s.faces) {
    const [a, b, c] = f.map((n) => s.vertices[n]);
    const n = cross(minus(b, a), minus(c, a));
    const outward = dot(n, minus(a, middle3)) > 0 ? 1 : -1;
    const shows = outward * dot(n, eye) > 1e-9;
    f.forEach((x, i) => { const key = [x, f[(i + 1) % f.length]].sort().join("|"); seen.set(key, seen.get(key) || shows); });
  }
  const out: Skeleton[] = [];
  const edges = [...seen];
  for (const [key, shows] of [...edges.filter((e) => !e[1]), ...edges.filter((e) => e[1])]) {
    const [a, b] = key.split("|");
    if (!(s.segments ?? []).some((x) => x.arrow && [x.from, x.to].sort().join("|") === key)) out.push(seg(at(a), at(b), { dashed: !shows, width: shows ? 2 : 1 }));
  }
  const c = centroid(names.map(at));
  const drawn: (readonly [P, P])[] = [...sides.map(([a, b]) => [at(a), at(b)] as const), ...(s.segments ?? []).map((x) => [at(x.from), at(x.to)] as const)];
  for (const x of s.segments ?? []) {
    out.push(x.arrow ? arrow(at(x.from), at(x.to), { color: x.color ?? BLUE }) : seg(at(x.from), at(x.to), { color: x.color ?? COLORS.ink, dashed: x.dashed, width: x.color ? 2 : 1 }));
    if (x.label) out.push(sideLabel(at(x.from), at(x.to), x.label, c, x.color ?? BLUE));
  }
  for (const [v, a, b] of s.right ?? []) out.push(rightAngle(at(v), at(a), at(b), 11));
  for (const x of s.angles ?? []) {
    const mark = angleMark(at(x.at), at(x.from), at(x.to), { label: x.label, color: x.color ?? RED, r: 24 });
    out.push(...mark);
    const letter = mark[mark.length - 1];
    const spotAt: P = [letter.x ?? 0, letter.y ?? 0];
    drawn.push([spotAt, spotAt]);
  }
  for (const x of s.labels ?? []) out.push(sideLabel(at(x.from), at(x.to), x.label, c, x.color ?? COLORS.prob));
  for (const n of names) out.push(freeLabel(at(n), n, c, drawn));
  for (const n of Object.keys(s.points ?? {})) { const p = at(n); out.push(spot(p[0], p[1], 4, COLORS.ink), freeLabel(p, n, n === "O" ? [p[0] + 10, p[1] - 14] : c, drawn)); }
  return out;
}

/** A cone with its height, radius and slant edge. */
export function drawCone(r: number, h: number, labels: { r: string; h: string; l: string; angle: string }): Skeleton[] {
  const k = 260 / Math.max(2 * r, h);
  const [R, H] = [r * k, h * k];
  const ry = R * 0.28;
  const [o, s, a]: P[] = [[0, 0], [0, -H], [R, 0]];
  return [
    arc(o, R, ry, 180, 360), arc(o, R, ry, 0, 180, { dashed: true, width: 1 }),
    seg([-R, 0], s), seg(a, s, { color: GREEN }),
    seg(o, s, { dashed: true, color: RED }), seg(o, a, { dashed: true, color: BLUE }),
    rightAngle(o, s, a, 11), ...angleMark(a, o, s, { label: labels.angle, color: RED, r: 30 }),
    spot(0, 0, 4, COLORS.ink),
    text(-14, 14, "O", { size: 20 }), text(0, -H - 16, "S", { size: 20 }), text(R + 14, 8, "A", { size: 20 }),
    text(-16, -H / 2, labels.h, { size: 18, color: RED, anchor: "right" }), text(R / 2, 16, labels.r, { size: 18, color: BLUE }), text(R / 2 + 18, -H / 2 - 8, labels.l, { size: 18, color: GREEN, anchor: "left" }),
  ];
}
