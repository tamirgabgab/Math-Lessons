import { overlaps, unionBox, type Box } from "./placement";

/** Puts the items of a page in order: columns from the right, even gaps, nothing on top of anything. Pure geometry. */

export interface TidyItem {
  id: string;
  box: Box;
  /** An equation: how far its relation sign is from the left side of the box. null: it has none. */
  sign?: number | null;
  /** An equation that starts with its relation sign, and goes on from the line above it. */
  opens?: boolean;
  /** It stays where it is: ink, a locked picture, or an item that was drawn on. */
  fixed?: boolean;
  /** What a drawing really covers, in small pieces. */
  pieces?: readonly Box[];
}
export interface Move { dx: number; dy: number }

/** A bigger space was left on purpose, between two exercises, so this much of it stays. */
export const APART = 100;
const right = (b: Box) => b.x + b.width;
const bottom = (b: Box) => b.y + b.height;
const share = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

/** Items that are written side by side in one line move as one. */
export interface Row { items: TidyItem[]; box: Box }
type Column = Row[];

export function rowsOf(items: readonly TidyItem[]): Row[] {
  const rows: Row[] = [];
  for (const item of [...items].sort((a, b) => a.box.y + a.box.height / 2 - b.box.y - b.box.height / 2)) {
    const beside = rows.find(({ items: list, box }) => {
      const common = share(box.y, bottom(box), item.box.y, bottom(item.box));
      // something in the line, and nothing under or over it
      return common > 0.6 * Math.min(box.height, item.box.height) && Math.max(box.height, item.box.height) < 140 && list.every((x) => share(x.box.x, right(x.box), item.box.x, right(item.box)) <= 0) && list.some((x) => Math.max(x.box.x - right(item.box), item.box.x - right(x.box)) < 90);
    });
    if (beside) {
      beside.items.push(item);
      beside.box = unionBox(beside.items.map((x) => x.box))!;
    } else rows.push({ items: [item], box: item.box });
  }
  return rows.sort((a, b) => a.box.y - b.box.y);
}

/** Items whose widths overlap are one column. Two columns that aren't beside each other at any height are one. */
function columnsOf(items: readonly TidyItem[]): TidyItem[][] {
  let columns: TidyItem[][] = [];
  for (const item of [...items].sort((a, b) => a.box.x - b.box.x)) {
    const last = columns[columns.length - 1];
    if (last && Math.max(...last.map((x) => right(x.box))) > item.box.x - 12) last.push(item);
    else columns.push([item]);
  }
  for (let i = 0; i + 1 < columns.length; ) {
    const [a, b] = [unionBox(columns[i].map((x) => x.box))!, unionBox(columns[i + 1].map((x) => x.box))!];
    const beside = columns[i].some((x) => columns[i + 1].some((y) => share(x.box.y, bottom(x.box), y.box.y, bottom(y.box)) > 0));
    // one line with a word at its side isn't a column
    const line = columns[i].length === 1 && columns[i + 1].length === 1 && Math.max(a.height, b.height) < 140 && b.x - right(a) < 90;
    if (beside && !line) i++;
    else columns.splice(i, 2, [...columns[i], ...columns[i + 1]]);
  }
  columns = columns.filter((c) => c.length);
  return columns.reverse();
}

/** A wide item over two columns divides the page into parts, one under the other. */
function bandsOf(items: readonly TidyItem[]): TidyItem[][] {
  const whole = columnsOf(items);
  if (whole.length > 1 || items.length < 3) return [[...items]];
  const width = unionBox(items.map((x) => x.box))!.width;
  const wide = [...items].filter((x) => x.box.width > 0.6 * width).sort((a, b) => a.box.y - b.box.y);
  if (!wide.length) return [[...items]];
  const bands: TidyItem[][] = [];
  let rest = items.filter((x) => !wide.includes(x));
  for (const w of [...wide, null]) {
    const over = w ? rest.filter((x) => x.box.y + x.box.height / 2 < w.box.y + w.box.height / 2) : rest;
    rest = rest.filter((x) => !over.includes(x));
    if (over.length) bands.push(over);
    if (w) bands.push([w]);
  }
  // when no part has columns, it's one column all along
  return bands.some((b) => columnsOf(b).length > 1) ? bands : [[...items]];
}

