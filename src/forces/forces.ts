import { inside, middle, around } from "../board/ink";
import type { Point } from "../board/placement";
import { latexName, plainName } from "../math/names";

/**
 * Forces on a drawing: where a force points to, what its components are and the equations of a body.
 * Pure. Points are on the board, where y goes down. Angles are in degrees above the horizontal, as they are said in class.
 */

export type ForceKind = "mg" | "N" | "f" | "T" | "F";
/** An arrow of a force, or something that is drawn with it. */
export const isForce = (el: { customData?: Record<string, unknown> }) => Boolean(el.customData?.force || el.customData?.forcePart);

export const KINDS: readonly (readonly [ForceKind, string])[] = [["mg", "כובד"], ["N", "נורמל"], ["f", "חיכוך"], ["T", "מתיחות"], ["F", "כוח אחר"]];
/** The axes that a force is divided along. */
export type Axes = "surface" | "level";
export interface Force {
  kind: ForceKind;
  name: string;
  /** The angle of the surface under the body, from −90 to 90. null when there was none. */
  surface: number | null;
  /** The axes of the components, when they are drawn. */
  split: Axes | null;
  /** The name of the angle. "" when it's chosen by what the angle is. */
  angle: string;
}

export const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const plus = (a: Point, b: Point, k = 1): Point => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const long = (a: Point) => Math.hypot(a.x, a.y);
const unit = (a: Point): Point => plus({ x: 0, y: 0 }, a, 1 / (long(a) || 1));
/** The direction of an angle on the board. */
export const way = (degrees: number): Point => ({ x: Math.cos((degrees * Math.PI) / 180), y: -Math.sin((degrees * Math.PI) / 180) });
export const angleOf = (v: Point) => (Math.atan2(-v.y || 0, v.x) * 180) / Math.PI;
/** The same line, with an angle from −90 (not included) to 90. */
const asSurface = (degrees: number) => { const a = ((degrees % 180) + 180) % 180; return a > 90 + 1e-9 ? a - 180 : a; };
/** A surface that isn't level and isn't a wall. */
export const isSlope = (surface: number | null): surface is number => surface !== null && Math.abs(surface) > 1.5 && Math.abs(surface) < 88.5;

// ---------- the surface ----------

/** Something that was drawn, as a line. */
export interface Stroke { id: string; points: readonly Point[]; closed: boolean }
export interface Surface { angle: number; /** Out of the surface, to the side of the body. */ out: Point }

/** A line with few points, no further than `by` from the drawn one. */
export function simplified(points: readonly Point[], by: number): Point[] {
  if (points.length < 3) return [...points];
  const [a, b] = [points[0], points[points.length - 1]];
  const d = minus(b, a);
  const off = (p: Point) => (long(d) < 1e-6 ? long(minus(p, a)) : Math.abs(d.x * (p.y - a.y) - d.y * (p.x - a.x)) / long(d));
  let far = 0;
  for (let i = 1; i < points.length - 1; i++) if (off(points[i]) > off(points[far])) far = i;
  if (off(points[far]) <= by) return [a, b];
  return [...simplified(points.slice(0, far + 1), by).slice(0, -1), ...simplified(points.slice(far), by)];
}
const known = new WeakMap<Stroke, Point[]>();
function corners(s: Stroke): Point[] {
  const { width, height } = around(s.points);
  const line = known.get(s) ?? simplified(s.points, Math.max(4, Math.min(12, 0.04 * Math.max(width, height))));
  known.set(s, line);
  return line;
}

/** Is the point inside the closed line? */
export const contains = (ring: readonly Point[], p: Point) =>
  ring.reduce((odd, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y) ? !odd : odd;
  }, false);
const nearest = (p: Point, a: Point, b: Point): Point => {
  const d = minus(b, a);
  return plus(a, d, Math.max(0, Math.min(1, dot(minus(p, a), d) / (dot(d, d) || 1))));
};
/** How far a click may be from a line and still mean the line. */
const TOUCH = 10;
const area = (s: Stroke) => { const b = around(s.points); return b.width * b.height; };
/** The body that was clicked: the smallest closed shape around the point, or just above it, where it touches the surface. */
export const bodyAt = (p: Point, strokes: readonly Stroke[]): Stroke | null =>
  strokes.filter((s) => s.closed && (contains(s.points, p) || contains(s.points, { x: p.x, y: p.y - TOUCH }))).sort((a, b) => area(a) - area(b))[0] ?? null;

