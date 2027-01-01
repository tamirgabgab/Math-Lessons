import { loadSetting, type PenLine } from "../settings";
import { along } from "./ink";
import type { Point } from "./placement";

export const LINE_NAMES: Record<PenLine, string> = { solid: "רציף", dashed: "מקווקו", arrow: "חץ בסוף" };

export interface Pen { color: string; width: number; line: PenLine }

/** The pens of the pen bar. One without a width of its own (0) has the general one. */
export const pens = (): Pen[] => {
  const [widths, lines, general] = [loadSetting("penWidths"), loadSetting("penLines"), loadSetting("penWidth")];
  return loadSetting("penColors").map((color, i) => ({ color, width: widths[i] || general, line: lines[i] }));
};

/** The line of the pen that was taken last. Two pens may differ only in it, and the canvas knows only the colour and the width. */
let taken: PenLine = "solid";
export const takeLine = (line: PenLine) => void (taken = line);

/** Which pen writes like this: two pens may have the same colour. −1 for a colour that isn't in the bar. */
export const penAt = (list: readonly Pen[], color: string, width: number, line = taken): number => {
  const same = (p: Pen) => p.color === color && p.width === width;
  const fits = [(p: Pen) => same(p) && p.line === line, same, (p: Pen) => p.color === color];
  return fits.map((f) => list.findIndex(f)).find((i) => i >= 0) ?? -1;
};
/** How the pen that is in the hand draws. */
export const penLine = (color: string, width: number): PenLine => {
  const list = pens();
  return list[penAt(list, color, width)]?.line ?? "solid";
};
/** The width that a colour is written with. */
export const widthOf = (color: string, width: number): number => {
  const list = pens();
  return list[penAt(list, color, width)]?.width ?? loadSetting("penWidth");
};
/** The dot of a pen in the bar shows its width too. */
export const dotSize = (width: number) => Math.min(26, 10 + 4 * width);

const STEP = 6;
/** The head of an arrow is drawn along its last part, which has to be this long for a whole one. */
const HEAD = 48;
/** The points of a smooth line for what was drawn by hand. null: only a dot. */
export function smooth(drawn: readonly Point[], line: PenLine): Point[] | null {
  const points = along(drawn, STEP);
  if (points.length < 3) return null;
  const head = line === "arrow" ? Math.min(HEAD, (points.length * STEP) / 2) / STEP : 0;
  return [...points.slice(0, points.length - Math.floor(head)), drawn[drawn.length - 1]];
}
