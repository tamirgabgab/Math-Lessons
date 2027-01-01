import { nice, readNumber } from "../draw/nice";
import { circleThrough, written as short } from "../instruments/geometry";
import type { Point } from "./placement";

/** Names of corners, lengths of sides, sizes of angles, lines such as a height, and marks of equal parts, on a drawn polygon or a line. Pure geometry. */

/**
 * What is written on a shape, by the key of its place:
 * - v0, s0, a0: the first corner, the side after it and its angle.
 * - h0.1: a line from corner 0 to side 1 (`LINES`). d0.2: to corner 2. After it v, s, q, a and b are its end, its length, the angle at its end and the two angles beside it.
 * - p0(2:1): a point that divides side 0 by this ratio, from its first corner. After it v is its name.
 * - O, I: the circle through the corners, and the one that touches the sides. After it v and r are the name of its centre and its radii.
 * - 1~h0.1: a part of a side, between two of its points: a corner, or the end of a line.
 * - =s0, =a0, /s0: marks of equal sides, equal angles and parallel sides. The text is how many.
 * - -s0: a line with two heads beside the side, with its size. A space is one without a size yet.
 */
export type Labels = ReadonlyMap<string, string>;

export interface LabelSpot {
  key: string;
  kind: "corner" | "side" | "angle";
  /** What is clicked. */
  dot: Point;
  /** The text goes from here in the direction `way`, `off` and then as much as its own size needs. */
  from: Point;
  way: Point;
  off: number;
  /** The directions of the two sides of an angle, and how far from the corner its mark is. */
  arc?: { u: Point; w: Point; r: number };
  /** The side is in parts now, so its own text is further out. */
  parted?: boolean;
}

const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const plus = (a: Point, way: Point, by: number): Point => ({ x: a.x + way.x * by, y: a.y + way.y * by });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
const long = (a: Point) => Math.hypot(a.x, a.y);
const unit = (a: Point): Point => ({ x: a.x / (long(a) || 1), y: a.y / (long(a) || 1) });
export const middle = (points: readonly Point[]): Point => ({ x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length });

/** `line`: the corners in order. In a closed shape the first one comes again at the end. */
export const isClosed = (line: readonly Point[]) => line.length > 3 && long(minus(line[0], line[line.length - 1])) < 1;
export const cornersOf = (line: readonly Point[]) => (isClosed(line) ? line.slice(0, -1) : line);

/** `inside`: the middle of the shape, which the text is away from. A line alone has its length over it. */
function sideSpot(key: string, a: Point, b: Point, inside?: Point, parted = false): LabelSpot {
  const mid = middle([a, b]);
  const along = unit(minus(b, a));
  let way = { x: along.y, y: -along.x };
  const side = inside ? dot(way, minus(mid, inside)) : 0;
  if (Math.abs(side) > 1 ? side < 0 : way.y > 0.01 || (Math.abs(way.y) <= 0.01 && way.x < 0)) way = { x: -way.x, y: -way.y };
  const far = parted ? 28 : 0;
  return { key, kind: "side", dot: plus(mid, way, far), from: mid, way, off: 5 + far, ...(parted ? { parted } : {}) };
}

/** The angle between p–a and p–b. `within`: lines that go out of the corner between them, and the text is in the widest part. null: it's flat. */
export function angleSpot(key: string, p: Point, a: Point, b: Point, within: readonly Point[] = []): LabelSpot | null {
  const [u, w] = [unit(minus(a, p)), unit(minus(b, p))];
  if (long(plus(u, w, 1)) < 0.05) return null;
  const turnTo = (d: Point) => Math.atan2(cross(u, d), dot(u, d));
  const turns = [0, ...within.map((q) => turnTo(minus(q, p))).sort((x, y) => Math.abs(x) - Math.abs(y)), turnTo(w)];
  const gaps = turns.slice(1).map((t, i) => [turns[i], t]);
  const [from, to] = gaps.reduce((best, g) => (Math.abs(g[1] - g[0]) > Math.abs(best[1] - best[0]) + 1e-6 ? g : best));
  const at = Math.atan2(u.y, u.x) + (from + to) / 2;
  const way = { x: Math.cos(at), y: Math.sin(at) };
  const shorter = Math.min(long(minus(a, p)), long(minus(b, p)));
  const r = Math.min(30, shorter * 0.35) * (within.length ? 1.5 : 1);
  // in a narrow angle the text needs to be further, where there is room for it
  const off = Math.max(r + 3, Math.min(shorter * 0.5, 13 / Math.sin(Math.abs(to - from) / 2) - 10));
  return { key, kind: "angle", dot: plus(p, way, r), from: p, way, off, arc: { u, w, r } };
}

