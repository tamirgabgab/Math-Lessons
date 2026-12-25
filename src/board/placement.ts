/** Pure geometry for placing new items on the board (unit-tested; no Excalidraw imports). */

export type Box = { x: number; y: number; width: number; height: number };
export type Point = { x: number; y: number };

export const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export function unionBox(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}

const GAP = 30;

/**
 * Centre for a new item of the given size: the middle of the view when it is free, otherwise the
 * free spot beside existing content that shows the most of the item (nearest to the middle on a tie).
 */
export function findFreeSpot(view: Box, content: readonly Box[], width: number, height: number): Point {
  const center = { x: view.x + view.width / 2, y: view.y + view.height / 2 };
  const boxAt = (c: Point): Box => ({ x: c.x - width / 2, y: c.y - height / 2, width, height });
  const free = (c: Point) => !content.some((b) => overlaps(boxAt(c), b));
  if (free(center)) return center;

  const visible = (c: Point) => {
    const b = boxAt(c);
    const w = Math.max(0, Math.min(b.x + b.width, view.x + view.width) - Math.max(b.x, view.x));
    const h = Math.max(0, Math.min(b.y + b.height, view.y + view.height) - Math.max(b.y, view.y));
    return (w * h) / (width * height);
  };
  const around = (b: Box): Point[] => {
    const top = b.y + height / 2;
    return [
      { x: b.x - GAP - width / 2, y: center.y },
      { x: b.x - GAP - width / 2, y: top },
      { x: b.x + b.width + GAP + width / 2, y: center.y },
      { x: b.x + b.width + GAP + width / 2, y: top },
      { x: center.x, y: b.y + b.height + GAP + height / 2 },
      { x: center.x, y: b.y - GAP - height / 2 },
    ];
  };
  const inView = content.filter((b) => overlaps(b, view));
  const all = unionBox(content)!;
  const candidates = [...inView.slice(0, 200), all].flatMap(around).filter(free);
  const distance = (c: Point) => Math.hypot(c.x - center.x, c.y - center.y);
  candidates.sort((a, b) => {
    const diff = visible(b) - visible(a);
    return Math.abs(diff) > 0.02 ? diff : distance(a) - distance(b);
  });
  return candidates[0] ?? center;
}

/** The spot right under the previous line, or null when something is already there. */
export function lineBelow(
  prev: Box,
  content: readonly Box[],
  width: number,
  height: number,
  { align = "left", gap = 18 }: { align?: "left" | "right"; gap?: number } = {},
): Point | null {
  const x = align === "right" ? prev.x + prev.width - width : prev.x;
  const box = { x, y: prev.y + prev.height + gap, width, height };
  return content.some((b) => b !== prev && overlaps(box, b)) ? null : { x: box.x, y: box.y };
}
