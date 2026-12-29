import { overlaps, type Box } from "./placement";
import { bottom, isUnder, roomOver } from "./space";

/** The size of a graph or a simulation in one click, and what is under it that makes room. Pure geometry. */

export type EmbedSize = "small" | "half" | "wide";
/** The side of the item that stays in its place. */
interface Side { left: boolean; x: number }
/** What a click did: how far the page went down, the box that came out, and the side that stayed. */
export interface Resized { by: number; box: Box; side: Side }
/** The click that made this box. null: it was moved or stretched by hand since. */
export const clickOf = (was: Box, last?: Resized): Resized | null =>
  last && (["x", "y", "width", "height"] as const).every((k) => Math.abs(last.box[k] - was[k]) < 1) ? last : null;

/** How wide it's going to be, in a view of this width. */
export const widthOf = (size: EmbedSize, view: number, least: number) => Math.min(view, Math.max(least, view * { small: 0.32, half: 0.5, wide: 1 }[size]));

/** The side nearer to the end of the view, and on a tie the right one, where Hebrew begins. An item that filled the view goes back to the side that it had. */
export function sideOf(was: Box, view: Box, last: Resized | null): Side {
  if (last) return last.side;
  const end = was.x + was.width;
  return was.x - view.x < view.x + view.width - end - 1 ? { left: true, x: was.x } : { left: false, x: end };
}

/** The new box. Its top stays, and one of its sides, as long as it's all in the view. */
export function sized(was: Box, view: Box, side: Side, width: number, height: number): Box {
  const x = side.left ? side.x : side.x - width;
  return { x: Math.max(view.x, Math.min(view.x + view.width - width, x)), y: was.y, width, height };
}

/**
 * How far each item goes when the box changes from `was` to `now`. First the page comes back up to where it was before the box pushed it,
 * and then what `now` covers goes down with everything that is under it, so the order of the page stays.
 */
export function makeRoom<K>(items: ReadonlyMap<K, Box>, was: Box, now: Box, gap: number, last: Resized | null): { moves: Map<K, number>; by: number } {
  const free = [...items].filter(([, b]) => !overlaps(b, was)); // the rest was put on the box on purpose
  const back = new Set(last ? free.filter(([, b]) => isUnder(b, bottom(was))).map(([key]) => key) : []);
  const up = last ? Math.min(last.by, roomOver(items, back)) : 0;
  const places = free.map(([key, b]) => {
    const dy = back.has(key) ? -up : 0;
    return { key, dy, b: { ...b, y: b.y + dy } };
  });
  const covered = places.filter(({ b }) => overlaps(b, now));
  const top = Math.min(...covered.map(({ b }) => b.y));
  const by = covered.length ? bottom(now) + gap - top : 0;
  const goes = (p: (typeof places)[number]) => covered.includes(p) || isUnder(p.b, Math.max(top, now.y));
  return { moves: new Map(places.map((p) => [p.key, p.dy + (goes(p) ? by : 0)] as const).filter(([, dy]) => dy)), by };
}