// ---------- lines that are added to the shape ----------

export type LineKind = "h" | "m" | "b" | "d";
export const LINES: Record<LineKind, string> = { h: "גובה", m: "תיכון", b: "חוצה זווית", d: "אלכסון" };
/** A point that divides a side is one of these too, with no corner that it comes from. */
export interface Added { key: string; kind: LineKind | "p"; from: number; to: number; end: Point; /** The place of the end on its side, from 0 to 1. */ t: number }

const DIVIDES = /^p(\d)\(([\d.]+):([\d.]+)\)$/;

export function addedIn(corners: readonly Point[], key: string): Added | null {
  const point = DIVIDES.exec(key);
  if (point) {
    const [to, one, two] = point.slice(1).map(Number);
    const [a, b] = [corners[to], corners[(to + 1) % corners.length]];
    const t = one / (one + two);
    return a && b ? { key, kind: "p", from: -1, to, end: plus(a, minus(b, a), t), t } : null;
  }
  const m = /^([hmbd])(\d)\.(\d)$/.exec(key);
  if (!m) return null;
  const [kind, from, to] = [m[1] as LineKind, Number(m[2]), Number(m[3])];
  const [p, a, b] = [corners[from], corners[to], corners[(to + 1) % corners.length]];
  if (!p || !a) return null;
  if (kind === "d") return { key, kind, from, to, end: a, t: 0 };
  const side = minus(b, a);
  let t = 0.5;
  if (kind === "h") t = dot(minus(p, a), side) / dot(side, side);
  if (kind === "b") {
    const [u, w] = [-1, 1].map((k) => unit(minus(corners[(from + k + corners.length) % corners.length], p)));
    const way = plus(u, w, 1);
    t = cross(minus(p, a), way) / cross(side, way);
  }
  return Number.isFinite(t) ? { key, kind, from, to, end: plus(a, side, t), t } : null;
}
const isWithin = ({ t }: Added) => t > 1e-3 && t < 1 - 1e-3;

/** What is written on an added line or circle, or on what the line divides, goes with it. */
export const belongs = (key: string, line: string) => /^([hmbd]\d\.\d|p\d\(.*\)|[OI])$/.test(line) && key.includes(line);

export type CircleKind = "O" | "I";
export const CIRCLES: Record<CircleKind, string> = { O: "מעגל חוסם", I: "מעגל חסום" };
/** The end of the line from `p` that is square to the line ab. */
const footOn = (p: Point, a: Point, b: Point) => plus(a, unit(minus(b, a)), dot(minus(p, a), unit(minus(b, a))));
/** The circle through all the corners, or the one that touches all the sides, and where it meets them. null: there is no such circle. */
export function circleOf(line: readonly Point[], kind: CircleKind): { c: Point; r: number; ends: Point[] } | null {
  const corners = cornersOf(line);
  const n = corners.length;
  if (!isClosed(line)) return null;
  if (kind === "O") {
    const circle = circleThrough(corners[0], corners[1], corners[2]);
    return circle && corners.every((p) => Math.abs(long(minus(p, circle.c)) - circle.r) < 1 + circle.r / 100) ? { ...circle, ends: [...corners] } : null;
  }
  // the lines that divide the first two angles meet in it
  const way = (i: number) => plus(unit(minus(corners[(i + n - 1) % n], corners[i])), unit(minus(corners[(i + 1) % n], corners[i])), 1);
  const [u, w] = [way(0), way(1)];
  const c = plus(corners[0], u, cross(minus(corners[1], corners[0]), w) / cross(u, w));
  const ends = corners.map((p, i) => footOn(c, p, corners[(i + 1) % n]));
  const r = long(minus(ends[0], c));
  const on = ends.every((p, i) => Math.abs(long(minus(p, c)) - r) < 1 + r / 100 && dot(minus(p, corners[i]), minus(p, corners[(i + 1) % n])) < 0);
  return Number.isFinite(r) && r > 1 && on ? { c, r, ends } : null;
}

