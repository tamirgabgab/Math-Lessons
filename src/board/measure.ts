import { angleTo, at, dist, written, type Point } from "../instruments/geometry";

/** The sizes of what is being drawn, and a drawing with the sizes that are typed. Pure. */

export type Kind = "line" | "box" | "circle";
/** Each size is a field that can be typed. */
export const FIELDS: Record<Kind, string[]> = { line: ["אורך", "זווית"], box: ["רוחב", "גובה"], circle: ["רדיוס"] };
const KINDS: Record<string, Kind> = { line: "line", arrow: "line", rectangle: "box", ellipse: "circle" };
export const kindOf = (type: string): Kind | null => KINDS[type] ?? null;

/** What is typed in each field, and the field that the keys go to. "" means that the mouse decides. */
export interface Typed { values: readonly string[]; at: number }
export const NOTHING: Typed = { values: ["", ""], at: 0 };
export const isTyped = ({ values }: Typed) => values.some(Boolean);

/** What a key does, or null when it isn't for the sizes. */
export function typing({ values, at }: Typed, { key, code }: { key: string; code: string }, kind: Kind): Typed | null {
  const now = values[at];
  const put = (text: string): Typed => ({ values: values.map((v, i) => (i === at ? text : v)), at });
  if (/^\d$/.test(key)) return now.length < 7 ? put(now + key) : { values, at };
  // by the place of the key too: on a Hebrew keyboard it's a letter
  if (key === "." || key === "," || code === "Period") return put(now.includes(".") ? now : `${now}.`);
  if (key === "-" && kind === "line" && at === 1 && !now) return put("-");
  if (key === "Tab") return { values, at: (at + 1) % FIELDS[kind].length };
  return key === "Backspace" && now ? put(now.slice(0, -1)) : null;
}

/** From the horizontal, against the clock, as in a drawing of a lesson. */
const angleOf = (a: Point, b: Point) => (360 - angleTo(a, b)) % 360;

/** The sizes as they are read beside the mouse, one for each field. */
export function sizesOf(kind: Kind, from: Point, to: Point, unit: number): string[] {
  const [w, h] = [Math.abs(to.x - from.x) / unit, Math.abs(to.y - from.y) / unit];
  if (kind === "line") return [written(dist(from, to) / unit), `${written(angleOf(from, to), 1)}°`.replace("360°", "0°")];
  if (kind === "box") return [written(w), written(h)];
  const [a, b] = [written(w / 2), written(h / 2)];
  return [a === b ? a : `${a} × ${b}`];
}

/** Where the drawing that began at `from` ends, when the mouse is at `mouse` and these sizes are typed. */
export function endFor(kind: Kind, from: Point, mouse: Point, { values }: Typed, unit: number): Point {
  const [first, second] = values.map((v) => (/\d/.test(v) ? Number(v) : null));
  const size = (v: number | null) => (v ? v * unit : null);
  if (kind === "line") return at(from, size(first) ?? dist(from, mouse), second === null ? angleTo(from, mouse) : -second);
  const [x, y] = [mouse.x < from.x ? -1 : 1, mouse.y < from.y ? -1 : 1];
  const r = size(first);
  if (kind === "circle") return r ? { x: from.x + 2 * r * x, y: from.y + 2 * r * y } : mouse;
  return { x: r ? from.x + r * x : mouse.x, y: size(second) ? from.y + size(second)! * y : mouse.y };
}