/** From the line a–b to the side of p. A point on the line itself is above it, and a click isn't exact. */
function outOf(a: Point, b: Point, p: Point): Point {
  const d = unit(minus(b, a));
  const up = d.x > 0 || (d.x === 0 && d.y > 0) ? { x: d.y, y: -d.x } : { x: -d.y, y: d.x };
  return dot(minus(p, a), up) < -TOUCH ? { x: -up.x, y: -up.y } : up;
}

/** The nearest straight line that the body is on, or that is beside the point when there's no body. */
export function surfaceAt(p: Point, body: Stroke | null, strokes: readonly Stroke[]): Surface | null {
  const ring = body ? corners(body) : [p];
  const box = around(body?.points ?? [p]);
  const size = Math.max(box.width, box.height);
  const center = body ? middle(box) : p;
  let best: { score: number; surface: Surface } | null = null;
  for (const s of strokes) {
    if (s === body) continue;
    const line = corners(s);
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      if (long(minus(b, a)) < Math.max(40, size * 0.5)) continue;
      if (body && inside(plus(a, minus(b, a), 0.5), box) && contains(body.points, plus(a, minus(b, a), 0.5))) continue;
      const [first, second = first] = ring.slice(0, body ? -1 : undefined).map((q) => long(minus(q, nearest(q, a, b)))).sort((x, y) => x - y);
      if (first > (body ? 12 + size * 0.35 : 160)) continue;
      const out = outOf(a, b, center);
      // of a floor and a wall that are both touched, the floor
      const score = (first + second) / 2 + (1 + out.y) * 0.15 * (size || 40);
      if (!best || score < best.score) best = { score, surface: { angle: asSurface(angleOf(minus(b, a))), out } };
    }
  }
  if (best || !body || ring.length > 7) return best?.surface ?? null;
  // a body that was drawn at an angle, without what it lies on: its lowest side
  const low = ring.slice(1).map((b, i) => ({ a: ring[i], b })).filter(({ a, b }) => long(minus(b, a)) > size * 0.25).sort((s, t) => outOf(s.a, s.b, center).y - outOf(t.a, t.b, center).y)[0];
  return low ? { angle: asSurface(angleOf(minus(low.b, low.a))), out: outOf(low.a, low.b, center) } : null;
}

/** A surface that was marked by hand, with the body above it. */
export const markedSurface = (a: Point, b: Point): Surface => ({ angle: asSurface(angleOf(minus(b, a))), out: outOf(a, b, a) });

/** A rope: a straight line that ends at the body, and the way it pulls. */
export function ropeAt(p: Point, body: Stroke | null, strokes: readonly Stroke[]): Point | null {
  const ring = body ? [...corners(body)] : [p];
  const off = (q: Point) => (ring.length < 2 ? long(minus(q, p)) : Math.min(...ring.slice(1).map((b, i) => long(minus(q, nearest(q, ring[i], b))))));
  for (const s of strokes) {
    if (s === body || s.closed) continue;
    const line = corners(s);
    if (line.length !== 2) continue;
    for (const [a, b] of [line, [line[1], line[0]]]) if (off(a) < 14 && off(b) > 40 && !(body && contains(body.points, b))) {
      const d = unit(minus(b, a));
      // what the body lies on touches it at two corners
      if (ring.slice(1).filter((q) => long(minus(q, nearest(q, a, b))) < 14).length < 2) return d;
    }
  }
  return null;
}

// ---------- a new force ----------

