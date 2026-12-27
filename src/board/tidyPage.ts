import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { getMathData, signAt } from "../math/insertEquation";
import { atRelation, withoutColors } from "../math/parts";
import { loadSetting } from "../settings";
import { isNote } from "./sceneUtils";
import type { Box } from "./placement";
import { isBrace } from "./braceActions";
import { INK_TYPES } from "./ink";
import { isInk } from "./inkActions";
import { isStamp } from "./stampActions";
import { boxOf, piecesOf, unitsOf } from "./units";
import { tidy, type TidyItem } from "./tidy";

const touch = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height + 8;

/** Ink, a stamp that is alone, a locked item: it was put on something, and isn't a line of the page. */
export const isDrawing = (els: readonly ExcalidrawElement[]) => els.every(isStamp) || els.some((el) => el.locked || el.angle) || els.every((el) => (INK_TYPES.has(el.type) && (!el.customData || isInk(el))) || el.type === "frame" || ("containerId" in el && el.containerId));

/**
 * Puts the selected items in order, or the whole page when less than two are selected. Drawings by hand stay where they are,
 * and so does what was drawn on. Returns how many moved, and how many stayed because of a drawing.
 */
export function tidyPage(api: ExcalidrawImperativeAPI): { moved: number; stayed: number } {
  // a brace goes after its items by itself
  const units = unitsOf(api.getSceneElements().filter((el) => !isBrace(el)));
  const ink = [...units.values()].filter(isDrawing).map((els) => ({ els, pieces: piecesOf(els) }));
  const { selectedElementIds } = api.getAppState();
  const chosen = [...units].filter(([, els]) => !isDrawing(els) && els.some((el) => selectedElementIds[el.id]));
  const some = chosen.length > 1 ? new Set(chosen.map(([key]) => key)) : null;
  let stayed = 0;

  const items = [...units].map(([id, els]): TidyItem => {
    const box = boxOf(els);
    if (isDrawing(els)) return { id, box, fixed: true, pieces: piecesOf(els) };
    const own = els.filter((el) => !isNote(el));
    const math = own.length === 1 ? getMathData(own[0]) : null;
    const marked = ink.some(({ pieces }) => pieces.some((p) => own.some((el) => touch(boxOf([el]), p))));
    if (marked && (!some || some.has(id))) stayed++;
    const sign = math && signAt(math);
    return {
      id,
      box,
      fixed: marked || (some !== null && !some.has(id)),
      ...(math ? { sign: sign === null ? null : own[0].x - box.x + (sign * own[0].width) / math.baseWidth, opens: atRelation(withoutColors(math.latex))?.left === "" } : {}),
    };
  });
  const moves = tidy(items, { line: loadSetting("tidyLine"), part: loadSetting("tidyPart") });
  if (moves.size) {
    const home = new Map([...units].flatMap(([key, els]) => els.map((el) => [el.id, key] as const)));
    api.updateScene({
      elements: api.getSceneElementsIncludingDeleted().map((el) => {
        const move = !el.isDeleted && moves.get(home.get(el.id) ?? "");
        return move ? newElementWith(el, { x: el.x + move.dx, y: el.y + move.dy }) : el;
      }),
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
  }
  return { moved: moves.size, stayed };
}
