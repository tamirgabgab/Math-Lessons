/**
 * Dynamic geometry: a construction is a list of objects, each built from the ones before it. Moving a point only
 * changes numbers in the list; everything else follows when it is evaluated again. Coordinates are those of the
 * picture (y goes down). Nothing here touches the DOM.
 */
export type Obj = { id: string; /** Name of a point. */ n?: string; /** Helper line: thin and dashed. */ aux?: boolean; /** Used by others, but not drawn. */ hide?: boolean } & (
  | { k: "free"; x: number; y: number }
  /** On the line l, near p, on the side of the line ab that is away from c. */
  | { k: "away"; p: string; l: string; a: string; b: string; c: string }
  /** On a line (t = 0 at its first point, 1 at the second) or on a circle (t in degrees). */
  | { k: "on"; on: string; t: number }
  | { k: "mid"; a: string; b: string }
  | { k: "foot"; p: string; l: string }
  | { k: "mirror"; p: string; l: string }
  /** a + c − b: the fourth vertex of a parallelogram. */
  | { k: "sum"; a: string; b: string; c: string }
  | { k: "meet"; l: string; m: string; i: number }
  /** The other point where the line ab cuts the circle c. a is on the circle. */
  | { k: "second"; a: string; b: string; c: string }
  | { k: "touch"; p: string; c: string; i: number }
  | { k: "center" | "incenter"; a: string; b: string; c: string }
  | { k: "seg" | "line" | "ray" | "mediator"; a: string; b: string }
  | { k: "perp" | "par"; p: string; l: string }
  | { k: "bis"; a: string; b: string; c: string }
  | { k: "tan"; p: string; c: string }
  | { k: "circle"; o: string; a: string }
  | { k: "circum" | "incircle"; a: string; b: string; c: string }
  | { k: "angle"; a: string; b: string; c: string }
  | { k: "area"; a: string; b: string; c: string }
  | { k: "len"; a: string; b: string }
  /** The central angle at o over the arc ac that doesn't have b on it. */
  | { k: "arc"; o: string; a: string; b: string; c: string }
  /** Marks: a right angle at b, and equal segments (i strokes). They have no value. */
  | { k: "right"; a: string; b: string; c: string }
  | { k: "eq"; a: string; b: string; i: number }
  /** AB/CD and AB·CD. */
  | { k: "ratio" | "mul"; a: string; b: string; c: string; d: string }
  /** The sum of two or three measures. */
  | { k: "add"; a: string; b: string; c?: string }
);
export type Kind = Obj["k"];

export type V = [number, number];
export type Shape =
  | { t: "p"; p: V }
  /** Drawn from `from` to `to`, measured in steps of `d`. */
  | { t: "l"; p: V; d: V; from: number; to: number }
  | { t: "c"; o: V; r: number }
  | { t: "m"; v: number };
export type Shapes = Map<string, Shape>;

const plus = (a: V, b: V, k = 1): V => [a[0] + k * b[0], a[1] + k * b[1]];
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1];
const cross = (a: V, b: V) => a[0] * b[1] - a[1] * b[0];
export const dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const turn = (d: V): V => [-d[1], d[0]];
const unit = (d: V): V => { const s = Math.hypot(d[0], d[1]); return [d[0] / s, d[1] / s]; };
const TINY = 1e-6;

/** Position along a line, in steps of d. */
export const along = (l: { p: V; d: V }, p: V) => dot(minus(p, l.p), l.d) / dot(l.d, l.d);
const project = (l: { p: V; d: V }, p: V) => plus(l.p, l.d, along(l, p));

export const norm = (deg: number) => ((deg % 360) + 360) % 360;
/** Direction from o to p, counter-clockwise as in maths. */
export const degrees = (o: V, p: V) => norm((Math.atan2(o[1] - p[1], p[0] - o[0]) * 180) / Math.PI);

