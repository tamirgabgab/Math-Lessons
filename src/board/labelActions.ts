import { CaptureUpdateAction, convertToExcalidrawElements, FONT_FAMILY, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { around } from "./ink";
import { isInk, selectionWith } from "./inkActions";
import { angleMark, isRight, textPlace, type LabelSpot } from "./labels";
import { isNote } from "./sceneUtils";

/**
 * Names and sizes on a shape that was drawn. A shape and its labels are a group of their own, inside the one that the shape
 * may already be in, so they move together, and every label is a normal text with the key of its place.
 */

interface Label { at: string; text: string }
/** Not what the instruments measured, which has no place of its own. */
export const labelOf = (el: ExcalidrawElement): Label | null => (el.customData?.label?.at ? el.customData.label : null);

const SIZE = 22;
/** More corners than this is a curve. The first corner of a closed shape is there twice. */
const MOST = 9;

/** A shape with corners, which wasn't made by a tool. Only the first element of a figure says that it is one. */
export function hasCorners(scene: readonly ExcalidrawElement[], el: ExcalidrawElement): boolean {
  if (el.locked || labelOf(el) || (isNote(el) && !isInk(el)) || scene.some((x) => x.customData?.kind === "figure" && (x.id === el.id || (x.groupIds.length > 0 && el.groupIds.includes(x.groupIds[0]))))) return false;
  if (el.type === "rectangle" || el.type === "diamond") return true;
  return (el.type === "line" || el.type === "arrow") && !el.customData?.arc && el.points.length <= MOST && (el.points.length < 3 || !el.roundness);
}

const labelsOf = (scene: readonly ExcalidrawElement[], shape: ExcalidrawElement) => scene.filter((el) => !el.isDeleted && labelOf(el) && el.groupIds[0] === shape.groupIds[0]);
/** What is written on a shape, by the place. */
export const labelsOn = (scene: readonly ExcalidrawElement[], shape: ExcalidrawElement) => new Map(shape.groupIds.length ? labelsOf(scene, shape).map((el) => [labelOf(el)!.at, labelOf(el)!.text]) : []);

/** Writes a text at a place of the shape, instead of what was there. "" takes it away. One step of undo. */
export function setLabel(api: ExcalidrawImperativeAPI, id: string, spot: LabelSpot, text: string) {
  const scene = api.getSceneElementsIncludingDeleted();
  const shape = scene.find((el) => el.id === id && !el.isDeleted);
  if (!shape) return;
  if ((labelsOn(scene, shape).get(spot.key) ?? "") === text) return;
  const old = shape.groupIds.length ? labelsOf(scene, shape) : [];
  const gone = old.filter((el) => labelOf(el)!.at === spot.key);

  const made: ExcalidrawElement[] = [];
  if (text) {
    const right = spot.kind === "angle" && isRight(text);
    if (spot.kind === "angle") {
      const line = angleMark(spot, right);
      made.push(...convertToExcalidrawElements([{ type: "line", ...around(line), x: line[0].x, y: line[0].y, points: line.map((p) => [p.x - line[0].x, p.y - line[0].y]), strokeColor: shape.strokeColor, strokeWidth: 1.5, roughness: 0 }] as unknown as Parameters<typeof convertToExcalidrawElements>[0]));
    }
    if (!right) {
      const [el] = convertToExcalidrawElements([{ type: "text", x: 0, y: 0, text, fontSize: SIZE, fontFamily: FONT_FAMILY.Helvetica, strokeColor: shape.strokeColor, textAlign: "center" }]);
      made.push({ ...el, ...textPlace(spot, el.width, el.height) });
    }
  }
  // the group of the labels begins with the first one, and ends with the last
  const groupIds = !old.length ? [crypto.randomUUID(), ...shape.groupIds] : made.length || gone.length < old.length ? shape.groupIds : shape.groupIds.slice(1);
  const customData = { note: true, ...(isInk(shape) ? { ink: true } : {}), label: { at: spot.key, text } };
  const elements = scene.flatMap((el) => {
    if (gone.includes(el)) return [newElementWith(el, { isDeleted: true })];
    return el.id === id ? [newElementWith(el, { groupIds }), ...made.map((m) => ({ ...m, groupIds, customData, index: null }) as ExcalidrawElement)] : [el];
  });
  // it can be saved when something else is already selected
  const selected = api.getAppState().selectedElementIds[id];
  api.updateScene({ elements, ...(selected ? { appState: selectionWith(elements, new Set([id])) as AppState } : {}), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}
