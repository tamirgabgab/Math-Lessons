import { overlaps, unionBox, type Box } from "./placement";
import { beside, bottom, isUnder, roomOver } from "./space";
import { APART, bandsIn, rowsOf, type Row } from "./tidy";

/** The lines of a page: going from one to the next, changing their order, and closing the gap that a deleted one leaves. Pure geometry. */

export interface PageItem {
  id: string;
  box: Box;
  /** An equation or a paragraph. */
  line?: boolean;
  /** A drawing by hand. It has no part in what the columns are. */
  ink?: boolean;
  /** A locked item stays where it is. */
  locked?: boolean;
}

/** The lines as they are read: columns from the right, and in each one from the top. */
const columnsOfLines = (items: readonly PageItem[]): Row[][] => bandsIn(items).flat().map(rowsOf);

/** The line before or after an item. null at the ends of the page, and when there is no item. */
export function nextLine(items: readonly PageItem[], from: string, by: 1 | -1): string | null {
  const order = columnsOfLines(items.filter((x) => x.line || x.id === from))
    .flat()
    .flatMap((row) => [...row.items].sort((a, b) => b.box.x + b.box.width - a.box.x - a.box.width));
  const at = order.findIndex((x) => x.id === from);
  return at < 0 ? null : (order[at + by]?.id ?? null);
}

/** Changes the places of a line and the one beside it in the column. What stands between them stays between them. null when there is no such line. */
export function swapLines(items: readonly PageItem[], id: string, by: 1 | -1): Map<string, number> | null {
  const free = items.filter((x) => !x.locked);
  for (const column of columnsOfLines(free.filter((x) => x.line))) {
    const at = column.findIndex((row) => row.items.some((x) => x.id === id));
    if (at < 0) continue;
    const pair = by > 0 ? [column[at], column[at + 1]] : [column[at - 1], column[at]];
    if (!pair[0] || !pair[1]) return null;
    const [up, down] = pair.map((row) => row.box);
    const all = unionBox([up, down])!;
    const [first, second] = pair.map((row) => new Set(row.items.map((x) => x.id)));
    const out = new Map<string, number>();
    for (const x of free) {
      // a drawing on a line goes with it
      const own = (ids: ReadonlySet<string>, box: Box) => ids.has(x.id) || (!first.has(x.id) && !second.has(x.id) && overlaps(x.box, box));
      if (own(first, up)) out.set(x.id, bottom(down) - up.height - up.y);
      else if (own(second, down)) out.set(x.id, up.y - down.y);
      else if (overlaps(x.box, all)) out.set(x.id, down.height - up.height);
    }
    return out;
  }
  return null;
}

/** How far up each item goes when some are deleted: what is under a deleted line, in its column, comes to its place. */
export function closeGaps(items: readonly PageItem[], gone: ReadonlySet<string>): Map<string, number> {
  const boxes = new Map(items.map((x) => [x.id, x.box]));
  const up = new Map<string, number>();
  const bands = bandsIn(items.filter((x) => !x.ink));
  const stays = (id: string) => !gone.has(id);
  const done = new Set<string>();
  for (const { id } of items.filter((x) => gone.has(x.id)).sort((a, b) => b.box.y - a.box.y)) {
    const box = boxes.get(id)!;
    const band = bands.findIndex((b) => b.some((c) => c.some((x) => x.id === id)));
    if (band < 0) continue;
    const all = bands[band].find((c) => c.some((x) => x.id === id))!.map((x) => x.id);
    const column = all.filter(stays);
    const isOver = (x: string) => bottom(boxes.get(x)!) <= box.y + 0.25 * box.height;
    done.add(id);
    // the other half of a row that was closed already
    if (all.some((x) => x !== id && done.has(x) && !isUnder(boxes.get(x)!, bottom(box)) && !isOver(x))) continue;
    const lower = (list: readonly string[]) => list.filter((x) => isUnder(boxes.get(x)!, bottom(box)));
    let under = lower(column);
    // something is written in the same line
    if (column.some((x) => !under.includes(x) && !isOver(x))) continue;
    // the last line of a column is over the part of the page that comes next
    if (!under.length) under = lower(bands.slice(band + 1).flat(2).map((x) => x.id).filter(stays));
    if (!under.length) continue;
    const width = unionBox([box, ...column.map((x) => boxes.get(x)!), ...under.map((x) => boxes.get(x)!)])!;
    const moving = new Set([...under, ...lower(items.filter((x) => x.ink && beside(x.box, width)).map((x) => x.id).filter(stays))]);
    for (const x of items) if (x.locked) moving.delete(x.id);
    const next = Math.min(...under.map((x) => boxes.get(x)!.y));
    const over = Math.max(...all.filter((x) => !done.has(x) && isOver(x)).map((x) => bottom(boxes.get(x)!)));
    const [above, below] = [box.y - over, next - bottom(box)];
    // a big space was left on purpose, between two exercises, and stays
    const want = below >= APART && Number.isFinite(above) ? box.height + Math.min(above, below) : next - box.y;
    const dy = Math.min(want, roomOver(new Map([...boxes].filter(([x]) => stays(x))), moving));
    if (dy <= 0) continue;
    for (const x of moving) {
      const b = boxes.get(x)!;
      boxes.set(x, { ...b, y: b.y - dy });
      up.set(x, (up.get(x) ?? 0) + dy);
    }
  }
  return up;
}