/** `body` is the shape that the force is on. */
export interface Plan { from: Point; to: Point; force: Force; body: string | null }
/** The force that a click adds: weight is down, a normal force is out of the surface and friction is along it. */
export function plan(kind: ForceKind, at: Point, strokes: readonly Stroke[], marked: Surface | null = null): Plan {
  const body = bodyAt(at, strokes);
  const box = body && around(body.points);
  // the middle of a body is where its weight is
  const from = box && long(minus(at, middle(box))) < 14 ? middle(box) : at;
  const surface = marked ?? surfaceAt(at, body, strokes);
  const along = way(surface?.angle ?? 0);
  const uphill = along.y > 1e-6 ? { x: -along.x, y: -along.y } : along;
  const level = !surface || Math.abs(along.y) < 0.03;
  const size = Math.min(260, Math.max(90, box ? 60 + 0.5 * Math.max(box.width, box.height) : 0));
  const ways: Record<ForceKind, [Point, number]> = {
    mg: [{ x: 0, y: 1 }, 1],
    N: [surface?.out ?? { x: 0, y: -1 }, Math.max(0.45, surface ? -surface.out.y : 1)],
    f: [level ? { x: -1, y: 0 } : uphill, 0.8],
    T: [ropeAt(at, body, strokes) ?? (surface ? uphill : { x: 0, y: -1 }), 0.8],
    F: [along, 0.8],
  };
  const [d, k] = ways[kind];
  return { from, to: plus(from, d, size * k), force: { kind, name: kind, surface: surface?.angle ?? null, split: null, angle: "" }, body: body?.id ?? null };
}

/** Where the head of a force is put: along the surface or out of it, at every 15 degrees, or at a whole degree. */
export function snapped(from: Point, to: Point, surface: number | null): Point {
  const [v, length] = [minus(to, from), Math.max(24, long(minus(to, from)))];
  const a = angleOf(v);
  const turn = (x: number) => Math.abs(((((x - a) % 360) + 540) % 360) - 180);
  const near = (list: number[], reach: number) => list.filter((x) => turn(x) <= reach).sort((x, y) => turn(x) - turn(y))[0];
  const special = surface === null ? undefined : near([0, 90, 180, 270].map((x) => surface + x), 6);
  return plus(from, way(special ?? near(Array.from({ length: 24 }, (_, i) => i * 15), 4) ?? Math.round(a)), length);
}

// ---------- components ----------

export interface Part { /** The vector on the board. */ v: Point; fn: "sin" | "cos"; axis: "x" | "y"; sign: 1 | -1 }
export interface Split { parts: [Part, Part]; angle: string; /** In degrees. */ size: number; /** The part that the angle is measured from. */ from: Part }
/** The first axis goes to the right, or along the surface, and the second one up or out of it. */
export const axesOf = (axes: Axes, surface: number | null): [Point, Point] => { const a = axes === "surface" ? (surface ?? 0) : 0; return [way(a), way(a + 90)]; };
export const defaultAxes = (surface: number | null): Axes => (isSlope(surface) ? "surface" : "level");

/** The components of a force, or null for a force that is on one of the axes. */
export function split(force: Pick<Force, "surface" | "angle">, v: Point, axes: Axes): Split | null {
  const [u, n] = axesOf(axes, force.surface);
  const [a, b] = [dot(v, u), dot(v, n)];
  if (Math.min(Math.abs(a), Math.abs(b)) < 0.02 * long(v)) return null;
  const slope = isSlope(force.surface) ? Math.abs(force.surface) : null;
  const fromX = (Math.atan2(Math.abs(b), Math.abs(a)) * 180) / Math.PI;
  const is = (x: number) => slope !== null && Math.abs(x - slope) < 1.5;
  // with a slope of 45 degrees both are right, and a force along the slope makes its angle with the horizontal
  const lies = force.surface !== null && Math.abs(dot(unit(v), way(force.surface))) > 0.999;
  const from = is(fromX) && (lies || !is(90 - fromX)) ? "x" : is(90 - fromX) ? "y" : "x";
  const part = (axis: "x" | "y", d: Point, k: number): Part => ({ v: plus({ x: 0, y: 0 }, d, k), axis, fn: axis === from ? "cos" : "sin", sign: k > 0 ? 1 : -1 });
  const parts: Split["parts"] = [part("x", u, a), part("y", n, b)];
  return { parts, angle: written(force.angle.trim()) || (is(fromX) || is(90 - fromX) ? "α" : "θ"), size: from === "x" ? fromX : 90 - fromX, from: parts[from === "x" ? 0 : 1] };
}
/** The names of the angles of a body: another angle gets another letter. Those that are written on the drawing come first in the list. */
export function angleNames(list: readonly { id: string; parts: Split; /** The teacher chose its name. */ chosen: boolean }[]): Map<string, string> {
  const sizes = new Map<string, number>();
  return new Map(list.map(({ id, parts, chosen }) => {
    const free = (name: string) => !sizes.has(name) || Math.abs(sizes.get(name)! - parts.size) < 1.5;
    const name = (chosen ? null : [parts.angle, "β", "γ", "δ", "φ"].find(free)) ?? parts.angle;
    if (!sizes.has(name)) sizes.set(name, parts.size);
    return [id, name];
  }));
}
/** A number is in degrees, and a sum is in brackets. */
const written = (angle: string) => (/^\d+([.,]\d+)?$/.test(angle) ? `${angle}°` : /[-+−]/.test(angle) && !/^\(.*\)$/.test(angle) ? `(${angle})` : angle);
export const partName = (force: Force, { fn }: Part, angle: string) => `${plainName(force.name)}·${fn}${angle}`;