/** Where a line of this kind can go to from a corner: a side by its first corner, or another corner. */
export function targetsOf(line: readonly Point[], kind: LineKind, from: number): number[] {
  const corners = cornersOf(line);
  const n = corners.length;
  if (!isClosed(line)) return [];
  const sides = corners.map((_, i) => i).filter((i) => i !== from && (i + 1) % n !== from);
  if (kind === "d") return sides.filter((i) => (from + 1) % n !== i);
  if (kind !== "b") return sides;
  const [p, before, after] = [corners[from], corners[(from + n - 1) % n], corners[(from + 1) % n]];
  const way = plus(unit(minus(before, p)), unit(minus(after, p)), 1);
  const met = sides.flatMap((i) => { const x = addedIn(corners, `b${from}.${i}`); return x && x.t >= 0 && x.t <= 1 && dot(minus(x.end, p), way) > 0 ? [x] : []; });
  return met.sort((x, y) => long(minus(x.end, p)) - long(minus(y.end, p))).slice(0, 1).map((x) => x.to);
}

/** The key of a line. A diagonal is the same one from both of its ends. */
export const lineKey = (kind: LineKind, from: number, to: number) => (kind === "d" ? `d${Math.min(from, to)}.${Math.max(from, to)}` : `${kind}${from}.${to}`);

/** What changes when a line is added, or taken away with everything that is written on it. Throws a message for the teacher. */
export function toggled(line: readonly Point[], labels: Labels, key: string): Map<string, string> {
  if (labels.has(key)) return new Map([...labels.keys()].filter((k) => belongs(k, key)).map((k) => [k, ""]));
  const corners = cornersOf(line);
  if (key === "O" || key === "I") {
    if (!circleOf(line, key)) throw new Error(!isClosed(line) ? "מעגל חוסם או חסום יש רק לצורה סגורה" : key === "O" ? "אין מעגל שעובר בכל הקודקודים של הצורה הזאת" : "אין מעגל שמשיק לכל הצלעות של הצורה הזאת");
    const used = [...labels.values()];
    return new Map([[key, "1"], [`${key}v`, ["O", "M"].find((letter) => !used.includes(letter)) ?? nextLetter(used)]]);
  }
  const added = addedIn(corners, key);
  if (!added) throw new Error("אי אפשר להוסיף כאן את הקו הזה");
  const out = new Map([[key, "1"]]);
  if (added.kind === "d") return out;
  const { kind, from, to, end } = added;
  if (kind === "h" && [to, (to + 1) % corners.length].some((i) => long(minus(corners[i], end)) < 2 && [1, corners.length - 1].includes((i - from + corners.length) % corners.length))) throw new Error("הגובה מהקודקוד הזה הוא הצלע עצמה");
  if (!isTaken(corners, labels, end)) out.set(`${key}v`, newLetter(corners, labels));
  if (kind === "h") out.set(`${key}q`, "90°");
  const mark = freeMark(labels, kind === "m" ? "s" : "a");
  if (mark && kind === "m") for (const part of [`${to}~${key}`, `${key}~${(to + 1) % corners.length}`]) out.set(`=${part}`, mark);
  if (mark && kind === "b") for (const part of ["a", "b"]) out.set(`=${key}${part}`, mark);
  return out;
}

/** Is there already an end of a line, or a point, here? */
const isTaken = (corners: readonly Point[], labels: Labels, at: Point) => [...labels.keys()].some((k) => { const x = addedIn(corners, k); return x && long(minus(x.end, at)) < 2; });
/** For a point that isn't a corner. The letters of the corners are kept for them. */
const newLetter = (corners: readonly Point[], labels: Labels) => nextLetter([...labels.values(), ...corners.map((_, i) => String.fromCharCode(65 + i))]);