/** Degrees between ba and bc, 0 to 180. */
export function angleAt(a: V, b: V, c: V): number {
  const [u, v] = [minus(a, b), minus(c, b)];
  return (Math.abs(Math.atan2(cross(u, v), dot(u, v))) * 180) / Math.PI;
}

function circumcenter(a: V, b: V, c: V): V | null {
  const [u, v] = [minus(b, a), minus(c, a)];
  const d = 2 * cross(u, v);
  if (Math.abs(d) < 1e-3) return null;
  const [uu, vv] = [dot(u, u), dot(v, v)];
  return [a[0] + (v[1] * uu - u[1] * vv) / d, a[1] + (u[0] * vv - v[0] * uu) / d];
}
function incenter(a: V, b: V, c: V): V | null {
  const [x, y, z] = [dist(b, c), dist(a, c), dist(a, b)];
  if (Math.abs(cross(minus(b, a), minus(c, a))) < 1e-3) return null;
  const s = x + y + z;
  return [(x * a[0] + y * b[0] + z * c[0]) / s, (x * a[1] + y * b[1] + z * c[1]) / s];
}

type L = Extract<Shape, { t: "l" }>;
type C = Extract<Shape, { t: "c" }>;
const inside = (l: L, p: V) => { const t = along(l, p); return t >= l.from - 1e-9 && t <= l.to + 1e-9; };

/** The points two objects share, always in the same order, so that a point doesn't jump while dragging. */
export function meets(x: Shape, y: Shape): (V | null)[] {
  if (x.t === "l" && y.t === "l") {
    const den = cross(x.d, y.d);
    if (Math.abs(den) < 1e-9 * Math.hypot(...x.d) * Math.hypot(...y.d)) return [null];
    const p = plus(x.p, x.d, cross(minus(y.p, x.p), y.d) / den);
    return [inside(x, p) && inside(y, p) ? p : null];
  }
  if (x.t === "c" && y.t === "l") return meets(y, x);
  if (x.t === "l" && y.t === "c") {
    const h = project(x, y.o);
    const rest = y.r ** 2 - dist(h, y.o) ** 2;
    if (rest < -TINY) return [null, null];
    const s = Math.sqrt(Math.max(0, rest));
    return [-s, s].map((k) => { const p = plus(h, unit(x.d), k); return inside(x, p) ? p : null; });
  }
  if (x.t === "c" && y.t === "c") {
    const d = dist(x.o, y.o);
    if (d < TINY || d > x.r + y.r + TINY || d < Math.abs(x.r - y.r) - TINY) return [null, null];
    const k = (d * d + x.r ** 2 - y.r ** 2) / (2 * d);
    const u = unit(minus(y.o, x.o));
    const h = Math.sqrt(Math.max(0, x.r ** 2 - k * k));
    return [-h, h].map((s) => plus(plus(x.o, u, k), turn(u), s));
  }
  return [];
}

