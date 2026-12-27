import type { Box } from "../board/placement";

/** Which lines of the page belong to which case. Pure geometry: a column is what was written under its head, so a line can be moved, deleted or added freely. */

/** What an equation remembers about the cases that it's a part of. */
export interface CaseMark {
  /** The same for all the columns of one split. */
  of: string;
  /** Which case this is the first line of. */
  n: number;
  /** This line is the condition of its case, such as x≥1. */
  when?: true;
  /** The line under the columns, with all the answers. */
  end?: true;
}
export interface Line extends Box { id: string; mark?: CaseMark }
export interface Columns {
  of: string;
  columns: { head: Line; lines: Line[]; /** It was divided again, and those cases aren't joined yet. */ open: boolean }[];
  /** Which of the columns the line is in. */
  at: number;
  end?: Line;
}

/** A line that is further than this from the ones above it is something else. */
const FAR = 90;
const ASIDE = 60;
const LEFT = 40;

function chain(head: Line, right: number, first: boolean, below: readonly Line[]): Line[] {
  const out = [head];
  let [x1, x2, bottom] = [head.x, head.x + head.width, head.y + head.height];
  const inner = new Set<string>();
  for (const l of below) {
    const middle = l.x + l.width / 2;
    if (l === head || middle >= right || (!first && middle < head.x - LEFT)) continue;
    if (!(l.mark && inner.has(l.mark.of)) && (l.x > x2 + ASIDE || l.x + l.width < x1 - ASIDE)) continue;
    if (l.y - bottom > FAR) break;
    if (l.mark?.of === head.mark!.of) break;
    if (l.mark) inner.add(l.mark.of);
    out.push(l);
    [x1, x2, bottom] = [Math.min(x1, l.x), Math.max(x2, l.x + l.width), Math.max(bottom, l.y + l.height)];
  }
  return out;
}

/** A copy of a first line is a normal line, and a copy of all of them is a split of its own. */
function apart(lines: readonly Line[]): Line[] {
  const own = new Map<string, Line[][]>();
  for (const l of lines) {
    if (!l.mark || l.mark.end) continue;
    const sets = own.get(l.mark.of) ?? [];
    const free = sets.find((s) => s.every((x) => x.mark!.n !== l.mark!.n));
    if (free) free.push(l);
    else sets.push([l]);
    own.set(l.mark.of, sets);
  }
  const names = new Map([...own].flatMap(([of, sets]) => sets.flatMap((s, k) => (k && s.length < sets[0].length ? [] : s.map((l) => [l, `${of}#${k}`] as const)))));
  return lines.map((l) => {
    if (!l.mark) return l;
    // the answers belong to the last cases above them
    const of = l.mark.end ? [...names].filter(([x]) => x.mark!.of === l.mark!.of && x.y <= l.y).at(-1)?.[1] : names.get(l);
    return { ...l, mark: of ? { ...l.mark, of } : undefined };
  });
}

/** The cases that a line is in, the inner ones when they were divided again. null: it isn't in a case. */
export function columnsOf(lines: readonly Line[], id: string): Columns | null {
  const sorted = apart([...lines].sort((a, b) => a.y - b.y));
  const groups = new Set(sorted.flatMap((l) => (l.mark && !l.mark.end ? l.mark.of : [])));
  let best: Columns | null = null;
  for (const of of groups) {
    const heads = sorted.filter((l) => l.mark?.of === of && !l.mark.end).sort((a, b) => a.x - b.x);
    const columns = heads.map((head, i) => {
      const own = chain(head, heads[i + 1] ? heads[i + 1].x - LEFT : Infinity, !i, sorted.filter((l) => l.y >= head.y));
      const open = own.some((l) => l.mark && l !== head && !l.mark.end && !own.some((x) => x.mark?.end && x.mark.of === l.mark!.of));
      return { head, lines: own, open };
    });
    const at = columns.findIndex((c) => c.lines.some((l) => l.id === id));
    if (at >= 0 && (!best || heads[0].y > best.columns[0].head.y)) best = { of: of.slice(0, of.lastIndexOf("#")), columns, at, end: sorted.find((l) => l.mark?.of === of && l.mark.end) };
  }
  return best;
}
