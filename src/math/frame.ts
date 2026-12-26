import type { FrameStyle } from "../settings";

/** The frame of a final answer, drawn around the picture of an equation. It isn't in the LaTeX, so the tools read the equation as it is. Pure. */

interface Picture { svg: string; width: number; height: number }
/** The room that a frame adds on each side, at scale 1. */
export interface Room { left: number; right: number; top: number; bottom: number }

export function roomOf(style: FrameStyle | undefined, fontSize: number): Room {
  if (!style) return { left: 0, right: 0, top: 0, bottom: 0 };
  if (style === "double") return { left: 0, right: 0, top: 0, bottom: fontSize * 0.42 };
  const [side, over] = [fontSize * 0.5, fontSize * 0.36];
  return { left: side, right: side, top: over, bottom: over };
}

/**
 * `from` and `to` are where the equation itself begins and ends in the picture: a number before it and an operation after it stay out of the frame.
 * There is a space beside them already, so the picture grows only on a side without them.
 */
export function framed<P extends Picture>(picture: P, style: FrameStyle, { fontSize, color, from, to, scale }: { fontSize: number; color: string; from: number; to: number; scale: number }): P & { shift: number } {
  const room = roomOf(style, fontSize);
  const shift = from > 0 ? 0 : room.left;
  const width = picture.width + shift + (to < picture.width - 0.5 ? 0 : room.right);
  const height = picture.height + room.top + room.bottom;
  const n = (x: number) => (x * scale).toFixed(2);
  const [left, right] = [shift + from - room.left, shift + to + room.right];
  const thick = Math.max(1.2, fontSize * 0.055);
  const line = (y: number) => `<path d="M${n(left)} ${n(y)}H${n(right)}" stroke="${color}" stroke-width="${n(thick)}"/>`;
  const under = room.top + picture.height;
  const drawing = style === "double"
    ? line(under + fontSize * 0.14) + line(under + fontSize * 0.29)
    : `<rect x="${n(left + thick / 2)}" y="${n(thick / 2)}" width="${n(right - left - thick)}" height="${n(height - thick)}" rx="${n(style === "color" ? fontSize * 0.25 : 0)}" fill="${style === "color" ? "#ebfbee" : "none"}" stroke="${style === "color" ? "#2f9e44" : color}" stroke-width="${n(style === "color" ? thick * 1.3 : thick)}"/>`;
  const inside = picture.svg.replace("<svg ", `<svg x="${n(shift)}" y="${n(room.top)}" `);
  return { ...picture, width, height, shift, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">${drawing}${inside}</svg>` };
}
