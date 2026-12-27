import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getMathData, renderEquation, type EquationValue } from "../math/insertEquation";
import { rowsOf, systemOf } from "../math/parts";
import { loadSetting } from "../settings";
import { withRoom } from "./changeItems";
import { freed, selectionWith } from "./inkActions";
import { ensureVisible, isNote } from "./sceneUtils";
import { addFile, redrawn } from "./svgElement";
import { boxOf, unitsOf } from "./units";

/** Lines that become one system, a system that becomes lines, and a long line in two rows. Each is one step of undo, and what is under the item moves down when it needs the room. */

function put(api: ExcalidrawImperativeAPI, elements: ExcalidrawElement[], ids: readonly string[]) {
  api.updateScene({ elements, appState: selectionWith(elements, new Set(ids)) as AppState, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  api.addFiles([]); // draws the new picture now, and not half a second later
  ensureVisible(api, elements.filter((el) => ids.includes(el.id)));
}
/** The same equation with another picture, from the same top. */
const redraw = (api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement, value: EquationValue) => {
  const { rendered, data } = renderEquation(value);
  return redrawn(api, el, rendered, data);
};

/** The equations among the selected items, from the top. null: something else is selected with them. */
export function selectedEquations(items: readonly ExcalidrawElement[]): ExcalidrawImageElement[] | null {
  const own = items.filter((el) => !isNote(el));
  return own.length > 1 && own.every((el) => getMathData(el) && !el.angle && !el.locked) ? ([...own].sort((a, b) => a.y - b.y) as ExcalidrawImageElement[]) : null;
}

/** One system in the place of the lines. What was drawn beside the lines that went away stays on the board, by itself. */
export function joinLines(api: ExcalidrawImperativeAPI, lines: readonly ExcalidrawImageElement[]) {
  const [first, ...rest] = lines;
  const next = redraw(api, first, { ...getMathData(first)!, latex: systemOf(lines.map((el) => getMathData(el)!.latex)), mark: undefined, from: undefined, broken: undefined });
  const alone = new Set([...unitsOf(api.getSceneElements()).values()].filter((els) => rest.some((el) => els.includes(el))).flat().filter(isNote));
  const all = boxOf(lines);
  const scene = api.getSceneElementsIncludingDeleted().map((el) => {
    if (rest.some((x) => x.id === el.id)) return newElementWith(el, { isDeleted: true });
    if (alone.has(el)) return freed(el, rest);
    // the system has the room of all the lines
    return el.id === first.id ? newElementWith(el, { height: all.y + all.height - el.y }) : el;
  });
  put(api, withRoom(scene, new Map([[first.id, next]])), [first.id]);
}

/** The rows of a system as equations of their own. */
export function splitSystem(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement) {
  const math = getMathData(el)!;
  const [latex, ...rest] = rowsOf(math.latex)!;
  const { fontSize, color, number } = math;
  const first = redraw(api, el, { latex, fontSize, color, number });
  const scale = el.width / math.baseWidth;
  const x = first.x + (getMathData(first)!.lead ?? 0) * scale;
  let y = first.y + first.height;
  const more = convertToExcalidrawElements(rest.map((row) => {
    const { rendered, data } = renderEquation({ latex: row, fontSize, color });
    const top = y + loadSetting("lineGap");
    y = top + rendered.height * scale;
    return { type: "image" as const, fileId: addFile(api, rendered.svg), x, y: top, width: rendered.width * scale, height: rendered.height * scale, status: "saved" as const, customData: data };
  }));
  const room = withRoom(api.getSceneElementsIncludingDeleted(), new Map([[el.id, newElementWith(first, { height: y - first.y })]]));
  put(api, [...room.map((old) => (old.id === el.id ? first : old)), ...more], [el.id, ...more.map((m) => m.id)]);
}

/** A long equation in two rows, or in one again. */
export function breakLine(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement) {
  const math = getMathData(el)!;
  put(api, withRoom(api.getSceneElementsIncludingDeleted(), new Map([[el.id, redraw(api, el, { ...math, broken: !math.broken })]])), [el.id]);
}
/** Wider than a paragraph. */
export const isLong = (el: ExcalidrawElement) => boxOf([el]).width > loadSetting("paragraphWidth");
