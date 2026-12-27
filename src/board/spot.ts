import type { Point } from "./placement";

/**
 * A place that was chosen on the board with the right button. The first item that is added goes there, exactly,
 * and the ones after it find their place as always. Kept by the canvas, so another page doesn't know about it.
 */
const waiting = new WeakMap<object, { at: Point; used: () => void }>();

export function setSpot(api: object, at: Point | null, used: () => void = () => {}) {
  if (at) waiting.set(api, { at, used });
  else waiting.delete(api);
}
export function takeSpot(api: object): Point | null {
  const spot = waiting.get(api);
  if (!spot) return null;
  waiting.delete(api);
  spot.used();
  return spot.at;
}

/** How far above the point a line starts, so that it's written at the height of the click. */
const LINE = 20;
/** Corner of an item that is written there: an equation goes on from the point to the right, and Hebrew to the left. */
export const cornerAt = ({ x, y }: Point, width: number, height: number, align: "left" | "right" = "left"): Point => ({ x: align === "right" ? x - width : x, y: y - Math.min(LINE, height / 2) });
