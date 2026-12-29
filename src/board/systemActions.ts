import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { equationDefaults, getMathData, renderEquation, signAt, type EquationValue, type MathData } from "../math/insertEquation";
import { rowsOf, systemOf } from "../math/parts";
import { loadSetting } from "../settings";
import { withPlace, withRoom } from "./changeItems";
import { freed, selectionWith } from "./inkActions";
import { ensureVisible, isNote, isStudents } from "./sceneUtils";
import type { Box } from "./placement";
import { addFile, redrawn } from "./svgElement";
import { boxOf, unitsOf } from "./units";

/** Lines that become one system, a system that becomes lines, and a long line in two rows. Each is one step of undo, and what is under the item moves down when it needs the room. */

export function put(api: ExcalidrawImperativeAPI, elements: ExcalidrawElement[], ids: readonly string[]) {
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
  const next = redraw(api, first, { ...getMathData(first)!, latex: systemOf(lines.map((el) => getMathData(el)!.latex)), mark: undefined, from: undefined, broken: undefined, student: lines.every(isStudents) ? getMathData(first)!.student : undefined });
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

/** New equations in a column, from this height down. */
export function column(api: ExcalidrawImperativeAPI, rows: readonly EquationValue[], from: { y: number; scale: number; x: (data: MathData) => number }): ExcalidrawElement[] {
  let { y } = from;
  return convertToExcalidrawElements(rows.map((row) => {
    const { rendered, data } = renderEquation(row);
    const [top, height] = [y, rendered.height * from.scale];
    y += height + loadSetting("lineGap");
    return { type: "image" as const, fileId: addFile(api, rendered.svg), x: from.x(data), y: top, width: rendered.width * from.scale, height, status: "saved" as const, customData: data };
  }));
}

/** Equations under a drawing, together with what else was changed in the scene. */
export function putUnder(api: ExcalidrawImperativeAPI, scene: readonly ExcalidrawElement[], drawing: Box, latex: readonly string[]) {
  const gap = loadSetting("lineGap");
  const lines = column(api, latex.map((l) => ({ latex: l, ...equationDefaults() })), { y: drawing.y + drawing.height + gap * 2, scale: 1, x: () => drawing.x });
  put(api, [...withPlace(scene, boxOf(lines), gap), ...lines], lines.map((el) => el.id));
}

/** The rows of a system as equations of their own. */
export function splitSystem(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement) {
  const math = getMathData(el)!;
  const [latex, ...rest] = rowsOf(math.latex)!;
  const { fontSize, color, number } = math;
  const first = redraw(api, el, { latex, fontSize, color, number });
  const scale = el.width / math.baseWidth;
  const x = first.x + (getMathData(first)!.lead ?? 0) * scale;
  const more = column(api, rest.map((row) => ({ latex: row, fontSize, color })), { y: first.y + first.height + loadSetting("lineGap"), scale, x: () => x });
  const all = boxOf([first, ...more]);
  const room = withRoom(api.getSceneElementsIncludingDeleted(), new Map([[el.id, newElementWith(first, { height: all.y + all.height - first.y })]]));
  put(api, [...room.map((old) => (old.id === el.id ? first : old)), ...more], [el.id, ...more.map((m) => m.id)]);
}

/** Lines that come out of an equation, right under it, each with its relation sign under the one above. The last one is selected, to go on from it, and its id comes back. */
export function addUnder(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement, lines: readonly (string | Pick<EquationValue, "latex" | "split">)[]): string {
  const math = getMathData(el)!;
  const scale = el.width / math.baseWidth;
  const sign = signAt(math);
  const more = column(api, lines.map((l) => ({ ...(typeof l === "string" ? { latex: l } : l), fontSize: math.fontSize, color: math.color })), {
    y: el.y + el.height + loadSetting("lineGap"), scale,
    x: (data) => { const own = signAt(data); return el.x + (sign === null || own === null ? (math.lead ?? 0) : sign - own) * scale; },
  });
  put(api, [...withPlace(api.getSceneElementsIncludingDeleted(), boxOf(more), loadSetting("lineGap")), ...more], [more.at(-1)!.id]);
  return more.at(-1)!.id;
}

/** A long equation in two rows, or in one again. */
export function breakLine(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement) {
  const math = getMathData(el)!;
  put(api, withRoom(api.getSceneElementsIncludingDeleted(), new Map([[el.id, redraw(api, el, { ...math, broken: !math.broken })]])), [el.id]);
}
/** Wider than a paragraph. */
export const isLong = (el: ExcalidrawElement) => boxOf([el]).width > loadSetting("paragraphWidth");
