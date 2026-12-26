import { overlaps, type Box, type Point } from "./placement";
import type { Picture } from "./brace";

/** Stamps for going over a solution together: ✓, ✗, a word. Pure: the list, the picture and the place. */

export interface Stamp {
  /** Kept in the element. One of the teacher's own is "own:" with its text. */
  id: string;
  label: string;
  color: string;
  /** Drawn as a mark. Without it the label is written in a frame. */
  mark?: "check" | "cross" | "question";
}

const [GREEN, RED, BLUE, ORANGE, PURPLE] = ["#2f9e44", "#e03131", "#1971c2", "#e8590c", "#6741d9"];
export const STAMPS: Stamp[] = [
  { id: "check", label: "נכון", color: GREEN, mark: "check" },
  { id: "cross", label: "לא נכון", color: RED, mark: "cross" },
  { id: "question", label: "לבדוק שוב", color: BLUE, mark: "question" },
  { id: "note", label: "שימו לב", color: ORANGE },
  { id: "sign", label: "טעות סימן", color: RED },
  { id: "calc", label: "טעות חישוב", color: RED },
];
/** The length of a stamp of the teacher, and how many there can be. */
export const [OWN_LENGTH, OWN_COUNT] = [30, 12];

export function allStamps(own: readonly string[]): Stamp[] {
  const texts = [...new Set(own.map((t) => t.trim()).filter(Boolean))].filter((t) => !STAMPS.some((s) => !s.mark && s.label === t));
  return [...STAMPS, ...texts.map((label) => ({ id: `own:${label}`, label, color: PURPLE }))];
}

const MARKS = {
  check: "M6 27L18 40L42 9",
  cross: "M9 9L39 39M39 9L9 39",
  question: "M13 15C13 1 35 1 35 15C35 24 24 23 24 32M24 42V42.500",
};

/** `size` is the size of the letters beside it. `text` is the label, already drawn. */
export function stampPicture(stamp: Stamp, size: number, text: Picture | null, scale: number): Picture {
  const n = (v: number) => (v * scale).toFixed(2);
  const open = (width: number, height: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">`;
  if (stamp.mark || !text) {
    const side = size * 1.25;
    return { width: side, height: side, svg: `${open(side, side)}<path transform="scale(${((side * scale) / 48).toFixed(4)})" d="${MARKS[stamp.mark ?? "question"]}" fill="none" stroke="${stamp.color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>` };
  }
  const [over, beside, thick] = [size * 0.08, size * 0.36, Math.max(1.4, size * 0.07)];
  const [width, height] = [text.width + 2 * beside, text.height + 2 * over];
  const frame = `<rect x="${n(thick / 2)}" y="${n(thick / 2)}" width="${n(width - thick)}" height="${n(height - thick)}" rx="${n(size * 0.28)}" fill="${stamp.color}" fill-opacity="0.08" stroke="${stamp.color}" stroke-width="${n(thick)}"/>`;
  return { width, height, svg: `${open(width, height)}${frame}${text.svg.replace("<svg ", `<svg x="${n(beside)}" y="${n(over)}" `)}</svg>` };
}

const GAP = 12;
/**
 * The place of a stamp beside a line: after its end, which is the right of an equation and the left of a text.
 * When something is there it goes to the other side, and when both are taken it goes on past what is there.
 */
export function besideLine(line: Box, size: { width: number; height: number }, others: readonly Box[], end: "left" | "right"): Point {
  const y = line.y + (line.height - size.height) / 2;
  const at = (side: "left" | "right", from: Box) => (side === "right" ? from.x + from.width + GAP : from.x - GAP - size.width);
  const hit = (x: number) => others.find((o) => overlaps({ x, y, ...size }, o));
  for (const side of [end, end === "right" ? "left" : "right"] as const) if (!hit(at(side, line))) return { x: at(side, line), y };
  let x = at(end, line);
  for (let i = 0; i < 40; i++) {
    const there = hit(x);
    if (!there) break;
    x = at(end, there);
  }
  return { x, y };
}

/** The line that a stamp which was put by hand belongs to: at its height, and on it or close to one of its ends. */
export function lineOf<T extends { box: Box }>(at: Point, lines: readonly T[], near = 70): T | null {
  const away = ({ box }: T) => Math.max(box.x - at.x, at.x - box.x - box.width, 0);
  const own = lines.filter((l) => at.y >= l.box.y - 4 && at.y <= l.box.y + l.box.height + 4 && away(l) <= near);
  return own.sort((a, b) => away(a) - away(b))[0] ?? null;
}
