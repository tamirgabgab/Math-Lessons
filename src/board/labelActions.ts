import { CaptureUpdateAction, convertToExcalidrawElements, FONT_FAMILY, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { isForce } from "../forces/forces";
import { polyline } from "../instruments/draw";
import { isInk, lineOf, selectionWith } from "./inkActions";
import { drawingsOf, textPlace, toggled, type Drawing, type Labels } from "./labels";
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
  if (el.locked || labelOf(el) || isForce(el) || (isNote(el) && !isInk(el)) || scene.some((x) => x.customData?.kind === "figure" && (x.id === el.id || (x.groupIds.length > 0 && el.groupIds.includes(x.groupIds[0]))))) return false;
  if (el.type === "rectangle" || el.type === "diamond") return true;
  return (el.type === "line" || el.type === "arrow") && !el.customData?.arc && el.points.length <= MOST && (el.points.length < 3 || !el.roundness);
}

/** The place of the components of an arrow, which `vectorActions` draws. They are a group with it like its labels, but nobody writes there. */
export const COMPONENTS = "vector";
/** Everything that is a group with a shape: its labels, and the components of an arrow. */
export const matesOf = (scene: readonly ExcalidrawElement[], shape: ExcalidrawElement) => (shape.groupIds.length ? scene.filter((el) => !el.isDeleted && labelOf(el) && el.groupIds[0] === shape.groupIds[0]) : []);
const labelsOf = (scene: readonly ExcalidrawElement[], shape: ExcalidrawElement) => matesOf(scene, shape).filter((el) => labelOf(el)!.at !== COMPONENTS);
/** What is written on a shape, by the place. */
export const labelsOn = (scene: readonly ExcalidrawElement[], shape: ExcalidrawElement) => new Map(labelsOf(scene, shape).map((el) => [labelOf(el)!.at, labelOf(el)!.text]));

function elementsOf({ lines, text }: Drawing, { strokeColor }: ExcalidrawElement): ExcalidrawElement[] {
  const drawn = convertToExcalidrawElements(lines.map(({ points, dashed }) => ({ ...polyline(points, { color: strokeColor, width: 1.5 }), ...(dashed ? { strokeStyle: "dashed" as const } : {}) })));
  if (!text) return drawn;
  const [el] = convertToExcalidrawElements([{ type: "text", x: 0, y: 0, text: text.value, fontSize: SIZE, fontFamily: FONT_FAMILY.Helvetica, strokeColor, textAlign: "center" }]);
  return [...drawn, { ...el, ...textPlace(text.spot, el.width, el.height) }];
}

/** Writes texts, lines and marks at places of the shape, instead of what was there. "" takes one away. One step of undo. */
export function setLabels(api: ExcalidrawImperativeAPI, id: string, changes: Labels) {
  const scene = api.getSceneElementsIncludingDeleted();
  const shape = scene.find((el) => el.id === id && !el.isDeleted);
  if (!shape) return;
  const old = labelsOf(scene, shape);
  const before = labelsOn(scene, shape);
  const after = new Map([...new Map([...before, ...changes])].filter(([, text]) => text));
  const [was, now] = [before, after].map((labels) => drawingsOf(lineOf(shape), labels));
  // a label also moves when a line is added beside it
  const redrawn = new Set([...before.keys(), ...after.keys()].filter((key) => before.get(key) !== after.get(key) || JSON.stringify(was.get(key)) !== JSON.stringify(now.get(key))));
  if (!redrawn.size) return;
  const gone = old.filter((el) => redrawn.has(labelOf(el)!.at));
  const made = [...redrawn].flatMap((at) => (now.has(at) ? elementsOf(now.get(at)!, shape).map((el) => ({ el, label: { at, text: after.get(at)! } })) : []));
  // the group of the labels begins with the first one, and ends with the last
  const mates = matesOf(scene, shape).length;
  const groupIds = !mates ? [crypto.randomUUID(), ...shape.groupIds] : made.length || gone.length < mates ? shape.groupIds : shape.groupIds.slice(1);
  const data = { note: true, ...(isInk(shape) ? { ink: true } : {}) };
  const elements = scene.flatMap((el) => {
    if (gone.includes(el)) return [newElementWith(el, { isDeleted: true })];
    return el.id === id ? [newElementWith(el, { groupIds }), ...made.map((m) => ({ ...m.el, groupIds, customData: { ...data, label: m.label }, index: null }) as ExcalidrawElement)] : [el];
  });
  // it can be saved when something else is already selected
  const selected = api.getAppState().selectedElementIds[id];
  api.updateScene({ elements, ...(selected ? { appState: selectionWith(elements, new Set([id])) as AppState } : {}), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}

/** Adds a line such as a height, or takes it away. Throws a message for the teacher. */
export function toggleLine(api: ExcalidrawImperativeAPI, id: string, key: string) {
  const scene = api.getSceneElements();
  const shape = scene.find((el) => el.id === id);
  if (shape) setLabels(api, id, toggled(lineOf(shape), labelsOn(scene, shape), key));
}
