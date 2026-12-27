import { nice } from "../draw/nice";
import { circleThrough } from "../instruments/geometry";
import { recognize } from "../investigate/numeric";
import type { Point } from "../board/placement";
import { parabolaThrough, straightened, type Straight } from "../board/straighten";
import { toY } from "../sim/plane";
import { frac } from "../probability/fraction";
import type { Axes } from "./axes";

/** The equation of a line, a circle or a parabola that was drawn on empty axes. Pure: the drawing and the shape are in the coordinates of the picture of the axes. */

/** A place in steps between the marks of the axes, so that a whole number is a place with a mark. */
interface Place { u: number; v: number }
export interface Recognised { latex: string; /** The exact shape, in the place of the drawing. */ shape: Straight }

const UNKNOWN = "לא זיהיתי כאן ישר, מעגל או פרבולה. מציירים בקו אחד, ולוחצים שוב.";
/** What a half and a slope like 3/5 have to win by, in steps: a hand is less exact than round numbers. */
const [HALF, PIECES] = [0.12, 0.05];

/** A mark when it's near, and otherwise the middle between two. */
const snap = (x: number) => (Math.abs(x - Math.round(x)) <= 0.3 ? Math.round(x) : Math.round(2 * x) / 2) + 0;
const halves = (...list: number[]) => list.filter((x) => !Number.isInteger(x)).length * HALF;
/** The denominator of p/q in lowest terms. */
const pieces = (p: number, q: number) => frac(p, q).d;
const cheapest = <T extends { cost: number }>(list: readonly T[]) => list.reduce<T | null>((best, x) => (best && best.cost <= x.cost ? best : x), null);

/** 2/π and 8/π² too, which come from marks at multiples of π. */
function number(a: number): string {
  const n = nice(a);
  const k = n.exact ? 0 : [1, 2].find((i) => nice(a * Math.PI ** i).exact) ?? 0;
  if (!k) return n.latex;
  const size = nice(Math.abs(a) * Math.PI ** k).latex;
  const [, top = size, bottom = ""] = /^\\frac\{(.+)\}\{(.+)\}$/.exec(size) ?? [];
  return `${a < 0 ? "-" : ""}\\frac{${top}}{${bottom}\\pi${k > 1 ? "^{2}" : ""}}`;
}
/** 2x, −x, x: a number before something. */
const times = (a: number, what: string) => `${a === 1 ? "" : a === -1 ? "-" : number(a)}${what}`;
const plus = (n: number) => (Math.abs(n) < 1e-9 ? "" : `${n < 0 ? "-" : "+"}${nice(Math.abs(n)).latex}`);
const squared = (name: string, at: number) => (Math.abs(at) < 1e-9 ? `${name}^{2}` : `\\left(${name}${plus(-at)}\\right)^{2}`);