// ---------- the equations of a body ----------

export interface OnBoard extends Plan { id: string }
/** The forces that are on the same body as this one: on the same shape, or close together on a photo. */
export function sameBody(all: readonly OnBoard[], id: string): OnBoard[] {
  const out = all.filter((x) => x.id === id);
  for (const x of out) for (const y of all) if (!out.includes(y) && (x.body || y.body ? x.body === y.body : long(minus(x.from, y.from)) < 120)) out.push(y);
  return out;
}

/** Where the body accelerates to. */
export type Motion = "rest" | "+x" | "-x" | "+y" | "-y";
/** The angle of the axes for all the forces of a body: of the first slope that one of them has. */
export const slopeOf = (forces: readonly OnBoard[]) => forces.find((x) => isSlope(x.force.surface))?.force.surface ?? null;

const angleLatex = (angle: string) => (/°$/.test(angle) ? `${angle.slice(0, -1)}^{\\circ}` : latexName(angle));

/** The sum of the forces on each axis. The way of the acceleration is positive, and of a body at rest the way down the slope. Throws a message for the teacher. */
export function equations(forces: readonly OnBoard[], axes: Axes, motion: Motion): string[] {
  if (!forces.length) throw new Error("מוסיפים קודם את הכוחות שעל הגוף");
  const surface = slopeOf(forces);
  const weight = forces.find((x) => x.force.kind === "mg");
  const [u] = axesOf(axes, surface);
  const down = weight && axes === "surface" && isSlope(surface) ? Math.sign(dot(minus(weight.to, weight.from), u)) : 1;
  const positive = { x: motion === "-x" ? -1 : motion === "+x" ? 1 : down, y: motion === "-y" ? -1 : 1 };
  const sums = { x: [] as string[], y: [] as string[] };
  const put = (axis: "x" | "y", sign: number, term: string) => sums[axis].push(`${sign * positive[axis] > 0 ? "+" : "-"}${term}`);
  const divided = forces.map((x) => ({ ...x, v: minus(x.to, x.from), parts: split({ ...x.force, surface }, minus(x.to, x.from), axes) }));
  const names = angleNames(divided.flatMap(({ id, force, parts }) => (parts ? [{ id, parts, chosen: force.angle !== "" }] : [])).sort((a, b) => Number(b.chosen) - Number(a.chosen)));
  for (const { id, force, v, parts } of divided) {
    const name = latexName(force.name || force.kind);
    if (parts) for (const p of parts.parts) put(p.axis, p.sign, `${name}\\${p.fn}${angleLatex(names.get(id)!).replace(/^(?=[a-zA-Z\d])/, " ")}`);
    else {
      const [a, b] = axesOf(axes, surface).map((d) => dot(v, d));
      if (Math.abs(a) > Math.abs(b)) put("x", Math.sign(a), name);
      else put("y", Math.sign(b), name);
    }
  }
  const mass = weight && /^(.+)g$/.exec(weight.force.name.trim())?.[1];
  const right = `${latexName(mass || "m")}a`;
  const out = (["x", "y"] as const).flatMap((axis) => {
    const moves = motion.endsWith(axis);
    const terms = sums[axis].sort((a, b) => Number(b[0] === "+") - Number(a[0] === "+"));
    if (!terms.length) { if (moves) throw new Error("אין כוח בכיוון התאוצה. מוסיפים אותו, או בוחרים כיוון אחר"); return []; }
    return [`${terms.join("").replace(/^\+/, "")}=${moves ? right : "0"}`];
  });
  return out;
}
