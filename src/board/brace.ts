import type { Box } from "./placement";

/** A brace beside several items with an explanation: its picture and its place. Pure. */

export type Side = "right" | "left";
export interface Picture { svg: string; width: number; height: number }

/** Between the items and the brace, and between the brace and its text. */
export const GAP = 14;
const TEXT_GAP = 10;

/** The brace itself, open to the items. `span` is the height that it covers. */
export function bracePath(width: number, span: number, side: Side): string {
  const [half, mid] = [width / 2, span / 2];
  const bend = Math.min(span / 4, width * 0.9);
  const x = (v: number) => +(side === "right" ? v : width - v).toFixed(2);
  const y = (v: number) => +v.toFixed(2);
  return `M${x(0)} 0Q${x(half)} 0 ${x(half)} ${y(bend)}V${y(mid - bend)}Q${x(half)} ${y(mid)} ${x(width)} ${y(mid)}Q${x(half)} ${y(mid)} ${x(half)} ${y(mid + bend)}V${y(span - bend)}Q${x(half)} ${y(span)} ${x(0)} ${y(span)}`;
}

/** The brace with its text at the point, as one picture. */
export function bracePicture({ span, side, fontSize, color, text, scale }: { span: number; side: Side; fontSize: number; color: string; text: Picture | null; scale: number }): Picture {
  const thick = Math.max(1.6, fontSize * 0.09);
  const wide = Math.min(30, Math.max(11, fontSize * 0.45 + span * 0.035));
  const brace = wide + thick;
  const width = brace + (text ? TEXT_GAP + text.width : 0);
  const height = Math.max(span, text?.height ?? 0);
  const n = (v: number) => (v * scale).toFixed(2);
  const at = side === "right" ? 0 : width - brace;
  const path = `<path transform="translate(${n(at + thick / 2)} ${n((height - span + thick) / 2)}) scale(${scale})" d="${bracePath(wide, span - thick, side)}" fill="none" stroke="${color}" stroke-width="${thick.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const words = text ? text.svg.replace("<svg ", `<svg x="${n(side === "right" ? brace + TEXT_GAP : 0)}" y="${n((height - text.height) / 2)}" `) : "";
  return { width, height, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">${path}${words}</svg>` };
}

type Size = { width: number; height: number };

/** Where a new brace goes: beside the items, in the middle of their height. */
export const besideItems = (items: Box, size: Size, side: Side) => ({
  x: side === "right" ? items.x + items.width + GAP : items.x - GAP - size.width,
  y: items.y + (items.height - size.height) / 2,
});

/** The items moved or changed their size: the brace keeps the distance from them that it had, also one that the teacher gave it. */
export function follow(brace: Box, before: Box, after: Box, size: Size, side: Side) {
  const away = side === "right" ? brace.x - before.x - before.width : before.x - brace.x - brace.width;
  const down = brace.y + brace.height / 2 - before.y - before.height / 2;
  return {
    x: side === "right" ? after.x + after.width + away : after.x - away - size.width,
    y: after.y + after.height / 2 + down - size.height / 2,
  };
}

export const sameBox = (a: Box, b: Box) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width) + Math.abs(a.height - b.height) < 0.5;