const UNIT = /\s*([סמק]["״]?מ|מ['׳]?|[ckm]?m)$/;
export const unitOf = (text: string) => UNIT.exec(text)?.[1].replace(/["״'׳]/g, "") ?? "";
/** The size that is written, without its unit. null for a letter. */
export const numberOf = (text: string) => readNumber(text.replace(UNIT, "").replace(",", "."));

const RATIO = /^\s*(\d+(?:[.,]\d+)?)\s*:\s*(\d+(?:[.,]\d+)?)\s*$/;
/**
 * What changes when a point divides a side by a ratio: the point, its letter, and the sizes of the two parts when nothing else divides the side.
 * The ratio goes by the order of the letters: on AB it begins at A, also when B was drawn first. Without letters it goes from the left. Throws a message for the teacher.
 */
export function divided(line: readonly Point[], labels: Labels, side: number, ratio: string): Map<string, string> {
  const typed = RATIO.exec(ratio)?.slice(1).map((x) => Number(x.replace(",", ".")));
  if (!typed || typed.some((x) => !x)) throw new Error("כותבים יחס בין שני מספרים, למשל 2:1");
  const corners = cornersOf(line);
  const next = (side + 1) % corners.length;
  const [a, b] = [corners[side], corners[next]];
  const [A, B] = [labels.get(`v${side}`), labels.get(`v${next}`)];
  const back = A && B && A !== B ? A > B : Math.abs(a.x - b.x) > 1 ? a.x > b.x : a.y > b.y;
  const parts = back ? typed.reverse() : typed;
  const whole = parts[0] + parts[1];
  const key = `p${side}(${parts.join(":")})`;
  if (isTaken(corners, labels, plus(a, minus(b, a), parts[0] / whole))) throw new Error("יש כבר נקודה במקום הזה");
  const out = new Map([[key, "1"], [`${key}v`, newLetter(corners, labels)]]);
  if ([...labels.keys()].some((k) => { const x = addedIn(corners, k); return x?.to === side && isWithin(x); })) return out;
  const length = labels.get(`s${side}`) ?? labels.get(`-s${side}`) ?? "";
  const [size, unit] = [numberOf(length), UNIT.exec(length)?.[0] ?? ""];
  const letter = ["x", "y", "k", "t"].find((x) => ![...labels.values()].some((text) => text.includes(x))) ?? "x";
  const [one, two] = parts.map((k) => {
    if (!size) return k === 1 ? letter : `${k}${letter}`;
    const v = (size * k) / whole;
    return (Math.abs(v - Number(short(v))) < 1e-9 ? short(v) : nice(v).text) + unit;
  });
  return out.set(`${side}~${key}`, one).set(`${key}~${next}`, two);
}

// ---------- marks of equal and of parallel parts ----------

const isAngle = (key: string) => /[abq]$|^=?a\d$/.test(key);
/** The first number of marks that isn't on another pair yet. "": all of them are. */
const freeMark = (labels: Labels, of: "s" | "a") => ["1", "2", "3"].find((n) => ![...labels].some(([key, text]) => key.startsWith("=") && isAngle(key) === (of === "a") && text === n)) ?? "";
/** One more mark, and after three none. */
export const nextMark = (now = "") => ["1", "2", "3", ""][Number(now)];

// ---------- all the places ----------

/** Every place that something can be written at, with what the lines among the labels add. */
export function spotsOf(line: readonly Point[], labels: Iterable<string> = []): LabelSpot[] {
  const corners = cornersOf(line);
  const n = corners.length;
  const inside = middle(corners);
  const keys = [...labels];
  const added = keys.flatMap((key) => addedIn(corners, key) ?? []);
  const at = (i: number): Point | undefined => (isClosed(line) ? corners[(i + n) % n] : corners[i]);
  const out: LabelSpot[] = [];
  const add = (spot: LabelSpot | null) => void (spot && out.push(spot));

  corners.forEach((p, i) => {
    const [before, after] = [at(i - 1), at(i + 1)];
    const [u, w] = [before, after].map((q) => q && unit(minus(q, p)));
    const both = plus(u ?? { x: 0, y: 0 }, w ?? { x: 0, y: 0 }, 1);
    // the name of a flat corner is on one of its sides
    const across = u ?? w ?? { x: 1, y: 0 };
    const inward = long(both) < 0.05 ? unit({ x: -across.y, y: across.x }) : unit(both);
    add({ key: `v${i}`, kind: "corner", dot: p, from: p, way: { x: -inward.x, y: -inward.y }, off: 6 });
    if (after) add(sideSpot(`s${i}`, p, after, inside, added.some((x) => x.to === i && isWithin(x))));
    if (before && after) add(angleSpot(`a${i}`, p, before, after, added.flatMap((x) => (x.from === i ? [x.end] : x.kind === "d" && x.to === i ? [corners[x.from]] : []))));
  });

  const ends = new Map<string, Point>(corners.map((p, i) => [String(i), p]));
  // when two end at one place, the one that has the letter already keeps it
  const rank = ({ key, kind }: Added) => 2 * Number(keys.includes(`${key}v`)) + Number(kind === "p");
  for (const { key, kind, from, to, end } of [...added].sort((x, y) => rank(y) - rank(x))) {
    const [a, b] = [corners[to], corners[(to + 1) % n]];
    const shared = [...ends.values()].some((q) => long(minus(q, end)) < 2);
    ends.set(key, end);
    if (kind === "p") {
      if (!shared) add({ key: `${key}v`, kind: "corner", dot: end, from: end, way: sideSpot("", a, b, inside).way, off: 8 });
      continue;
    }
    const p = corners[from];
    if (kind !== "d" && !shared) add({ key: `${key}v`, kind: "corner", dot: end, from: end, way: unit(minus(end, p)), off: 6 });
    add(sideSpot(`${key}s`, p, end));
    add(angleSpot(`${key}a`, p, at(from - 1)!, end));
    add(angleSpot(`${key}b`, p, end, at(from + 1)!));
    if (kind === "h") add(angleSpot(`${key}q`, end, p, long(minus(a, end)) > long(minus(b, end)) ? a : b));
  }
  for (const kind of Object.keys(CIRCLES) as CircleKind[]) {
    const circle = keys.includes(kind) && circleOf(line, kind);
    if (circle) add({ key: `${kind}v`, kind: "corner", dot: circle.c, from: circle.c, way: unit({ x: 1, y: -1 }), off: 4 });
  }
  // the parts of the sides: those between one point and the next, and any others that something is written on
  const used = new Set(keys.map((key) => key.replace(/^[=/-]/, "")).filter((key) => key.includes("~")));
  const parts = new Set(used);
  for (let i = 0; i < n; i++) {
    const on = added.filter((x) => x.to === i && isWithin(x)).sort((x, y) => x.t - y.t);
    if (on.length) [...on.map((x) => x.key), String((i + 1) % n)].forEach((key, k) => parts.add(`${k ? on[k - 1].key : i}~${key}`));
  }
  const seen: Point[] = [];
  for (const key of parts) {
    const [a, b] = key.split("~").map((x) => ends.get(x));
    if (!a || !b || long(minus(a, b)) < 2) continue;
    const spot = sideSpot(key, a, b, inside);
    // two lines can end at one point, and what was written before the second one stays
    if (!used.has(key) && seen.some((q) => long(minus(q, spot.from)) < 2)) continue;
    seen.push(spot.from);
    out.push(spot);
  }
  return out;
}

/** What a size at this place measures, from the corners alone: from a to b, or the angle between p–a and p–b. null for a name, and for the angle of a height, which is always right. */
export function measured(line: readonly Point[], key: string): { a: Point; b: Point; p?: Point } | null {
  const corners = cornersOf(line);
  const at = (i: number) => (isClosed(line) ? corners[(i + corners.length) % corners.length] : corners[i]);
  const spot = (name: string) => (/^\d$/.test(name) ? at(Number(name)) : addedIn(corners, name)?.end);
  const m = /^(?:([sa])(\d)|(.+)~(.+)|([hmbd](\d)\.\d)([sab]))$/.exec(key.replace(/^-/, ""));
  if (!m) return null;
  const from = Number(m[2] ?? m[6]);
  const end = m[5] && spot(m[5]);
  const [a, b, p] = m[1] === "s" ? [at(from), at(from + 1)] : m[1] ? [at(from - 1), at(from + 1), at(from)] : m[3] ? [spot(m[3]), spot(m[4])] : m[7] === "s" ? [at(from), end] : m[7] === "a" ? [at(from - 1), end, at(from)] : [end, at(from + 1), at(from)];
  return a && b ? { a, b, ...(p ? { p } : {}) } : null;
}

/** What a click does: writes a text, adds a line, divides a side by a ratio, or adds a mark. */
export type LabelMode = "names" | "lines" | "ratio" | "=" | "/" | "-";
/** `key`: of what a click writes. `index`: of a corner, a side or an angle of the shape itself. */
export interface LabelPlace { spot: LabelSpot; key: string; index?: number }

/** Where a click does something. `from`: the corner that a line goes out of, while its other end is chosen. */
export function placesFor(line: readonly Point[], labels: Labels, mode: LabelMode, kind: LineKind, from?: number): LabelPlace[] {
  const places = spotsOf(line, labels.keys())
    .map((spot): LabelPlace => ({ spot, key: (/^[=/-]$/.test(mode) ? mode : "") + spot.key, ...(/^[vsa]\d$/.test(spot.key) ? { index: Number(spot.key[1]) } : {}) }))
    .filter(({ spot, key, index }) => {
      if (mode === "names") return true;
      if (mode === "-") return spot.kind === "side";
      if (mode === "ratio") return spot.kind === "side" ? index !== undefined : spot.key.startsWith("p");
      if (mode !== "lines") return spot.kind === "side" ? !spot.parted || labels.has(key) : mode === "=" && spot.kind === "angle" && !key.endsWith("q");
      if (index === undefined) return false;
      if (from === undefined) return spot.kind === "corner" && targetsOf(line, kind, index).length > 0;
      return spot.kind === (kind === "d" ? "corner" : "side") && targetsOf(line, kind, from).includes(index);
    });
  // of two places that are one over the other, the one that is written on
  return places.filter((p, i) => !places.some((o, k) => long(minus(o.spot.dot, p.spot.dot)) < 2 && (labels.has(o.key) === labels.has(p.key) ? k < i : labels.has(o.key))));
}

export interface Drawing { lines: { points: Point[]; dashed?: true }[]; circles?: { c: Point; r: number }[]; text?: { spot: LabelSpot; value: string } }

/** What is drawn for every label. */
export function drawingsOf(line: readonly Point[], labels: Labels): Map<string, Drawing> {
  const corners = cornersOf(line);
  const spots = new Map(spotsOf(line, labels.keys()).map((s) => [s.key, s]));
  const out = new Map<string, Drawing>();
  for (const [key, text] of labels) {
    const round = /^([OI])(r?)$/.exec(key);
    const circle = round && circleOf(line, round[1] as CircleKind);
    if (circle) {
      const { c, r, ends } = circle;
      // where a side is touched the radius is square to it
      const square = (p: Point, i: number) => (round[1] === "I" ? [{ points: angleMark({ from: p, arc: { u: unit(minus(c, p)), w: unit(minus(corners[i], p)), r: Math.min(14, r * 0.4) } }, true) }] : []);
      out.set(key, round[2] ? { lines: ends.flatMap((p, i) => [{ points: [c, p] }, ...square(p, i)]) } : { lines: [], circles: [{ c, r }, { c, r: 2.5 }] });
      continue;
    }
    const added = addedIn(corners, key);
    if (added) {
      const { from, to, end, t } = added;
      if (added.kind === "p") {
        out.set(key, { lines: [], circles: [{ c: end, r: 3 }] });
        continue;
      }
      const near = t < 0 ? corners[to] : corners[(to + 1) % corners.length];
      // the end of a height can be outside, on the line that goes on from the side
      out.set(key, { lines: [{ points: [corners[from], end] }, ...(t < -1e-3 || t > 1 + 1e-3 ? [{ points: [near, end], dashed: true as const }] : [])] });
      continue;
    }
    const sign = /^[=/-]/.exec(key)?.[0];
    const spot = spots.get(sign ? key.slice(1) : key);
    if (!spot) continue;
    if (sign === "-") out.set(key, dimensionOf(spot, measured(line, key)!, text, labels.has(spot.key)));
    else if (sign) out.set(key, { lines: marksOf(spot, sign, Number(text), labels.has(`=${key.slice(1)}`)).map((points) => ({ points })) });
    else {
      const right = spot.kind === "angle" && isRight(text);
      out.set(key, { lines: spot.arc ? [{ points: angleMark(spot, right) }] : [], ...(right ? {} : { text: { spot, value: text } }) });
    }
  }
  return out;
}

/** A line with two heads beside a side, from end to end, and its size over it. `further`: the side has a text of its own. */
function dimensionOf({ way, off, ...spot }: LabelSpot, { a, b }: { a: Point; b: Point }, text: string, further: boolean): Drawing {
  const by = off + (further ? 40 : 17);
  const along = unit(minus(b, a));
  const head = Math.min(10, long(minus(b, a)) / 4);
  // one line that goes over itself: an end with its head, and the other one
  const end = (p: Point, inward: number) => {
    const at = plus(p, way, by);
    const back = plus(at, along, inward * head);
    return [at, plus(back, way, head / 2), at, plus(back, way, -head / 2), at, plus(at, way, 7), plus(at, way, -7), at];
  };
  return { lines: [{ points: [...end(a, 1), ...end(b, -1)] }], ...(text.trim() ? { text: { spot: { ...spot, way, from: plus(spot.from, way, by), off: 3 }, value: text } } : {}) };
}

/** `beside`: there are marks of both kinds on the side, so the arrows are a little further along it. */
function marksOf(spot: LabelSpot, sign: string, count: number, beside: boolean): Point[][] {
  const all = Array.from({ length: count }, (_, i) => i);
  if (spot.arc) return all.map((i) => angleMark({ ...spot, arc: { ...spot.arc!, r: Math.max(6, spot.arc!.r - 5 * i) } }, false));
  let along = { x: -spot.way.y, y: spot.way.x };
  // parallel sides have their arrows in the same direction, however the shape was drawn
  if (Math.abs(along.x) < 0.2 ? along.y > 0 : along.x < 0) along = { x: -along.x, y: -along.y };
  const over = { x: -along.y, y: along.x };
  return all.map((i) => {
    const at = plus(spot.from, along, (i - (count - 1) / 2) * 6 + (sign === "/" && beside ? 20 : 0));
    if (sign === "=") return [plus(at, over, 7), plus(at, over, -7)];
    const back = plus(at, along, -4);
    return [plus(back, over, 6), plus(at, along, 4), plus(back, over, -6)];
  });
}

/** The left upper corner of a text of this size. */
export function textPlace({ from, way, off }: Pick<LabelSpot, "from" | "way" | "off">, width: number, height: number): Point {
  const c = plus(from, way, off + (Math.abs(way.x) * width) / 2 + (Math.abs(way.y) * height) / 2);
  return { x: c.x - width / 2, y: c.y - height / 2 };
}

/** The mark of an angle: a part of a circle, or a small square for 90. */
export function angleMark({ from, arc }: Pick<LabelSpot, "from" | "arc">, right: boolean): Point[] {
  const { u, w, r } = arc!;
  if (right) {
    const s = Math.min(16, r * 0.7);
    return [plus(from, u, s), plus(plus(from, u, s), w, s), plus(from, w, s)];
  }
  const [start, end] = [Math.atan2(u.y, u.x), Math.atan2(w.y, w.x)];
  const sweep = Math.atan2(Math.sin(end - start), Math.cos(end - start));
  return Array.from({ length: 13 }, (_, i) => start + (sweep * i) / 12).map((t) => ({ x: from.x + r * Math.cos(t), y: from.y + r * Math.sin(t) }));
}

/** A number in an angle is in degrees. */
export const written = (kind: LabelSpot["kind"], text: string) => (kind === "angle" && /^\d+([.,]\d+)?$/.test(text.trim()) ? `${text.trim()}°` : text.trim());
export const isRight = (text: string) => text === "90°";

/** The first letter that isn't on the shape yet. */
export function nextLetter(used: readonly string[]): string {
  for (let i = 0; ; i++) {
    const letter = String.fromCharCode(65 + (i % 26)) + (i < 26 ? "" : String(Math.floor(i / 26)));
    if (!used.includes(letter)) return letter;
  }
}