/** Places every object. What can't exist right now (two circles that don't meet) is missing, with all that depends on it. */
export function place(doc: readonly Obj[]): Shapes {
  const all: Shapes = new Map();
  const P = (id: string): V => { const s = all.get(id); if (s?.t !== "p") throw 0; return s.p; };
  const Li = (id: string): L => { const s = all.get(id); if (s?.t !== "l") throw 0; return s; };
  const Ci = (id: string): C => { const s = all.get(id); if (s?.t !== "c") throw 0; return s; };
  const M = (id: string): number => { const s = all.get(id); if (s?.t !== "m") throw 0; return s.v; };
  const p = (v: V | null): Shape => { if (!v || !v.every(Number.isFinite)) throw 0; return { t: "p", p: v }; };
  const l = (at: V, d: V, from = -Infinity, to = Infinity): Shape => { if (!(Math.hypot(...d) > TINY)) throw 0; return { t: "l", p: at, d, from, to }; };
  const c = (o: V | null, r: number): Shape => { if (!o || !(r > TINY)) throw 0; return { t: "c", o, r }; };
  const m = (v: number): Shape => { if (!Number.isFinite(v)) throw 0; return { t: "m", v }; };

  const build = (o: Obj): Shape => {
    switch (o.k) {
      case "free": return p([o.x, o.y]);
      case "on": {
        const s = all.get(o.on);
        if (s?.t === "l") return p(plus(s.p, s.d, Math.min(s.to, Math.max(s.from, o.t))));
        const q = Ci(o.on);
        return p([q.o[0] + q.r * Math.cos((o.t * Math.PI) / 180), q.o[1] - q.r * Math.sin((o.t * Math.PI) / 180)]);
      }
      case "away": {
        const [at, a, b] = [P(o.p), P(o.a), P(o.b)];
        const [d, ab] = [unit(Li(o.l).d), minus(b, a)];
        const side = cross(ab, minus(P(o.c), a)) * cross(ab, d);
        return p(plus(at, d, side > 0 ? -110 : 110));
      }
      case "mid": return p(plus(P(o.a), minus(P(o.b), P(o.a)), 0.5));
      case "foot": return p(project(Li(o.l), P(o.p)));
      case "mirror": return p(plus(P(o.p), minus(project(Li(o.l), P(o.p)), P(o.p)), 2));
      case "sum": return p(plus(P(o.a), minus(P(o.c), P(o.b))));
      case "meet": return p(meets(all.get(o.l) ?? l([0, 0], [0, 0]), all.get(o.m) ?? l([0, 0], [0, 0]))[o.i] ?? null);
      case "second": {
        const [a, b, q] = [P(o.a), P(o.b), Ci(o.c)];
        if (dist(a, b) < TINY) throw 0;
        const h = project({ p: a, d: minus(b, a) }, q.o);
        return p(plus(h, minus(h, a)));
      }
      case "touch": {
        const [a, q] = [P(o.p), Ci(o.c)];
        const d = dist(a, q.o);
        if (d <= q.r) throw 0;
        const u = unit(minus(a, q.o));
        return p(plus(plus(q.o, u, q.r ** 2 / d), turn(u), ((o.i ? 1 : -1) * q.r * Math.sqrt(d * d - q.r ** 2)) / d));
      }
      case "center": return p(circumcenter(P(o.a), P(o.b), P(o.c)));
      case "incenter": return p(incenter(P(o.a), P(o.b), P(o.c)));
      case "seg": return l(P(o.a), minus(P(o.b), P(o.a)), 0, 1);
      case "line": return l(P(o.a), minus(P(o.b), P(o.a)));
      case "ray": return l(P(o.a), minus(P(o.b), P(o.a)), 0);
      case "mediator": return l(plus(P(o.a), minus(P(o.b), P(o.a)), 0.5), turn(minus(P(o.b), P(o.a))));
      case "perp": return l(P(o.p), turn(Li(o.l).d));
      case "par": return l(P(o.p), Li(o.l).d);
      case "bis": {
        const [a, b, q] = [P(o.a), P(o.b), P(o.c)];
        const [u, v] = [unit(minus(a, b)), unit(minus(q, b))];
        const d = plus(u, v);
        // a straight angle: the bisector is the perpendicular
        return l(b, Math.hypot(...d) < 1e-6 ? turn(u) : unit(d).map((x) => x * 100) as V, 0);
      }
      case "tan": return l(P(o.p), turn(minus(P(o.p), Ci(o.c).o)));
      case "circle": return c(P(o.o), dist(P(o.o), P(o.a)));
      case "circum": { const q = circumcenter(P(o.a), P(o.b), P(o.c)); return c(q, q ? dist(q, P(o.a)) : 0); }
      case "incircle": {
        const [a, b] = [P(o.a), P(o.b)];
        const q = incenter(a, b, P(o.c));
        return c(q, q ? dist(q, project({ p: a, d: minus(b, a) }, q)) : 0);
      }
      case "angle": {
        const [a, b, q] = [P(o.a), P(o.b), P(o.c)];
        if (dist(a, b) < TINY || dist(q, b) < TINY) throw 0;
        return m(angleAt(a, b, q));
      }
      case "arc": {
        const at = P(o.o);
        const [x, y, z] = [P(o.a), P(o.b), P(o.c)].map((q) => degrees(at, q));
        const sweep = norm(z - x);
        return m(norm(y - x) < sweep ? 360 - sweep : sweep);
      }
      case "right": return m(angleAt(P(o.a), P(o.b), P(o.c)));
      case "eq": return m(dist(P(o.a), P(o.b)));
      case "area": return m(Math.abs(cross(minus(P(o.b), P(o.a)), minus(P(o.c), P(o.a)))) / 2 / UNIT ** 2);
      case "len": return m(dist(P(o.a), P(o.b)) / UNIT);
      case "ratio": return m(dist(P(o.a), P(o.b)) / dist(P(o.c), P(o.d)));
      case "mul": return m((dist(P(o.a), P(o.b)) * dist(P(o.c), P(o.d))) / UNIT ** 2);
      case "add": return m(M(o.a) + M(o.b) + (o.c ? M(o.c) : 0));
    }
  };
  for (const o of doc) {
    try {
      const s = build(o) as Shape | undefined; // a file from a newer version may hold a kind that isn't known here
      if (s) all.set(o.id, s);
    } catch (e) {
      if (e !== 0) throw e;
    }
  }
  return all;
}

