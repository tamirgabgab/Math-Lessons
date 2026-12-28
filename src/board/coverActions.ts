import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawTextElement } from "@excalidraw/excalidraw/element/types";
import { getMathData } from "../math/insertEquation";
import { materialize, type FigureData } from "../probability/materialize";
import { text } from "../probability/shapes";
import { middle } from "./ink";
import { putUnder } from "./systemActions";
import { boxOf } from "./units";

/** Texts of a figure that wait under a "?" until they are clicked. */

/** What is under a covered text. */
export const cellCover = (el: ExcalidrawElement): string | null => el.customData?.cover ?? null;

/** `stage`: it's uncovered together with all of its stage. `lines`: what is written on the board then. */
interface StageData { stage?: number; lines?: string[] }
export const stageOf = (el: ExcalidrawElement): number | undefined => (el.customData as StageData | undefined)?.stage;

function shown(el: ExcalidrawElement): ExcalidrawElement {
  const cell = el as ExcalidrawTextElement;
  const x = cell.textAlign === "left" ? cell.x : cell.textAlign === "right" ? cell.x + cell.width : middle(cell).x;
  const made = materialize([text(x, middle(cell).y, cellCover(el)!, { size: cell.fontSize, anchor: cell.textAlign as "center" })])[0] as ExcalidrawTextElement;
  const { cover: _, ...rest } = el.customData!;
  return newElementWith(cell, { text: made.text, originalText: made.originalText, lineHeight: made.lineHeight, fontFamily: made.fontFamily, width: made.width, height: made.height, x: made.x, y: made.y, customData: Object.keys(rest).length ? rest : undefined });
}

/** Like an equation that is uncovered, it isn't a step of Ctrl+Z. */
export function uncoverCell(api: ExcalidrawImperativeAPI, id: string) {
  api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((el) => (el.id === id ? shown(el) : el)), captureUpdate: CaptureUpdateAction.NEVER });
}

/** The stage of a tree that is uncovered next. */
export const nextStage = (figure: readonly ExcalidrawElement[]): number | undefined => {
  const waiting = figure.filter((el) => cellCover(el) !== null).flatMap((el) => stageOf(el) ?? []);
  return waiting.length ? Math.min(...waiting) : undefined;
};
/** All the probabilities of the next stage, and under the tree how each one was calculated: one step of undo, which covers them again. Says if there was something to show. */
export function uncoverStage(api: ExcalidrawImperativeAPI, groupId: string): boolean {
  const figure = api.getSceneElements().filter((el) => el.groupIds.includes(groupId));
  const stage = nextStage(figure);
  if (stage === undefined) return false;
  const linesOf = (test: (s: number) => boolean) => figure.flatMap((el) => { const s = stageOf(el); return s !== undefined && test(s) ? ((el.customData as StageData).lines ?? []) : []; });
  const tree = boxOf(figure);
  // the lines of the stage before it are still where they were written
  const before = new Set(linesOf((s) => s < stage));
  const written = api.getSceneElements().filter((el) => before.has(getMathData(el)?.latex ?? "") && Math.abs(el.x - tree.x) < 5 && el.y > tree.y);
  const next = new Map(figure.map((el) => [el.id, stageOf(el) === stage && cellCover(el) !== null ? shown(el) : el]));
  // the values are wider than the "?", and that isn't a change of size
  const holder = figure.find((el) => el.customData?.kind === "figure");
  if (holder) next.set(holder.id, newElementWith(holder, { customData: { ...holder.customData, baseWidth: ((holder.customData as FigureData).baseWidth * boxOf([...next.values()]).width) / tree.width } }));
  putUnder(api, api.getSceneElementsIncludingDeleted().map((el) => next.get(el.id) ?? el), boxOf([...figure, ...written]), linesOf((s) => s === stage));
  return true;
}
