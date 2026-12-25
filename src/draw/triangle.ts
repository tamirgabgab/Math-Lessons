import type { Skeleton } from "../probability/shapes";
import { angleMark, centroid, polygon, rightAngle, sideLabel, vertexLabel, type P } from "./figures";
import { nice } from "./nice";

/** Sides a, b, c and the angles opposite to them, in degrees. */
export interface Triangle {
  a: number;
  b: number;
  c: number;
  A: number;
  B: number;
  C: number;
}
export type Part = keyof Triangle;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const clamp = (x: number) => Math.min(1, Math.max(-1, x));
const SIDES = ["a", "b", "c"] as const;
const ANGLES = ["A", "B", "C"] as const;

const angle = (opposite: number, x: number, y: number) => deg(Math.acos(clamp((x * x + y * y - opposite * opposite) / (2 * x * y))));

/** Solves a triangle from exactly three given parts. Two results mean the data fits two triangles. */
export function solveTriangle(given: Partial<Triangle>): Triangle[] {
  const known = Object.keys(given) as Part[];
  if (known.length !== 3) throw new Error("צריך למלא בדיוק שלושה נתונים");
  if (Object.values(given).some((v) => !(v > 0))) throw new Error("כל הנתונים צריכים להיות חיוביים");
  const sides = SIDES.filter((s) => given[s] !== undefined);
  const angles = ANGLES.filter((s) => given[s] !== undefined);
  if (sides.length === 0) throw new Error("שלוש זוויות קובעות רק צורה, לא גודל. צריך לפחות צלע אחת");
  if (angles.reduce((s, x) => s + given[x]!, 0) >= 180) throw new Error("סכום הזוויות קטן מ-180° בכל משולש");
  const opposite = (s: Part) => (SIDES as readonly string[]).includes(s) ? (s.toUpperCase() as Part) : (s.toLowerCase() as Part);

  const fromSides = (a: number, b: number, c: number): Triangle => {
    if (a + b <= c || a + c <= b || b + c <= a) throw new Error("אין משולש כזה: סכום שתי צלעות צריך להיות גדול מהשלישית");
    return { a, b, c, A: angle(a, b, c), B: angle(b, a, c), C: angle(c, a, b) };
  };

  if (sides.length === 3) return [fromSides(given.a!, given.b!, given.c!)];

  if (sides.length === 1) {
    const [x, y] = angles;
    const all = { ...given } as Triangle;
    const third = ANGLES.find((k) => k !== x && k !== y)!;
    all[third] = 180 - given[x]! - given[y]!;
    const ratio = given[sides[0]]! / Math.sin(rad(all[opposite(sides[0])]));
    for (const s of SIDES) all[s] = ratio * Math.sin(rad(all[opposite(s)]));
    return [all];
  }

  // two sides and an angle
  const [s1, s2] = sides;
  const ang = angles[0];
  const rest = SIDES.find((s) => s !== s1 && s !== s2)!;
  if (opposite(rest) === ang) {
    const x = given[s1]!;
    const y = given[s2]!;
    const z = Math.sqrt(x * x + y * y - 2 * x * y * Math.cos(rad(given[ang]!)));
    const all = { ...given, [rest]: z } as Triangle;
    return [fromSides(all.a, all.b, all.c)];
  }
  // the angle is opposite one of the given sides: none, one or two triangles
  const facing = opposite(ang) as (typeof SIDES)[number];
  const other = facing === s1 ? s2 : s1;
  const sine = (given[other]! * Math.sin(rad(given[ang]!))) / given[facing]!;
  if (sine > 1 + 1e-9) throw new Error("אין משולש כזה: הצלע שמול הזווית קצרה מדי");
  const first = deg(Math.asin(clamp(sine)));
  const options = Math.abs(first - 90) < 1e-4 ? [90] : [first, 180 - first];
  const out = options
    .filter((t) => t + given[ang]! < 180 - 1e-9)
    .map((t) => {
      const all = { ...given, [opposite(other)]: t } as Triangle;
      all[opposite(rest)] = 180 - t - given[ang]!;
      all[rest] = (given[facing]! / Math.sin(rad(given[ang]!))) * Math.sin(rad(all[opposite(rest)]));
      return all;
    });
  return out;
}

export function triangleFacts(t: Triangle) {
  const area = 0.5 * t.a * t.b * Math.sin(rad(t.C));
  return { area, R: t.a / (2 * Math.sin(rad(t.A))), r: (2 * area) / (t.a + t.b + t.c), perimeter: t.a + t.b + t.c };
}

const angleText = (d: number) => `${Number(d.toFixed(2))}°`;

/** The triangle to scale, with BC at the bottom. `show` decides which values are written. */
export function buildTriangle(t: Triangle, names: string[], show: (part: Part) => boolean): Skeleton[] {
  const k = 300 / Math.max(t.a, t.b, t.c);
  const B: P = [0, 0];
  const C: P = [t.a * k, 0];
  const A: P = [t.c * k * Math.cos(rad(t.B)), -t.c * k * Math.sin(rad(t.B))];
  const m = centroid([A, B, C]);
  const mark = (v: P, x: P, y: P, d: number, part: Part) =>
    Math.abs(d - 90) < 1e-6 ? [rightAngle(v, x, y)] : show(part) ? angleMark(v, x, y, { label: angleText(d), r: 24 }) : [];
  return [
    polygon([A, B, C]),
    ...[A, B, C].map((p, i) => vertexLabel(p, names[i], m)),
    ...mark(A, B, C, t.A, "A"),
    ...mark(B, A, C, t.B, "B"),
    ...mark(C, A, B, t.C, "C"),
    ...([["a", B, C], ["b", A, C], ["c", A, B]] as const).filter(([s]) => show(s)).map(([s, p, q]) => sideLabel(p, q, nice(t[s], 2).text, m)),
  ];
}