/** The items by the parts of the page from the top, and in each part by its columns from the right. */
export const bandsIn = (items: readonly TidyItem[]): TidyItem[][][] => bandsOf(items).map(columnsOf);

/** Lines of equations that go on from each other, and meet at their relation sign. */
function runsOf(column: Column): Row[][] {
  const runs: Row[][] = [];
  const signed = (row: Row, next?: Row) => {
    const [item] = row.items;
    return row.items.length === 1 && item.sign !== undefined && (item.sign !== null || Boolean(next?.items.length === 1 && next.items[0].opens));
  };
  column.forEach((row, i) => {
    const before = column[i - 1];
    const goesOn = before && signed(before, row) && signed(row, column[i + 1]) && row.box.y - bottom(before.box) < APART - 1;
    if (goesOn) runs[runs.length - 1].push(row);
    else runs.push([row]);
  });
  return runs;
}
const signOf = (row: Row) => row.items[0].sign ?? row.box.width + 8;

/** How far each item moves. Items that stay aren't in the result. `line`: between two equations. `part`: between other items. */
export function tidy(all: readonly TidyItem[], { line = 20, part = 30 }: { line?: number; part?: number } = {}): Map<string, Move> {
  const moves = new Map<string, Move>();
  const free = all.filter((x) => !x.fixed);
  const fixed = all.filter((x) => x.fixed);
  if (!free.length) return moves;
  const obstacles = fixed.flatMap((x) => (x.pieces ?? [x.box]).map((piece) => ({ piece, home: x })));
  let floor = -Infinity;
  for (const band of bandsOf(free)) {
    let limit = Infinity;
    const top = Math.min(...band.map((x) => x.box.y));
    let lowest = floor;
    for (const items of columnsOf(band)) {
      const column = rowsOf(items);
      const area = unionBox(items.map((x) => x.box))!;
      const edge = Math.min(right(area), limit);
      // columns that start at about the same height start together
      let y = Math.max(area.y - top < 60 ? top : area.y, floor + part);
      let left = edge;
      let before: Row | null = null;
      for (const run of runsOf(column)) {
        const meet = Math.max(...run.map(signOf));
        const width = Math.max(...run.map((row) => meet - signOf(row) + row.box.width));
        for (const row of run) {
          const x = run.length > 1 ? edge - width + meet - signOf(row) : edge - row.box.width;
          if (before) {
            const space = row.box.y - bottom(before.box);
            y += space > APART - 1 ? APART : before.items[0].sign !== undefined && row.items[0].sign !== undefined ? line : part;
          }
          // what stays and was above this line stays above it
          for (const { home } of obstacles) if (home.sign !== undefined && home.box.y < row.box.y && share(home.box.x, right(home.box), x, x + row.box.width) > 0 && bottom(home.box) + line > y) y = bottom(home.box) + line;
          for (let guard = 0; guard < 200; guard++) {
            const here = { x, y, width: row.box.width, height: row.box.height };
            const hit = obstacles.find(({ piece }) => overlaps({ ...here, x: here.x - 6, width: here.width + 12 }, piece));
            if (!hit) break;
            y = bottom(hit.piece) + line / 2;
          }
          for (const item of row.items) {
            const [dx, dy] = [x - row.box.x, y - row.box.y];
            if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) moves.set(item.id, { dx, dy });
          }
          y += row.box.height;
          left = Math.min(left, x);
          before = row;
        }
      }
      lowest = Math.max(lowest, y);
      limit = left - 40;
    }
    floor = lowest;
  }
  return moves;
}
