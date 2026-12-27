import { unionBox, type Box } from "./placement";
import type { Move, TidyItem } from "./tidy";

/** Lining up the selected items the way the teacher asks for. Pure geometry. */
export type Align = "right" | "center" | "left" | "sign" | "gaps" | "row";

const right = (b: Box) => b.x + b.width;
const middle = (b: Box) => b.y + b.height / 2;

/** Starts of things of these lengths, from `from` to `to`, with the same space between them. When they don't fit there, the space is `least`. */
function spread(lengths: number[], from: number, to: number, least: number): number[] {
  const free = (to - from - lengths.reduce((a, b) => a + b, 0)) / Math.max(1, lengths.length - 1);
  const space = free < 0 ? least : free;
  let at = from;
  return lengths.map((n) => (at += n + space) - n - space);
}

/** Items that are side by side are one row, however far they are from each other. */
function rowsOf(items: readonly TidyItem[]): { box: Box; items: TidyItem[] }[] {
  const rows: { box: Box; items: TidyItem[] }[] = [];
  const beside = (a: Box, b: Box) =>
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) >= Math.min(a.height, b.height) / 2 && (right(a) <= b.x || right(b) <= a.x);
  for (const item of [...items].sort((a, b) => a.box.y - b.box.y)) {
    const row = rows.find((r) => r.items.every((i) => beside(i.box, item.box)));
    if (!row) rows.push({ box: item.box, items: [item] });
    else {
      row.items.push(item);
      row.box = unionBox(row.items.map((i) => i.box))!;
    }
  }
  return rows;
}

/** How far each item moves. `line`: between two lines that were on top of each other. `part`: between two items in one row. */
export function align(items: readonly TidyItem[], how: Align, { line = 20, part = 30 }: { line?: number; part?: number } = {}): Map<string, Move> {
  const all = unionBox(items.map((i) => i.box));
  const moves = new Map<string, Move>();
  if (!all) return moves;
  const to = ({ id, box }: TidyItem, { x = box.x, y = box.y }: { x?: number; y?: number }) => {
    if (Math.abs(x - box.x) > 0.5 || Math.abs(y - box.y) > 0.5) moves.set(id, { dx: x - box.x, dy: y - box.y });
  };
  if (how === "right") items.forEach((i) => to(i, { x: right(all) - i.box.width }));
  else if (how === "left") items.forEach((i) => to(i, { x: all.x }));
  else if (how === "center") items.forEach((i) => to(i, { x: all.x + (all.width - i.box.width) / 2 }));
  else if (how === "sign") {
    // the first line stays, and what has no sign too
    const signed = items.filter((i) => typeof i.sign === "number").sort((a, b) => a.box.y - b.box.y);
    signed.forEach((i) => to(i, { x: signed[0].box.x + signed[0].sign! - i.sign! }));
  } else if (how === "gaps") {
    const rows = rowsOf(items);
    if (rows.length > 1) {
      const tops = spread(rows.map((r) => r.box.height), all.y, all.y + all.height, line);
      rows.forEach((r, k) => r.items.forEach((i) => to(i, { y: i.box.y + tops[k] - r.box.y })));
    } else {
      const inRow = [...items].sort((a, b) => a.box.x - b.box.x);
      const lefts = spread(inRow.map((i) => i.box.width), all.x, right(all), part);
      inRow.forEach((i, k) => to(i, { x: lefts[k] }));
    }
  } else {
    // at the height of the highest one, from right to left, and nothing on top of anything
    const height = middle([...items].sort((a, b) => a.box.y - b.box.y)[0].box);
    let limit = Infinity;
    for (const i of [...items].sort((a, b) => right(b.box) - right(a.box) || a.box.y - b.box.y)) {
      const x = right(i.box) > limit ? limit - part - i.box.width : i.box.x;
      to(i, { x, y: height - i.box.height / 2 });
      limit = x;
    }
  }
  return moves;
}
