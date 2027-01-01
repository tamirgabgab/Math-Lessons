import { inside, middle } from "./ink";
import { unionBox, type Box } from "./placement";

/** Which strokes of the pen are one word, and which are one row. Pure geometry (unit-tested; no Excalidraw imports). */

/** `closed`: the line ends where it started. */
export interface Stroke { id: string; box: Box; closed?: boolean }

const flat = ({ width, height }: Box) => height * 4 < width;
/** How far two boxes are from each other, across and down. 0 when they share a place. */
const across = (a: Box, b: Box) => Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));
const down = (a: Box, b: Box) => Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height));
const beside = (a: Box, b: Box) => {
  const holds = (p: Box, q: Box) => { const y = middle(q).y; return y >= p.y && y <= p.y + p.height; };
  return holds(a, b) || holds(b, a);
};

/** The height of a letter near this stroke. A minus, a line of a fraction and the like don't say it. */
function letterNear(strokes: readonly Stroke[], { box }: Stroke): number {
  const c = middle(box);
  const far = (b: Box) => Math.hypot(middle(b).x - c.x, middle(b).y - c.y);
  const heights = strokes.filter((s) => !flat(s.box)).sort((a, b) => far(a.box) - far(b.box)).slice(0, 15).map((s) => s.box.height).sort((a, b) => a - b);
  return Math.max(6, heights[Math.floor(heights.length / 2)] ?? Math.max(box.width, box.height));
}

/** All that can be reached from the first ones. */
function reach<T>(from: readonly T[], all: readonly T[], near: (a: T, b: T) => boolean): T[] {
  const left = new Set(all);
  const out = [...from];
  for (const x of from) left.delete(x);
  for (const x of out) for (const y of left) if (near(x, y)) { left.delete(y); out.push(y); }
  return out;
}

/** The ids of the word that a stroke is in, or of its whole row. */
export function writingAt(strokes: readonly Stroke[], id: string, row = false): string[] {
  const start = strokes.find((s) => s.id === id);
  if (!start) return [];
  const h = letterNear(strokes, start);

  const mapOf = (partners: (s: Stroke) => Stroke[] | null) => new Map(strokes.flatMap((s) => { const on = partners(s); return on ? [[s, on] as const] : []; }));
  /** What is close to a flat stroke, over it or under it. A circle around it isn't. */
  const close = (s: Stroke, above: boolean, by: number) =>
    strokes.filter((x) => x !== s && !across(x.box, s.box) && down(x.box, s.box) < by * h && middle(x.box).y < middle(s.box).y === above && !inside(middle(s.box), x.box));
  /** The two parts of a fraction are in the middle of its line and not wider than it; an underline has the next row under it. */
  const fractions = mapOf((s) => {
    const { x, width } = s.box;
    const fits = (part: readonly Stroke[]) => {
      const b = unionBox(part.map((p) => p.box));
      return b && b.x > x - h / 2 && b.x + b.width < x + width + h / 2 && Math.abs(middle(b).x - x - width / 2) < Math.max(h / 3, width / 5);
    };
    const [top, bottom] = [close(s, true, 0.8), close(s, false, 0.5)];
    return flat(s.box) && fits(top) && fits(bottom) ? [...top, ...bottom] : null;
  });

  /** What a stroke that isn't a letter goes with: what a circle goes around, or what is over an underline. null for a letter, or a part of one. */
  const marks = mapOf((s) => {
    const { width, height } = s.box;
    if (flat(s.box)) {
      if (width < 2.5 * h || fractions.has(s)) return null;
      const text = close(s, true, 0.5);
      return text.length ? text : close(s, false, 0.5);
    }
    const big = height > 2.5 * h && width > 2.5 * h;
    if (big || (s.closed && height > 1.3 * h)) {
      const within = strokes.filter((x) => x !== s && inside(middle(x.box), s.box));
      return within.length || big ? within : null;
    }
    return height > 4 * h ? [] : null; // a line between two columns
  });
  const letters = strokes.filter((s) => !marks.has(s));

  const near = (s: Stroke, t: Stroke) => {
    if (fractions.get(s)?.includes(t) || fractions.get(t)?.includes(s)) return true;
    const [a, b] = [s.box, t.box];
    if (across(a, b) > h / 2) return false;
    if (beside(a, b)) return true;
    const small = [a, b].some((x) => Math.max(x.width, x.height) < 0.7 * h); // a power, a dot
    return down(a, b) < (flat(a) || flat(b) ? 0.5 : small ? 0.35 : 0) * h;
  };
  const seeds = (marks.get(start) ?? [start]).filter((s) => !marks.has(s));
  let chosen = reach(seeds, letters, near);
  if (row && chosen.length) {
    const words: Stroke[][] = [chosen];
    const left = new Set(letters.filter((s) => !chosen.includes(s)));
    for (const s of left) {
      const word = reach([s], [...left], near);
      word.forEach((x) => left.delete(x));
      words.push(word);
    }
    const boxed = words.map((word) => ({ word, box: unionBox(word.map((s) => s.box))! }));
    chosen = reach([boxed[0]], boxed, (a, b) => across(a.box, b.box) < 4 * h && beside(a.box, b.box)).flatMap((x) => x.word);
  }
  // a circle can be around an underline, so again until nothing is added
  const has = new Set(chosen).add(start);
  for (let before = 0; before < has.size; ) {
    before = has.size;
    for (const [mark, on] of marks) if (on.length && on.every((s) => has.has(s) || marks.get(s)?.length === 0)) has.add(mark);
  }
  return [...has].map((s) => s.id);
}
