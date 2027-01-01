import { readParts, rowAt, withoutColors, write, type Range } from "../math/parts";
import { angleTo, dist, turn } from "../instruments/geometry";
import { outline, wider } from "./ink";
import { angleMark, measured, spotsOf } from "./labels";
import { toSegment } from "./straighten";
import type { Point } from "./placement";

/** What connects a part of an equation to a place of a drawing. Kept in `bonds` of the equation's customData. Pure. */

export interface Place { /** The id of the drawing. */ shape: string; /** `s0`, `v0`, `a0` or `h0.1s`, as in `labels.ts`. "" is all of it. */ key: string }
export interface Part { /** Which equation of a paragraph. */ formula: number; range: Range; /** What was there, because the equation can be changed later. */ tex: string }
export interface Bond extends Place, Part { color: string }
/** A drawing: its line, and what is written on it. `whole`: a circle or a curve, which has no sides. */
export interface Shape { id: string; line: readonly Point[]; labels: readonly string[]; whole: boolean }

/** Colours that are clear on a light and on a dark board. */
const COLORS = ["#e8590c", "#1c7ed6", "#2f9e44", "#ae3ec9", "#e03131", "#0c8599"];

export const bondsOf = (el: { customData?: Record<string, unknown> } | undefined) => (el?.customData?.bonds as Bond[] | undefined) ?? [];
export const texOf = (latex: string, { path, from, to }: Range) => withoutColors(write(rowAt(readParts(latex), path), undefined, [], from, to));
/** Is the part still what it was? */
export function isSame({ formula, range, tex }: Bond, formulas: readonly string[]): boolean {
  try {
    return texOf(formulas[formula], range) === tex;
  } catch {
    return false;
  }
}
const sameRange = (a: Range, b: Range) => a.from === b.from && a.to === b.to && a.path.join() === b.path.join();
export const samePlace = (a: Place, b: Place) => a.shape === b.shape && a.key === b.key;

export const samePart = (a: Part, b: Part) => a.formula === b.formula && sameRange(a.range, b.range);

/** Connects a part to the first of the places that are under the mouse. Another click goes on to the next place, and after the last one it separates them. What is connected to either end has the same colour. */
export function toggled(bonds: readonly Bond[], part: Part, places: readonly Place[]): Bond[] {
  const now = places.findIndex((p) => bonds.some((b) => samePart(b, part) && samePlace(b, p)));
  const rest = now < 0 ? [...bonds] : bonds.filter((b) => !(samePart(b, part) && samePlace(b, places[now])));
  const next = places[now + 1];
  if (!next) return rest;
  const color = bonds.find((b) => samePart(b, part) || samePlace(b, next))?.color ?? COLORS.find((c) => !bonds.some((b) => b.color === c)) ?? COLORS[bonds.length % COLORS.length];
  return [...rest, { ...part, ...next, color }];
}
/** Without everything that this part is connected to. */
export const apart = (bonds: readonly Bond[], part: Part) => bonds.filter((b) => !samePart(b, part));

/** The line that marks a place. null when the drawing doesn't have it any more. */
export function lineAt({ line, labels, whole }: Shape, key: string): readonly Point[] | null {
  if (whole || !key) return key ? null : line;
  const spot = spotsOf(line, labels).find((s) => s.key === key);
  if (!spot) return null;
  if (spot.kind === "corner") return outline("ellipse", wider({ ...spot.dot, width: 0, height: 0 }, 7));
  if (spot.kind === "angle") return [spot.from, ...angleMark(spot, false), spot.from];
  const side = measured(line, key);
  return side && [side.a, side.b];
}

/** The angle from p–a to p–b, in degrees. */
const angle = (p: Point, a: Point, b: Point) => turn(angleTo(p, b) - angleTo(p, a));
/** Is one of these sides a part of the other? */
function on({ line }: Shape, one: string, other: string): boolean {
  const [x, y] = [measured(line, one), measured(line, other)];
  const within = (a: typeof x, b: typeof x) => Boolean(a && b) && [a!.a, a!.b].every((q) => toSegment(q, b!.a, b!.b) < 1);
  return within(x, y) || within(y, x);
}

/** The place under the mouse: a corner before a side, and a side before the angle beside it. A side that a height divides is followed by its part, and so is an angle. */
export function placesAt(p: Point, shapes: readonly Shape[], reach: number): Place[] {
  let best: Place | null = null;
  let least = 3 * reach;
  const offer = (place: Place, far: number) => void (far <= least && (best = place) && (least = far));
  for (const shape of shapes) {
    const { id, line, labels, whole } = shape;
    if (whole) {
      const far = Math.min(...line.slice(1).map((b, i) => toSegment(p, line[i], b)));
      if (far <= reach) offer({ shape: id, key: "" }, reach + far);
      continue;
    }
    for (const spot of spotsOf(line, labels)) {
      const place = { shape: id, key: spot.key };
      if (spot.kind === "corner") {
        const far = dist(p, spot.dot);
        if (far <= reach) offer(place, far / 2);
      } else if (spot.kind === "side") {
        const side = measured(line, spot.key);
        const far = side ? toSegment(p, side.a, side.b) : Infinity;
        if (far <= reach * 0.8) offer(place, reach + far);
      } else {
        const { u, w, r } = spot.arc!;
        const [x, y] = [p.x - spot.from.x, p.y - spot.from.y];
        // p = s·u + t·w with s and t positive is between the two sides
        const det = u.x * w.y - u.y * w.x;
        const [s, t] = [(x * w.y - y * w.x) / det, (u.x * y - u.y * x) / det];
        const far = Math.hypot(x, y);
        if (s > 0 && t > 0 && far < r + reach) offer(place, 2 * reach + (far / (r + reach)) * reach);
      }
    }
  }
  const found = best as Place | null;
  const shape = shapes.find((s) => s.id === found?.shape);
  if (!found || !shape || shape.whole) return found ? [found] : [];
  // what else is here: a side on the same line, or an angle of the same corner. The biggest is first
  const spots = spotsOf(shape.line, shape.labels);
  const mine = spots.find((s) => s.key === found.key)!;
  const size = (key: string) => {
    const m = measured(shape.line, key);
    return !m ? 0 : m.p ? Math.abs(angle(m.p, m.a, m.b)) : dist(m.a, m.b);
  };
  const here = (key: string) => {
    const m = measured(shape.line, key);
    if (!m) return key === found.key;
    if (!m.p) return toSegment(p, m.a, m.b) <= reach * 0.8 && on(shape, key, found.key);
    const [whole, at] = [angle(m.p, m.a, m.b), angle(m.p, m.a, p)];
    return dist(m.p, mine.from) < 1 && at * whole > 0 && Math.abs(at) < Math.abs(whole);
  };
  return spots.filter((s) => s.kind === mine.kind && (s === mine || here(s.key))).sort((a, b) => size(b.key) - size(a.key)).map((s) => ({ shape: shape.id, key: s.key }));
}
