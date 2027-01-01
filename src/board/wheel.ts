import type { Point } from "./placement";

/** The wheel of tools around the mouse. Pure: places on the screen, in pixels. */

/** From the middle of the wheel to the middle of a button, and half of a button. */
export const RADIUS = 78;
const BUTTON = 24;
/** Moving less than this isn't a choice yet. */
const STILL = 14;

/** The places of the buttons around the middle, the first one on top and the others clockwise. */
export const placesAround = (count: number, radius: number): Point[] =>
  Array.from({ length: count }, (_, i) => ({ x: radius * Math.sin((2 * Math.PI * i) / count), y: -radius * Math.cos((2 * Math.PI * i) / count) }));

/** The middle of the wheel: the mouse, or as near to it as the whole wheel can be seen. */
export function middleFor(mouse: Point, size: number, width: number, height: number): Point {
  const edge = (RADIUS + BUTTON + 6) * size;
  const inside = (v: number, most: number) => Math.max(edge, Math.min(most - edge, v));
  return { x: inside(mouse.x, width), y: inside(mouse.y, height) };
}

/** The button that the mouse points at, by the direction only. null: it hasn't moved from where the wheel was opened, or it's in the middle. */
export function pointedAt(count: number, middle: Point, from: Point, mouse: Point): number | null {
  const [dx, dy] = [mouse.x - middle.x, mouse.y - middle.y];
  if (Math.hypot(mouse.x - from.x, mouse.y - from.y) < STILL || Math.hypot(dx, dy) < STILL) return null;
  return Math.round(((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * count) % count;
}