export function recognise(drawn: readonly Point[], axes: Axes): Recognised {
  // on marks at multiples of π, y=x/2 is round only by the numbers themselves
  const tries = recognize(axes.stepX)?.includes("π") ? [axes, { ...axes, stepX: 1 }] : [axes];
  let failed: unknown = null;
  const found = tries.flatMap((a) => { try { return [byMarks(drawn, a)]; } catch (e) { failed ??= e; return []; } });
  const best = cheapest(found);
  if (!best) throw failed;
  return { latex: best.latex, shape: best.shape };
}
/** `cost` is how far the drawing is from the shape, with a fine for what isn't round. */
function byMarks(drawn: readonly Point[], { plane: p, stepX, stepY }: Axes): Recognised & { cost: number } {
  const place = (at: Point): Place => ({ u: p.toX(at.x) / stepX, v: toY(p, at.y) / stepY });
  const point = ({ u, v }: Place): Point => ({ x: p.X(u * stepX), y: p.Y(v * stepY) });
  /** The size of a step on the picture. */
  const [sx, sy] = [p.X(stepX) - p.X(0), p.Y(0) - p.Y(stepY)];
  const found = straightened(drawn);
  if (!found) throw new Error(UNKNOWN);

  if (found.kind === "line" || found.kind === "arrow") {
    const [a, b] = found.points;
    const [from, to] = [place(a), place(b)];
    if (a.x === b.x || a.y === b.y) {
      const [key, name, step] = a.x === b.x ? (["u", "x", stepX] as const) : (["v", "y", stepY] as const);
      const at = snap(from[key]);
      return { cost: 0, latex: `${name}=${nice(at * step).latex}`, shape: { kind: "line", points: [from, to].map((e) => point({ ...e, [key]: at })) } };
    }
    const slope = (to.v - from.v) / (to.u - from.u);
    /** How far a place is from the drawn line, in steps. */
    const off = ({ u, v }: Place) => Math.abs((v - from.v - slope * (u - from.u)) * sy) / Math.hypot(1, (slope * sy) / sx) / Math.min(sx, sy);
    const near: Place[] = [];
    const span = (x: number, y: number) => [Math.ceil(2 * Math.min(x, y)) - 1, Math.floor(2 * Math.max(x, y)) + 1];
    const [[u0, u1], [v0, v1]] = [span(from.u, to.u), span(from.v, to.v)];
    for (let i = u0; i <= u1; i++) for (let j = v0; j <= v1; j++) if (off({ u: i / 2, v: j / 2 }) < 0.5) near.push({ u: i / 2, v: j / 2 });
    const line = cheapest(near.flatMap((q, i) => near.slice(i + 1).flatMap((w) => {
      if (q.u === w.u || q.v === w.v) return [];
      const m = (w.v - q.v) / (w.u - q.u);
      const n = q.v - m * q.u;
      const worst = Math.max(...[from, to].map((e) => off({ u: e.u, v: q.v + m * (e.u - q.u) })));
      // a steep line at half a step is close to the whole one beside it
      const cost = worst + halves(Math.round(n * 1e9) / 1e9) / Math.hypot(1, m) + PIECES * (pieces(2 * (w.v - q.v), 2 * (w.u - q.u)) - 1);
      return [{ cost, m, n }];
    })));
    if (!line) throw new Error("הישר קצר מדי בשביל למצוא עליו שתי נקודות. מציירים אותו ארוך יותר.");
    const { m, n, cost } = line;
    const steep = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
    const ends = [from, to].map(({ u, v }) => (steep ? { u: (v - n) / m, v } : { u, v: m * u + n }));
    return { cost, latex: `y=${times((m * stepY) / stepX, "x")}${plus(n * stepY)}`, shape: { kind: "line", points: ends.map(point) } };
  }

  // a part of a circle that is less than half of it is what a parabola by hand looks like
  const ring = found.kind === "ellipse" ? found.box : found.kind === "curve" && found.arc && bulge(found.points) > 0.75 ? circleOf(found.points) : null;
  if (ring) {
    const [rx, ry] = [ring.width / 2 / (sx / stepX), ring.height / 2 / (sy / stepY)];
    if (Math.min(rx, ry) / Math.max(rx, ry) < 0.75) throw new Error("זו אליפסה ולא מעגל. מציירים שוב, עגול יותר.");
    const middle = place({ x: ring.x + ring.width / 2, y: ring.y + ring.height / 2 });
    const [u, v, step] = [snap(middle.u), snap(middle.v), Math.min(stepX, stepY)];
    const r = Math.max(0.5, snap((rx + ry) / 2 / step)) * step;
    const [width, height] = [(2 * r * sx) / stepX, (2 * r * sy) / stepY];
    const at = point({ u, v });
    return { cost: 0, latex: `${squared("x", u * stepX)}+${squared("y", v * stepY)}=${nice(r * r).latex}`, shape: { kind: "ellipse", box: { x: at.x - width / 2, y: at.y - height / 2, width, height }, angle: 0 } };
  }

  if (found.kind !== "curve") throw new Error(UNKNOWN);
  const places = found.points.map(place);
  const [first, last] = [places[0].u, places[places.length - 1].u].sort((a, b) => a - b);
  const [mid, half] = [(first + last) / 2, (last - first) / 2];
  if (places.some(({ u }) => Math.abs(u - mid) > half * 1.02)) throw new Error("הכלי מזהה רק פרבולה שנפתחת למעלה או למטה.");
  const fit = parabolaThrough(places.map(({ u, v }) => ({ x: (u - mid) / half, y: v })));
  if (!fit || Math.abs(fit[0]) < 1e-6) throw new Error(UNKNOWN);
  const [A, B, C] = fit;
  const top: Place = { u: mid - (half * B) / (2 * A), v: C - (B * B) / (4 * A) };
  if (Math.abs(top.u - mid) > half * 1.3) throw new Error("לא רואים בציור את קודקוד הפרבולה. מציירים אותה עד הקודקוד לפחות.");
  const near = (x: number) => [...new Set([Math.floor(x), Math.ceil(x), Math.round(2 * x) / 2])].filter((c) => Math.abs(c - x) < 0.75);
  const curve = cheapest(near(top.u).flatMap((h) => near(top.v).flatMap((k) => {
    // one more round point that it goes through
    const others = Array.from({ length: Math.floor(2 * (last - first)) + 3 }, (_, i) => Math.ceil(2 * first) / 2 - 0.5 + i / 2).flatMap((u) => near(fitAt(u)).map((v) => ({ u, v })));
    return others.filter((o) => o.u !== h && o.v !== k).map((o) => {
      const [dv, du] = [o.v - k, o.u - h];
      const a = dv / (du * du);
      const off = places.map(({ u, v }) => Math.abs(v - k - a * (u - h) ** 2) * sy / Math.hypot(1, (2 * a * (u - h) * sy) / sx) / Math.min(sx, sy));
      const cost = off.reduce((s, x) => s + x, 0) / off.length + halves(h, k, o.u, o.v) + PIECES * (pieces(4 * dv, 4 * du * du) - 1);
      return { cost, a, h, k };
    });
  })));
  if (!curve) throw new Error("הפרבולה קטנה מדי בשביל למצוא עליה נקודות. מציירים אותה גדולה יותר.");
  const { a, h, k, cost } = curve;
  const points = Array.from({ length: 41 }, (_, i) => first + ((last - first) * i) / 40).map((u) => point({ u, v: a * (u - h) ** 2 + k })).filter(({ y }) => y >= p.box.y - 1 && y <= p.box.y + p.box.h + 1);
  return { cost, latex: `y=${times((a * stepY) / stepX ** 2, squared("x", h * stepX))}${plus(k * stepY)}`, shape: { kind: "curve", points, arc: false } };

  function fitAt(u: number) {
    const x = (u - mid) / half;
    return A * x * x + B * x + C;
  }
}

/** The height of an arc against half of its opening: 1 is half a circle. */
function bulge(points: readonly Point[]): number {
  const [a, b, m] = [points[0], points[points.length - 1], points[points.length >> 1]];
  return Math.hypot(m.x - (a.x + b.x) / 2, m.y - (a.y + b.y) / 2) / (Math.hypot(b.x - a.x, b.y - a.y) / 2 || 1e-9);
}
/** The box of the whole circle of an exact arc. */
function circleOf(points: readonly Point[]) {
  const circle = circleThrough(points[0], points[points.length >> 1], points[points.length - 1]);
  return circle && { x: circle.c.x - circle.r, y: circle.c.y - circle.r, width: 2 * circle.r, height: 2 * circle.r };
}
