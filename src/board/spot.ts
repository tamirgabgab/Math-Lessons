import type { Join, Point } from "./placement";

/** `middle`: the item is held by its middle, as when it's dragged. `join`: it goes on from this line. */
export interface Spot extends Point { middle?: boolean; join?: Join }

/**
 * A place that was chosen on the board, with the right button or by dragging something there. The first item that is added goes there, exactly,
 * and the ones after it find their place as always. Kept by the canvas, so another page doesn't know about it.
 */
const waiting = new WeakMap<object, { at: Spot; used: () => void }>();

export function setSpot(api: object, at: Spot | null, used: () => void = () => {}) {
  if (at) waiting.set(api, { at, used });
  else waiting.delete(api);
}
/** The place that waits, without using it. */
export const waitingSpot = (api: object): Spot | null => waiting.get(api)?.at ?? null;
export function takeSpot(api: object): Spot | null {
  const spot = waiting.get(api);
  if (!spot) return null;
  waiting.delete(api);
  spot.used();
  return spot.at;
}

/** How far above the point a line starts, so that it's written at the height of the click. */
export const LINE = 20;
/** Corner of an item that is written there: an equation goes on from the point to the right, and Hebrew to the left. */
export const cornerAt = ({ x, y }: Point, width: number, height: number, align: "left" | "right" = "left"): Point => ({ x: align === "right" ? x - width : x, y: y - Math.min(LINE, height / 2) });

/** The first character of what is written on an empty place: a letter in English, a digit or a sign begins an equation, and anything else a paragraph. */
export const startsEquation = (key: string) => /^[^\s\u0590-\u05ff"'.,:;?!]$/.test(key);
