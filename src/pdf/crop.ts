/** A rectangle on a page, as fractions of its width and height (0–1), so it survives resizing. */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function cropBetween(a: { x: number; y: number }, b: { x: number; y: number }): Crop {
  const [x1, x2] = [clamp(Math.min(a.x, b.x)), clamp(Math.max(a.x, b.x))];
  const [y1, y2] = [clamp(Math.min(a.y, b.y)), clamp(Math.max(a.y, b.y))];
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** A click without dragging isn't a selection. */
export const isRealCrop = (c: Crop | null): c is Crop => c !== null && c.w > 0.02 && c.h > 0.008;

export const WHOLE_PAGE: Crop = { x: 0, y: 0, w: 1, h: 1 };

/** Board units per PDF point: 11pt exam text becomes about as large as the board's own text. */
const BOARD_SCALE = 1.6;
const MAX_WIDTH = 1000;

/** Size on the board of a part of a page (page size in points). */
export function boardSize(page: { width: number; height: number }, crop: Crop): { width: number; height: number } {
  const width = page.width * crop.w;
  const scale = Math.min(BOARD_SCALE, MAX_WIDTH / width);
  return { width: width * scale, height: page.height * crop.h * scale };
}
