import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { getMathData, signAt } from "../math/insertEquation";
import { atRelation, withoutColors } from "../math/parts";
import { isForce } from "../forces/forces";
import { loadSetting } from "../settings";
import { isFill, isNote, isStudents } from "./sceneUtils";
import type { Box } from "./placement";
import { isBrace } from "./braceActions";
import { INK_TYPES } from "./ink";
import { isInk } from "./inkActions";
import { isMeasure } from "../instruments/geometry";
import { isStamp } from "./stampActions";
import { boxOf, piecesOf, unitsOf } from "./units";
import { align, type Align } from "./align";
import { tidy, type Move, type TidyItem } from "./tidy";

const touch = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height + 8;

/** All that moves on the page. A brace goes after its items by itself. */
export const units = (api: ExcalidrawImperativeAPI) => unitsOf(api.getSceneElements().filter((el) => !isBrace(el)));

function itemOf(id: string, els: readonly ExcalidrawElement[]): TidyItem {
  const box = boxOf(els);
  const own = els.filter((el) => !isNote(el));
  const math = own.length === 1 ? getMathData(own[0]) : null;
  const sign = math && signAt(math);
  return { id, box, ...(math ? { sign: sign === null ? null : own[0].x - box.x + (sign * own[0].width) / math.baseWidth, opens: atRelation(withoutColors(math.latex))?.left === "" } : {}) };
}

/** Moves whole items, in one step of undo. */
function move(api: ExcalidrawImperativeAPI, units: ReadonlyMap<string, ExcalidrawElement[]>, moves: ReadonlyMap<string, Move>) {
  if (!moves.size) return;
  const home = new Map([...units].flatMap(([key, els]) => els.map((el) => [el.id, key] as const)));
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().map((el) => {
      const by = !el.isDeleted && moves.get(home.get(el.id) ?? "");
      return by ? newElementWith(el, { x: el.x + by.dx, y: el.y + by.dy }) : el;
    }),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

/** The selected items that can be lined up. */
export function selectedItems(api: ExcalidrawImperativeAPI): TidyItem[] {
  const { selectedElementIds } = api.getAppState();
  return [...units(api)].filter(([, els]) => els.some((el) => selectedElementIds[el.id]) && !els.some((el) => el.locked)).map(([id, els]) => itemOf(id, els));
}
/** Lines up the selected items. Says how many moved. */
export function alignSelected(api: ExcalidrawImperativeAPI, how: Align): number {
  const moves = align(selectedItems(api), how, { line: loadSetting("tidyLine"), part: loadSetting("itemGap") });
  move(api, units(api), moves);
  return moves.size;
}

/** Ink, a stamp that is alone, a locked item: it was put on something, and isn't a line of the page. */
export const isDrawing = (els: readonly ExcalidrawElement[]) => els.every(isStamp) || els.some((el) => el.locked || el.angle) || els.every((el) => (INK_TYPES.has(el.type) && (!el.customData || el.customData.arc || el.customData.vector || isMeasure(el) || isStudents(el) || isInk(el) || isFill(el))) || el.customData?.label || isForce(el) || el.type === "frame" || ("containerId" in el && el.containerId));

/**
 * Puts the selected items in order, or the whole page when less than two are selected. Drawings by hand stay where they are,
 * and so does what was drawn on. Returns how many moved, and how many stayed because of a drawing.
 */
export function tidyPage(api: ExcalidrawImperativeAPI): { moved: number; stayed: number } {
  const all = units(api);
  const ink = [...all.values()].filter(isDrawing).map((els) => ({ els, pieces: piecesOf(els) }));
  const { selectedElementIds } = api.getAppState();
  const chosen = [...all].filter(([, els]) => !isDrawing(els) && els.some((el) => selectedElementIds[el.id]));
  const some = chosen.length > 1 ? new Set(chosen.map(([key]) => key)) : null;
  let stayed = 0;

  const items = [...all].map(([id, els]): TidyItem => {
    if (isDrawing(els)) return { id, box: boxOf(els), fixed: true, pieces: piecesOf(els) };
    const own = els.filter((el) => !isNote(el));
    const marked = ink.some(({ pieces }) => pieces.some((p) => own.some((el) => touch(boxOf([el]), p))));
    if (marked && (!some || some.has(id))) stayed++;
    return { ...itemOf(id, els), fixed: marked || (some !== null && !some.has(id)) };
  });
  const moves = tidy(items, { line: loadSetting("tidyLine"), part: loadSetting("tidyPart") });
  move(api, all, moves);
  return { moved: moves.size, stayed };
}
