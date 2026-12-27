import { loadSetting } from "../settings";

export interface Pen { color: string; width: number }

/** The pens of the pen bar. One without a width of its own (0) has the general one. */
export const pens = (): Pen[] => {
  const [widths, general] = [loadSetting("penWidths"), loadSetting("penWidth")];
  return loadSetting("penColors").map((color, i) => ({ color, width: widths[i] || general }));
};

/** Which pen writes like this: two pens may have the same colour. −1 for a colour that isn't in the bar. */
export const penAt = (list: readonly Pen[], color: string, width: number): number => {
  const exact = list.findIndex((p) => p.color === color && p.width === width);
  return exact >= 0 ? exact : list.findIndex((p) => p.color === color);
};
/** The width that a colour is written with. */
export const widthOf = (color: string, width: number): number => {
  const list = pens();
  return list[penAt(list, color, width)]?.width ?? loadSetting("penWidth");
};
/** The dot of a pen in the bar shows its width too. */
export const dotSize = (width: number) => Math.min(26, 10 + 4 * width);
