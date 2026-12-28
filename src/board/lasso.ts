import type { Box, Point } from "./placement";

/** What is inside a line that was drawn around items. Pure geometry (unit-tested; no Excalidraw imports). */

/** Places spread over an item, so that "most of it" can be counted. */
export const gridOf = ({ x, y, width, height }: Box): Point[] =>
  Array.from({ length: 45 }, (_, i) => ({ x: x + (width * ((i % 9) + 0.5)) / 9, y: y + (height * (Math.floor(i / 9) + 0.5)) / 5 }));

/** Is the point inside the closed line? A line that crosses itself still holds everything that it goes around. */
export function within(p: Point, line: readonly Point[]): boolean {
  let turns = 0;
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length];
    if ((a.y <= p.y) === (b.y <= p.y)) return;
    const right = a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x) > p.x;
    if (right) turns += a.y < b.y ? 1 : -1;
  });
  return turns !== 0;
}

/** More than half of the item is inside. */
export const mostlyWithin = (points: readonly Point[], line: readonly Point[]): boolean => points.filter((p) => within(p, line)).length * 2 > points.length;
