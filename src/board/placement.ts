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

/**
 * Centre for a new item of the given size: the middle of the view when it is free, otherwise the
 * free spot beside existing content that shows the most of the item (nearest to the middle on a tie).
 */
export function findFreeSpot(view: Box, content: readonly Box[], width: number, height: number, gap = 30): Point {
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
      { x: b.x - gap - width / 2, y: center.y },
      { x: b.x - gap - width / 2, y: top },
      { x: b.x + b.width + gap + width / 2, y: center.y },
      { x: b.x + b.width + gap + width / 2, y: top },
      { x: center.x, y: b.y + b.height + gap + height / 2 },
      { x: center.x, y: b.y - gap - height / 2 },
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

/** A line of the board that a dragged item will go on from. */
export interface Join { id: string; side: "below" | "above" }

/** The line that a dragged item belongs to when it's let go here: right under it or right above it, if that place is free. Otherwise it stays where it was let go. */
export function joinAt(at: Point, lines: readonly (Box & { id: string })[], content: readonly (Box & { id: string })[], gap = 18, reach = 40): Join | null {
  let best: { join: Join; far: number } | null = null;
  for (const line of lines) {
    if (at.x < line.x - reach || at.x > line.x + line.width + reach) continue;
    const below = at.y > line.y + line.height / 2;
    const far = below ? at.y - line.y - line.height : line.y - at.y;
    if (far > gap + reach) continue;
    const strip = { x: line.x, y: below ? line.y + line.height + gap / 2 : line.y - gap / 2 - 28, width: line.width, height: 28 };
    if (content.some((b) => b.id !== line.id && overlaps(b, strip))) continue;
    if (!best || Math.abs(far) < best.far) best = { join: { id: line.id, side: below ? "below" : "above" }, far: Math.abs(far) };
  }
  return best?.join ?? null;
}

/** The spot right under the previous line (or right above it), or null when something is already there. */
export function lineBelow(
  prev: Box,
  content: readonly Box[],
  width: number,
  height: number,
  { align = "left", gap = 18, x: start, side = "below" }: { align?: "left" | "right"; gap?: number; x?: number; side?: Join["side"] } = {},
): Point | null {
  const x = start ?? (align === "right" ? prev.x + prev.width - width : prev.x);
  const box = { x, y: side === "above" ? prev.y - gap - height : prev.y + prev.height + gap, width, height };
  return content.some((b) => b !== prev && overlaps(box, b)) ? null : { x: box.x, y: box.y };
}

/** A note beside an equation: where its text goes, and the way of its arrow to the part that it explains. In the middle of several lines the arrow comes from the side. */
export function notePlace(item: Box, part: Box, size: { width: number; height: number }, others: readonly Box[], lines = false): Point & { arrow: Point[] } {
  const middle = part.x + part.width / 2;
  const [over, under] = [part.y - item.y, item.y + item.height - part.y - part.height];
  const near = lines ? Math.max(24, part.height * 1.2) : Infinity;
  const free = (b: Box) => !others.some((o) => overlaps({ x: b.x - 6, y: b.y - 6, width: b.width + 12, height: b.height + 12 }, o));
  const straight = (above: boolean) =>
    [44, 84, 124].flatMap((far) =>
      [0, 0.6, -0.6, 1.2, -1.2].map((shift) => {
        const x = middle - size.width / 2 + shift * size.width;
        const y = above ? item.y - far - size.height : item.y + item.height + far;
        const from = Math.min(x + size.width - 8, Math.max(x + 8, middle));
        return { x, y, arrow: [{ x: from, y: above ? y + size.height + 4 : y - 4 }, { x: middle, y: above ? part.y - 5 : part.y + part.height + 5 }] };
      }),
    );
  const beside = (left: boolean) => {
    // between the lines, and up to the part
    const lane = part.y + part.height + 12;
    const x = left ? item.x - 34 - size.width : item.x + item.width + 34;
    return [0, 40, 80, 120].map((down) => ({
      x,
      y: lane - size.height / 2 + down,
      arrow: [{ x: left ? x + size.width + 5 : x - 5, y: lane + down }, { x: middle + (left ? -14 : 14), y: lane }, { x: middle, y: part.y + part.height + 3 }],
    }));
  };
  const [up, down] = [over < near, under < near];
  const sides = up && down ? (over < under - 4 ? [true, false] : [false, true]) : up ? [true] : down ? [false] : [];
  const left = middle - item.x < item.width / 2;
  const all = [...sides.flatMap(straight).sort((a, b) => distance(a, part) - distance(b, part)), ...beside(left), ...beside(!left)];
  const { width, height } = size;
  const clear = (points: Point[]) => {
    const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
    const line = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs) + 1, height: Math.max(...ys) - Math.min(...ys) + 1 };
    return !others.some((o) => overlaps(line, o));
  };
  return all.find((c) => free({ x: c.x, y: c.y, width, height }) && clear(c.arrow)) ?? all.find((c) => free({ x: c.x, y: c.y, width, height })) ?? all[0];
}

const distance = (note: { arrow: Point[] }, part: Box) => Math.round(Math.hypot(note.arrow[0].x - part.x - part.width / 2, note.arrow[0].y - part.y - part.height / 2) / 30);
