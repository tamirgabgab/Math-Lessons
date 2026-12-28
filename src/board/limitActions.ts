import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawTextElement } from "@excalidraw/excalidraw/element/types";
import { grid } from "../draw/grid";
import { insertDiagram, materialize } from "../probability/materialize";
import { text } from "../probability/shapes";
import { answersHidden } from "../settings";
import { limitTable } from "../values/limitTable";
import { middle } from "./ink";

/** The value under a covered cell. */
export const cellCover = (el: ExcalidrawElement): string | null => el.customData?.cover ?? null;

/** Adds the table of a limit under its equation. Every value waits under a "?" until it's clicked. */
export function insertLimitTable(api: ExcalidrawImperativeAPI, limit: string, typed: string) {
  const { xs, ys, latex } = limitTable(limit, typed)!;
  const hidden = answersHidden();
  const values = ys.slice(1);
  const cells = grid([xs, hidden ? ys.map((y, i) => (i ? "?" : y)) : ys], { headerColumn: true, widths: xs.map((_, i) => ys[i].length * 11 + 28) });
  insertDiagram(api, cells.map((s) => (hidden && s.type === "text" && s.text === "?" ? { ...s, customData: { ...s.customData, cover: values.shift() } } : s)), { tool: "values", config: { latex } });
}

/** Like an equation that is uncovered, it isn't a step of Ctrl+Z. */
export function uncoverCell(api: ExcalidrawImperativeAPI, id: string) {
  const elements = api.getSceneElementsIncludingDeleted().map((el) => {
    if (el.id !== id) return el;
    const { x, y } = middle(el);
    const cell = el as ExcalidrawTextElement;
    const { width, height, fontFamily, ...shown } = materialize([text(x, y, cellCover(el)!, { size: cell.fontSize })])[0] as ExcalidrawTextElement;
    return newElementWith(cell, { text: shown.text, originalText: shown.originalText, lineHeight: shown.lineHeight, fontFamily, width, height, x: shown.x, y: shown.y, customData: undefined });
  });
  api.updateScene({ elements, captureUpdate: CaptureUpdateAction.NEVER });
}
