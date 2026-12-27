import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { getMathData } from "../math/insertEquation";
import { getBraceData } from "../board/braceActions";
import { dressed } from "../board/numbers";
import { getParaData } from "../para/insertParagraph";
import { unitsOf } from "../board/units";
import type { WordText } from "./document";

/** The text and the equations of these items, from the top down. Drawings and graphs stay on the board. */
export function textsOf(elements: readonly ExcalidrawElement[]): WordText[] {
  const out: WordText[] = [];
  let last: { bottom: number; math: boolean } | null = null;
  for (const el of elements.filter((x) => !x.isDeleted).sort((a, b) => a.y - b.y || b.x - a.x)) {
    const math = getMathData(el);
    const text = textOf(el);
    if (!text) continue;
    const before = out[out.length - 1];
    // equations that were written as one under the other stay together, and meet at their =
    if (math && last?.math && before.color === text.color && el.y - last.bottom < 60) before.source += `\n${text.source}`;
    else out.push({ ...text, top: el.y });
    last = { bottom: el.y + el.height, math: Boolean(math) };
  }
  return out;
}

export function textOf(el: ExcalidrawElement): WordText | null {
  const math = getMathData(el);
  const para = getParaData(el);
  const brace = getBraceData(el);
  const text = math
    ? { source: `$$${dressed(math.frame ? String.raw`\boxed{${math.latex}}` : math.latex, math).full}$$`, color: math.color, page: { align: "center" as const } }
    : para
      ? { source: para.source, color: para.color, page: para.page }
      : brace
        ? { source: brace.source, color: brace.color }
        : el.type === "text" && !el.containerId && !(el.customData as { note?: boolean; anchor?: unknown } | undefined)?.note && !el.groupIds.length
          ? { source: el.text.replace(/\$/g, "\\$"), color: el.strokeColor, page: { align: "center" as const } }
          : null;
  return text?.source.trim() ? text : null;
}

/** How many drawings, graphs and pictures `textsOf` leaves out. An equation with its notes isn't one of them. */
export const leftOut = (elements: readonly ExcalidrawElement[]) => [...unitsOf(elements.filter((x) => !x.isDeleted)).values()].filter((unit) => !unit.some(textOf)).length;

export const hasMath = (elements: readonly ExcalidrawElement[]) => elements.some((el) => getMathData(el) || getParaData(el));
