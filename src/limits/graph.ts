import type { Dice } from "../exercises/similar/make";

/** A random graph with holes, jumps and asymptotes, and what can be read from it. Pure. */

export const FEATURES = { hole: "חור (סליקה)", jump: "קפיצה", pole: "אסימפטוטה אנכית", smooth: "נקודה רציפה" } as const;
export type Feature = keyof typeof FEATURES;

/** Infinity, as a number that a backup of the lesson can keep. */
export const FAR = 1e6;
export interface Place { x: number; kind: Feature; left: number; right: number; /** null: not defined there. */ value: number | null }
export interface LimitGraph {
  places: Place[];
  /** The limits at −∞ and at ∞. */
  ends: [number, number];
  /** How much each piece bends between its ends. */
  bends: number[];
}
export const isFar = (v: number) => Math.abs(v) === FAR;
/** Half of the width and of the height of the picture. */
export const VIEW = { x: 9, y: 6 };
export const MOST = 4;

/** A graph with every kind that was asked for, and at least `count` places. */
export function randomGraph(d: Dice, wanted: readonly Feature[], count: number): LimitGraph {
  if (!wanted.length) throw new Error("צריך לבחור לפחות סוג אחד של נקודה");
  const kinds: Feature[] = [...wanted];
  while (kinds.length < Math.min(MOST, count)) kinds.push(d.pick(wanted));
  for (let i = kinds.length - 1; i > 0; i--) { const k = d.int(0, i); [kinds[i], kinds[k]] = [kinds[k], kinds[i]]; }
  // three units between two places leave room to read each side
  const xs: number[] = [];
  let room = 12 - 3 * (kinds.length - 1);
  for (let i = 0, x = -6; i < kinds.length; i++) { const skip = d.int(0, room); room -= skip; x += skip + (i ? 3 : 0); xs.push(x); }
  const level = () => d.int(-4, 4);
  const other = (...not: number[]) => { let y = level(); while (not.some((v) => Math.abs(v - y) < 2)) y = level(); return y; };
  const places = kinds.map((kind, i): Place => {
    const at = { x: xs[i], kind };
    const y = level();
    if (kind === "smooth") return { ...at, left: y, right: y, value: y };
    if (kind === "hole") return { ...at, left: y, right: y, value: d.pick([null, other(y)]) };
    if (kind === "jump") { const right = other(y); return { ...at, left: y, right, value: d.pick([y, right, y, right, null, other(y, right)]) }; }
    const far = () => d.pick([FAR, -FAR]);
    // usually both sides run away, and sometimes only one
    if (d.int(1, 4) > 1) return { ...at, left: far(), right: far(), value: null };
    return d.pick([{ ...at, left: y, right: far(), value: y }, { ...at, left: far(), right: y, value: y }]);
  });
  const end = (beside: number) => (d.int(1, 5) > 2 ? (isFar(beside) ? level() : other(beside)) : d.pick([FAR, -FAR]));
  const ends: [number, number] = [end(places[0].left), end(places[places.length - 1].right)];
  return { places, ends, bends: places.slice(1).map(() => d.pick([-1.2, 0, 1.2])) };
}

export interface Curve { from: number; to: number; f: (x: number) => number }
/** The pieces of the graph between its places. */
export function curvesOf({ places, ends, bends }: LimitGraph): Curve[] {
  const inner = places.slice(1).map((q, i): Curve => {
    const p = places[i];
    const [a, b, D] = [p.right, q.left, q.x - p.x];
    const [from, to] = [isFar(a) ? (isFar(b) ? 0 : b) : a, isFar(b) ? (isFar(a) ? 0 : a) : b];
    return { from: p.x, to: q.x, f: (x) => {
      const [u, w] = [x - p.x, q.x - x];
      return from + ((to - from) * u) / D + bends[i] * Math.sin((Math.PI * u) / D) + (isFar(a) ? Math.sign(a) * (1 / u - 1 / D) : 0) + (isFar(b) ? Math.sign(b) * (1 / w - 1 / D) : 0);
    } };
  });
  /** From a place to infinity, by the distance from it. */
  const outer = (start: number, end: number, room: number) => (u: number) => {
    const pole = isFar(start) ? Math.sign(start) / u : 0;
    if (!isFar(end)) return end + (isFar(start) ? pole * Math.exp(-u) : (start - end) * Math.exp(-1.6 * u));
    // out of the picture before its side
    const s = Math.sign(end);
    return isFar(start) ? pole + (s * 8 * u * u) / (0.8 * room) ** 2 : start + (s * (7.5 - s * start) * u * u) / (0.8 * room) ** 2;
  };
  const [first, last] = [places[0], places[places.length - 1]];
  const [left, right] = [outer(first.left, ends[0], VIEW.x + first.x), outer(last.right, ends[1], VIEW.x - last.x)];
  return [{ from: -VIEW.x, to: first.x, f: (x) => left(first.x - x) }, ...inner, { from: last.x, to: VIEW.x, f: (x) => right(x - last.x) }];
}

const write = (v: number) => (isFar(v) ? (v > 0 ? "∞" : "−∞") : String(v).replace("-", "−"));
export interface Reading { left: string; right: string; value: string; limit: string; continuous: string; kind: string }
/** What is read at one place. */
export function readingOf({ left, right, value }: Place): Reading {
  const same = left === right;
  const continuous = same && value === left;
  return {
    left: write(left),
    right: write(right),
    value: value === null ? "לא מוגדרת" : write(value),
    limit: same ? write(left) : "אין גבול",
    continuous: continuous ? "כן" : "לא",
    kind: continuous ? "—" : isFar(left) || isFar(right) ? "עיקרית (מין שני)" : same ? "סליקה" : "קפיצה (מין ראשון)",
  };
}
const ROWS: [keyof Reading, string][] = [["left", "גבול משמאל"], ["right", "גבול מימין"], ["value", "ערך הפונקציה"], ["limit", "הגבול"], ["continuous", "רציפה?"], ["kind", "סוג האי־רציפות"]];

/** Rows of the table, from the left as on the x-axis, with the titles at the end. `null` is a cell without a question. */
export function tableOf({ places, ends }: LimitGraph): { head: string[]; rows: (string | null)[][]; titles: string[] } {
  const readings = places.map(readingOf);
  const end = (key: keyof Reading, v: number) => (key === "limit" ? write(v) : null);
  return {
    head: ["x → −∞", ...places.map((p) => `x = ${write(p.x)}`), "x → ∞"],
    rows: ROWS.map(([key]) => [end(key, ends[0]), ...readings.map((r) => r[key]), end(key, ends[1])]),
    titles: ROWS.map(([, title]) => title),
  };
}