/** This many units of the picture are one unit of length. */
export const UNIT = 40;

const REFS = ["on", "p", "l", "m", "o", "a", "b", "c", "d"] as const;
export const refs = (o: Obj): string[] => REFS.flatMap((k) => { const v = (o as Record<string, unknown>)[k]; return typeof v === "string" ? [v] : []; });

/** Without an object, and without everything that was built from it. */
export function remove(doc: readonly Obj[], id: string): Obj[] {
  const gone = new Set([id]);
  return doc.filter((o) => {
    if (gone.has(o.id) || refs(o).some((r) => gone.has(r))) gone.add(o.id);
    return !gone.has(o.id);
  });
}

export const isPoint = (o: Obj) => ["free", "on", "away", "mid", "foot", "mirror", "sum", "meet", "second", "touch", "center", "incenter"].includes(o.k);
export const isLine = (o: Obj) => ["seg", "line", "ray", "mediator", "perp", "par", "bis", "tan"].includes(o.k);
export const isCircle = (o: Obj) => ["circle", "circum", "incircle"].includes(o.k);
export const isMeasure = (o: Obj) => ["angle", "arc", "area", "len", "ratio", "mul", "add"].includes(o.k);

/** How far a point is from a line (inside its ends) or a circle. */
export function distanceTo(s: Shape, q: V): number {
  if (s.t === "c") return Math.abs(dist(s.o, q) - s.r);
  if (s.t === "l") return dist(q, plus(s.p, s.d, Math.min(s.to, Math.max(s.from, along(s, q)))));
  return s.t === "p" ? dist(s.p, q) : Infinity;
}

/** Where on a line or a circle a dragged point stops. */
export function slide(s: Shape, q: V): number {
  if (s.t === "c") return norm(Math.round(degrees(s.o, q)));
  return s.t === "l" ? Number(Math.min(s.to, Math.max(s.from, along(s, q))).toFixed(3)) : 0;
}

/** Reads a saved construction. Anything that isn't one gives an empty board. */
export function readDoc(json: string): Obj[] {
  try {
    const list = JSON.parse(json) as unknown;
    return Array.isArray(list) ? list.filter((o): o is Obj => typeof o === "object" && o !== null && typeof o.id === "string" && typeof o.k === "string") : [];
  } catch {
    return [];
  }
}
