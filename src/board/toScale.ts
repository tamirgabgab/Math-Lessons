import { readNumber } from "../draw/nice";
import { cornersOf, isClosed, measured, middle, type Labels } from "./labels";
import type { Point } from "./placement";

/** A drawn polygon that gets the sizes that are written on it. What isn't written changes as little as it can. Pure. */

/** What the shape itself promises: a rectangle has right angles, and a diamond equal sides. */
export type Promised = "rectangle" | "diamond" | null;
/** A difference that is zero when it holds, and how far from zero it may be when what is written was rounded. */
interface Rule { of: (line: Point[], unit: number) => number; slack: number }

const long = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
function turn(a: Point, p: Point, b: Point): number {
  const [ux, uy, wx, wy] = [a.x - p.x, a.y - p.y, b.x - p.x, b.y - p.y];
  return Math.atan2(Math.abs(ux * wy - uy * wx), ux * wx + uy * wy);
}
const area = (line: readonly Point[]) => line.slice(1).reduce((s, p, i) => s + line[i].x * p.y - p.x * line[i].y, 0) / 2;
const round = (line: readonly Point[]) => line.slice(1).reduce((s, p, i) => s + long(line[i], p), 0);
/** One letter on two sides means that they are equal. */
const isLetter = (text: string) => /^[a-zα-ω]$/.test(text);
const UNITS: Record<string, number> = { מ: 1, m: 1, סמ: 0.01, cm: 0.01, ממ: 0.001, mm: 0.001, קמ: 1000, km: 1000 };
const UNIT = /\s*([סמק]["״]?מ|מ['׳]?|[ckm]?m)$/;
const unitOf = (text: string) => UNIT.exec(text)?.[1].replace(/["״'׳]/g, "") ?? "";
const numberOf = (text: string) => readNumber(text.replace(UNIT, ""));
/** Half of the last digit that is written after the point. A whole length is exact, and an angle such as 53° may be rounded. */
const rounding = (text: string, whole = 0) => { const digits = /[.](\d+)/.exec(text)?.[1].length; return digits ? 0.5 * 10 ** -digits : whole; };

export const NOTHING = "כותבים קודם מידות על הצלעות או על הזוויות, למשל 5 או 60, ואז הציור מסתדר לפיהן";
const AGAINST = "המידות סותרות זו את זו, ואין צורה כזאת";

/** Everything that must hold, as differences that are zero when it does. */
function rulesOf(line: readonly Point[], labels: Labels, shape: Promised): Rule[] {
  const rules: Rule[] = [];
  const exact = (of: Rule["of"]) => rules.push({ of, slack: 1e-5 });
  const units = new Set([...labels].filter(([key, text]) => !/^[=/]/.test(key) && measured(line, key) && !measured(line, key)!.p && numberOf(text) !== null).map(([, text]) => unitOf(text)));
  if (units.size > 1 && units.has("")) throw new Error("חלק מהאורכים כתובים עם יחידה וחלק בלי. כותבים את כולם באותה צורה");
  const at = (now: Point[], key: string) => measured(now, key)!;
  const length = (now: Point[], key: string) => { const { a, b } = at(now, key); return Math.log(long(a, b) || 1e-9); };
  const angle = (now: Point[], key: string) => { const { a, b, p } = at(now, key); return turn(a, p!, b); };
  /** The places that are equal, by the mark or by the letter that they share. */
  const equal = new Map<string, string[]>();
  const join = (group: string, key: string) => equal.set(group, [...(equal.get(group) ?? []), key]);
  for (const [key, text] of labels) {
    const sign = /^[=/]/.exec(key)?.[0] ?? "";
    const place = key.slice(sign.length);
    const what = measured(line, place);
    if (!what) continue;
    const kind = what.p ? "a" : "s";
    if (sign) join(`${sign}${kind}${text}`, place);
    else if (isLetter(text)) join(`${kind}${text}`, place);
    else {
      const v = numberOf(text);
      if (v === null) continue;
      if (v <= 0 || (what.p && v >= 180)) throw new Error(what.p ? "זווית צריכה להיות בין 0 ל-180" : "אורך צריך להיות חיובי");
      const long = units.size > 1 ? v * UNITS[unitOf(text)] : v;
      rules.push(what.p ? { of: (now) => angle(now, place) - (v * Math.PI) / 180, slack: (rounding(text, 0.5) * Math.PI) / 180 } : { of: (now, unit) => length(now, place) - Math.log(long) - unit, slack: Math.max(1e-5, rounding(text) / v) });
    }
  }
  for (const [group, [first, ...others]] of equal) for (const other of others) {
    exact(group.startsWith("/") ? (now) => { const [p, q] = [at(now, first), at(now, other)]; return ((p.b.x - p.a.x) * (q.b.y - q.a.y) - (p.b.y - p.a.y) * (q.b.x - q.a.x)) / (long(p.a, p.b) * long(q.a, q.b) || 1); }
      : /^=?a/.test(group) ? (now) => angle(now, first) - angle(now, other) : (now) => length(now, first) - length(now, other));
  }
  if (!rules.length) throw new Error(NOTHING);
  if (shape === "rectangle") for (const i of [0, 1, 2]) exact((now) => angle(now, `a${i}`) - Math.PI / 2);
  if (shape === "diamond") for (const i of [1, 2, 3]) exact((now) => length(now, "s0") - length(now, `s${i}`));
  return rules;
}

/** (JJᵀ + μ)y = r by elimination. */
function solved(M: number[][], r: readonly number[]): number[] {
  const n = r.length;
  const rows = M.map((row, i) => [...row, r[i]]);
  for (let c = 0; c < n; c++) {
    const best = rows.slice(c).reduce((b, row, i) => (Math.abs(row[c]) > Math.abs(rows[b][c]) ? c + i : b), c);
    [rows[c], rows[best]] = [rows[best], rows[c]];
    for (let i = 0; i < n; i++) if (i !== c) { const k = rows[i][c] / rows[c][c]; if (k) rows[i] = rows[i].map((v, j) => v - k * rows[c][j]); }
  }
  return rows.map((row, i) => row[n] / row[i]);
}

const size = (r: readonly number[]) => r.reduce((s, x) => s + x * x, 0);
/** The nearest zero of the rules, by the shortest steps (Levenberg–Marquardt), or the place where they are closest to it. null: that isn't good enough. The last number is the unit. */
function nearest(start: readonly number[], f: (v: readonly number[]) => number[], enough = (r: readonly number[]) => size(r) < 1e-14): number[] | null {
  let v = [...start];
  let r = f(v);
  let mu = 1e-3;
  for (let step = 0; step < 300 && size(r) > 1e-22; step++) {
    const columns = v.map((_, j) => { const [p, q] = [1e-6, -1e-6].map((h) => f(v.map((x, i) => (i === j ? x + h : x)))); return p.map((x, i) => (x - q[i]) / 2e-6); });
    const M = r.map((_, i) => r.map((_, k) => columns.reduce((s, c) => s + c[i] * c[k], 0) + (i === k ? mu : 0)));
    const y = solved(M, r);
    const next = v.map((x, j) => x - columns[j].reduce((s, d, i) => s + d * y[i], 0));
    const then = f(next);
    if (size(then) < size(r)) { v = next; r = then; mu = Math.max(1e-12, mu / 6); } else if ((mu *= 8) > 1e6) break;
  }
  return enough(r) ? v : null;
}

/** Two sides that aren't neighbours cross. */
function crossed(line: readonly Point[]): boolean {
  const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const n = line.length - 1;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1 && isClosed(line)) continue;
    const [a, b, c, d] = [line[i], line[i + 1], line[j], line[j + 1]];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}

/** Why there is no such shape, when it can be said shortly. */
function reason(line: readonly Point[], labels: Labels): string {
  const n = cornersOf(line).length;
  if (!isClosed(line)) return AGAINST;
  /** On the side, or on its dimension line. */
  const on = (key: string) => labels.get(key) ?? labels.get(`-${key}`) ?? "";
  const read = (kind: string) => Array.from({ length: n }, (_, i) => numberOf(on(`${kind}${i}`)));
  const [angles, sides] = [read("a"), read("s")];
  const sum = angles.reduce<number>((s, a) => s + (a ?? 0), 0);
  const whole = (n - 2) * 180;
  if (angles.every((a) => a !== null) ? Math.abs(sum - whole) > 1e-6 : sum >= whole) return `${AGAINST}: סכום הזוויות צריך להיות ${whole}°, והכתובות הן ${Number(sum.toFixed(2))}°`;
  const most = Math.max(...sides.map((s) => s ?? 0));
  if (sides.every((s, i) => s !== null && unitOf(on(`s${i}`)) === unitOf(on("s0"))) && 2 * most >= sides.reduce<number>((s, x) => s + x!, 0)) return `${AGAINST}: צלע אחת ארוכה כמו כל האחרות יחד, או יותר`;
  return AGAINST;
}

/** The same drawing by the sizes on it: in its place, about as big as it was, and its base stays as it leaned. Throws a message for the teacher. */
export function toScale(line: readonly Point[], labels: Labels, shape: Promised = null): Point[] {
  const corners = cornersOf(line);
  const closed = isClosed(line);
  const big = round(line);
  const mid = middle(corners);
  // the perimeter is 1 in the numbers, and 1000 in the line: closer than 1 the ends of a line count as one corner
  const asLine = (v: readonly number[]) => { const out = corners.map((_, i) => ({ x: 1000 * v[2 * i], y: 1000 * v[2 * i + 1] })); return closed ? [...out, { ...out[0] }] : out; };
  const start = corners.flatMap((p) => [(p.x - mid.x) / big, (p.y - mid.y) / big]);
  const rules = rulesOf(line, labels, shape);
  const f = (v: readonly number[]) => { const now = asLine(v); return rules.map((rule) => rule.of(now, v[v.length - 1])); };
  // a unit that fits the sizes that are there, so that the first step isn't about it
  const guess = f([...start, 0]).filter((_, i) => f([...start, 1])[i] !== f([...start, 0])[i]);
  const unit = guess.length ? guess.reduce((s, x) => s + x, 0) / guess.length : 0;
  const good = (v: number[] | null): v is number[] => {
    if (!v) return false;
    const now = asLine(v);
    const sides = now.slice(1).map((p, i) => long(now[i], p));
    return Math.min(...sides) > 3e-3 * Math.max(...sides) && !crossed(now) && (!closed || area(now) * area(line) > 0);
  };
  const cost = (v: readonly number[]) => size(start.map((x, i) => x - v[i]));
  const search = (find: (from: readonly number[]) => number[] | null): number[] | null => {
    const near = find([...start, unit]);
    if (good(near)) return near;
    // far from what was drawn: a few other beginnings, always the same ones
    const tries = Array.from({ length: 40 }, (_, k) => find([...start.map((x, i) => x + 0.12 * (1 + k / 12) * Math.sin(12.9898 * (k + 1) + 78.233 * (i + 1))), unit])).filter(good);
    return tries.length ? tries.reduce((a, b) => (cost(b) < cost(a) ? b : a)) : null;
  };
  // 3, 4, 5 and 53.13°: they don't fit exactly, but each of them does when it's rounded as it was written
  const rounded = () => search((from) => nearest(from, (v) => f(v).map((x, i) => x / rules[i].slack), (r) => r.every((x) => Math.abs(x) <= 1)));
  const angles = corners.map((_, i) => labels.get(`a${i}`) ?? "");
  const sure = closed && angles.every((a) => numberOf(a) !== null) && Math.abs(angles.reduce((s, a) => s + numberOf(a)!, 0) - (corners.length - 2) * 180) > angles.reduce((s, a) => s + rounding(a), 1e-6);
  const best = search((from) => nearest(from, f)) ?? (sure ? null : rounded());
  if (!best) throw new Error(reason(line, labels));
  const now = asLine(best);
  // the longest side that was level or upright stays so, and otherwise the longest one keeps its direction
  const lean = (i: number) => { const [a, b] = [line[i], line[i + 1]]; return Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) / (long(a, b) || 1); };
  const sides = line.slice(1).map((_, i) => i);
  const straight = sides.filter((i) => lean(i) < 0.02);
  const base = (straight.length ? straight : sides).reduce((a, b) => (long(line[b], line[b + 1]) > long(line[a], line[a + 1]) ? b : a));
  const direction = (l: readonly Point[]) => Math.atan2(l[base + 1].y - l[base].y, l[base + 1].x - l[base].x);
  const by = direction(line) - direction(now);
  const k = big / round(now);
  const c = middle(cornersOf(now));
  return now.map(({ x, y }) => ({ x: mid.x + k * ((x - c.x) * Math.cos(by) - (y - c.y) * Math.sin(by)), y: mid.y + k * ((x - c.x) * Math.sin(by) + (y - c.y) * Math.cos(by)) }));
}
