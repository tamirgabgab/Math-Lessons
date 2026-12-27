import type { Box } from "./placement";

/** Opening and closing a space in a page. Pure geometry. */

export const bottom = (b: Box) => b.y + b.height;
export const beside = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width;
/** What is left between two items when a space is closed. */
const REST = 6;

/** Is the item under the line? One that the line only touches at its top is. */
export const isUnder = (b: Box, y: number) => b.y + Math.min(10, b.height * 0.25) >= y;

/** Which items move with a line at this height, and how far up they can go before one of them meets what stays. */
export function under<K>(items: ReadonlyMap<K, Box>, y: number): { moving: Set<K>; up: number } {
  const moving = new Set([...items].filter(([, b]) => isUnder(b, y)).map(([k]) => k));
  return { moving, up: roomOver(items, moving) };
}

/** How far up these items can go before one of them meets what stays. */
export function roomOver<K>(items: ReadonlyMap<K, Box>, moving: ReadonlySet<K>): number {
  const stay = [...items].filter(([k]) => !moving.has(k)).map(([, b]) => b);
  let up = Infinity;
  for (const key of moving) {
    const b = items.get(key)!;
    for (const s of stay) if (beside(s, b) && bottom(s) <= b.y + 1) up = Math.min(up, b.y - bottom(s) - REST);
  }
  return Math.max(0, up);
}

/** How far the items go for a mouse that went `dy`: whole squares when the page has them, and never over what stays. */
export function reach(dy: number, up: number, grid: number | null): number {
  const step = grid ? Math.round(dy / grid) * grid : dy;
  return Math.max(-up, step);
}

/**
 * How far each item goes down when some of them grew: as much as what is over it needs. Two columns don't push each other.
 * `grow` is how much higher the item became.
 */
export function pushDown<K>(items: readonly { id: K; box: Box; grow: number }[]): Map<K, number> {
  const sorted = [...items].sort((a, b) => a.box.y - b.box.y);
  const shift = new Map<K, number>();
  sorted.forEach((item, i) => {
    let most = 0;
    for (let j = 0; j < i; j++) {
      const over = sorted[j];
      if (bottom(over.box) <= item.box.y + 4 && beside(over.box, item.box)) most = Math.max(most, shift.get(over.id)! + Math.max(0, over.grow));
    }
    shift.set(item.id, most);
  });
  return shift;
}
