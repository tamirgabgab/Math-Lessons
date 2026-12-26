import type { FrameStyle } from "../settings";

/** The style that is copied from one item to others, and what of it each kind of item takes. Pure. */

export type LookKind = "math" | "para" | "brace" | "text" | "shape";
export interface Line {
  strokeWidth: number;
  strokeStyle: "solid" | "dashed" | "dotted";
  roughness: number;
  opacity: number;
  backgroundColor: string;
  fillStyle: string;
}
export interface Look {
  from: LookKind;
  color: string;
  /** Of the letters, as they are seen: with the resizing of the item. */
  size?: number;
  /** Only of an equation. undefined: it has no frame. */
  frame?: FrameStyle;
  /** Only of a drawing. */
  line?: Line;
}
export interface Dress { color: string; size?: number; frame?: FrameStyle | null; line?: Line }

/** What an item of this kind takes. `frame: null` takes the frame away. */
export function dressFor(kind: LookKind, look: Look): Dress {
  const letters = kind !== "shape" && look.size ? { size: look.size } : {};
  const frame = kind === "math" && look.from === "math" ? { frame: look.frame ?? null } : {};
  return { color: look.color, ...letters, ...frame, ...(kind === "shape" && look.line ? { line: look.line } : {}) };
}

const FRAMES: Record<FrameStyle, string> = { box: "מסגרת", color: "מסגרת ירוקה", double: "קו כפול מתחת" };
/** "גודל 28, מסגרת": what was copied, for the hint. The colour is shown as a dot. */
export const describe = (look: Look): string =>
  [look.size && `גודל ${look.size}`, look.from === "math" && (look.frame ? FRAMES[look.frame] : "בלי מסגרת"), look.line && `קו בעובי ${look.line.strokeWidth}`].filter(Boolean).join(", ");

/** A size that an equation can have. */
export const sizeOf = (fontSize: number, scale: number) => Math.min(200, Math.max(6, Math.round(fontSize * scale)));
