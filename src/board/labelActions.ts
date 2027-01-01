import { CaptureUpdateAction, convertToExcalidrawElements, FONT_FAMILY, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { isForce } from "../forces/forces";
import type { Drawn } from "../geo/fromDrawing";
import { polyline } from "../instruments/draw";
import { curved, type Line } from "../sim/circles/trace";
import { isMeasure } from "../instruments/geometry";
import { around, INK_TYPES } from "./ink";
import { isInk, lineOf, selectionWith } from "./inkActions";
import { drawingsOf, textPlace, toggled, type Drawing, type Labels } from "./labels";
import { followed } from "./fill";
import { isFill, isNote } from "./sceneUtils";
import type { Point } from "./placement";
import { toScale } from "./toScale";

/**
 * Names and sizes on a shape that was drawn. A shape and its labels are a group of their own, inside the one that the shape
 * may already be in, so they move together, and every label is a normal text with the key of its place.
 */

interface Label { at: string; text: string }
/** Not what the instruments measured, which has no place of its own. */
export const labelOf = (el: ExcalidrawElement): Label | null => (el.customData?.label?.at ? el.customData.label : null);

const SIZE = 22;
/** More corners than this is a curve. The first corner of a closed shape is there twice. */
export const MOST = 9;

/** A shape that wasn't made by a tool, and isn't a part of another drawing. Only the first element of a figure says that it is one. */
export const isDrawn = (scene: readonly ExcalidrawElement[], el: ExcalidrawElement) =>
  !(el.locked || isFill(el) || isMeasure(el) || labelOf(el) || isForce(el) || (isNote(el) && !isInk(el)) || scene.some((x) => x.customData?.kind === "figure" && (x.id === el.id || (x.groupIds.length > 0 && el.groupIds.includes(x.groupIds[0])))));
/** A drawn shape with corners. */
export function hasCorners(scene: readonly ExcalidrawElement[], el: ExcalidrawElement): boolean {
  if (!isDrawn(scene, el)) return false;
  if (el.type === "rectangle" || el.type === "diamond") return true;
  return (el.type === "line" || el.type === "arrow") && !el.customData?.arc && el.points.length <= MOST && (el.points.length < 3 || !el.roundness);
}

/** What of the items can become dynamic geometry: shapes with their letters and lines, and circles. A curved line can't. */
export const shapesOf = (scene: readonly ExcalidrawElement[], items: readonly ExcalidrawElement[]): Drawn[] =>
  items.flatMap((el): Drawn[] => {
    if (hasCorners(scene, el)) return [{ kind: "line", points: lineOf(el), labels: labelsOn(scene, el) }];
    const { x, y, width: w, height: h } = el;
    return el.type === "ellipse" && isDrawn(scene, el) && Math.abs(w - h) < 0.15 * Math.max(w, h) ? [{ kind: "circle", center: { x: x + w / 2, y: y + h / 2 }, r: (w + h) / 4 }] : [];
  });

/** A drawing by hand or a shape. An arrow isn't one, because it's usually a force or a pointer. */
export const isDrawing = (scene: readonly ExcalidrawElement[], el: ExcalidrawElement) => INK_TYPES.has(el.type) && el.type !== "arrow" && isDrawn(scene, el);
/** The lines of what was drawn, in the scene. */
export const drawingOf = (scene: readonly ExcalidrawElement[], items: readonly ExcalidrawElement[]): Line[] =>
  items.filter((el) => isDrawing(scene, el)).map((el) => { const line = lineOf(el).map((p): [number, number] => [p.x, p.y]); return el.type === "line" && el.roundness ? curved(line) : line; });

/** The place of the components of an arrow, which `vectorActions` draws. They are a group with it like its labels, but nobody writes there. */
export const COMPONENTS = "vector";
/** Everything that is a group with a shape: its labels, and the components of an arrow. */
export const matesOf = (scene: readonly ExcalidrawElement[], shape: ExcalidrawElement) => (shape.groupIds.length ? scene.filter((el) => !el.isDeleted && labelOf(el) && el.groupIds[0] === shape.groupIds[0]) : []);
const labelsOf = (scene: readonly ExcalidrawElement[], shape: ExcalidrawElement) => matesOf(scene, shape).filter((el) => labelOf(el)!.at !== COMPONENTS);
/** What is written on a shape, by the place. */
export const labelsOn = (scene: readonly ExcalidrawElement[], shape: ExcalidrawElement) => new Map(labelsOf(scene, shape).map((el) => [labelOf(el)!.at, labelOf(el)!.text]));

export function elementsOf({ lines, circles = [], text }: Drawing, { strokeColor }: { strokeColor: string }): ExcalidrawElement[] {
  const drawn = convertToExcalidrawElements([
    ...lines.map(({ points, dashed }) => ({ ...polyline(points, { color: strokeColor, width: 1.5 }), ...(dashed ? { strokeStyle: "dashed" as const } : {}) })),
    // a very small one is a point
    ...circles.map(({ c, r }) => ({ type: "ellipse" as const, x: c.x - r, y: c.y - r, width: 2 * r, height: 2 * r, strokeColor, strokeWidth: 1.5, roughness: 0, ...(r < 5 ? { backgroundColor: strokeColor, fillStyle: "solid" as const } : {}) })),
  ]);
  if (!text) return drawn;
  const [el] = convertToExcalidrawElements([{ type: "text", x: 0, y: 0, text: text.value, fontSize: SIZE, fontFamily: FONT_FAMILY.Helvetica, strokeColor, textAlign: "center" }]);
  return [...drawn, { ...el, ...textPlace(text.spot, el.width, el.height) }];
}

/** The board with other texts, lines and marks at places of the shape. "" takes one away. `reshaped`: the shape is changed too. null when nothing changes. */
export function labelled(scene: readonly ExcalidrawElement[], id: string, changes: Labels, reshaped?: ExcalidrawElement): ExcalidrawElement[] | null {
  const shape = scene.find((el) => el.id === id && !el.isDeleted);
  if (!shape) return null;
  const old = labelsOf(scene, shape);
  const before = labelsOn(scene, shape);
  const after = new Map([...new Map([...before, ...changes])].filter(([, text]) => text));
  const [was, now] = [drawingsOf(lineOf(shape), before), drawingsOf(lineOf(reshaped ?? shape), after)];
  // a label also moves when a line is added beside it
  const redrawn = new Set([...before.keys(), ...after.keys()].filter((key) => before.get(key) !== after.get(key) || JSON.stringify(was.get(key)) !== JSON.stringify(now.get(key))));
  if (!redrawn.size && !reshaped) return null;
  const gone = old.filter((el) => redrawn.has(labelOf(el)!.at));
  const made = [...redrawn].flatMap((at) => (now.has(at) ? elementsOf(now.get(at)!, shape).map((el) => ({ el, label: { at, text: after.get(at)! } })) : []));
  // the group of the labels begins with the first one, and ends with the last
  const mates = matesOf(scene, shape).length;
  const groupIds = !mates ? [crypto.randomUUID(), ...shape.groupIds] : made.length || gone.length < mates ? shape.groupIds : shape.groupIds.slice(1);
  const data = { note: true, ...(isInk(shape) ? { ink: true } : {}) };
  return scene.flatMap((el) => {
    if (gone.includes(el)) return [newElementWith(el, { isDeleted: true })];
    return el.id === id ? [newElementWith(reshaped ?? el, { groupIds }), ...made.map((m) => ({ ...m.el, groupIds, customData: { ...data, label: m.label }, index: null }) as ExcalidrawElement)] : [el];
  });
}

/** Writes on a shape, in one step of undo. What fills a shape that is changed changes with it, and so do the dimensions between its corners. */
export function setLabels(api: ExcalidrawImperativeAPI, id: string, changes: Labels, reshaped?: ExcalidrawElement) {
  const scene = api.getSceneElementsIncludingDeleted();
  const made = labelled(scene, id, changes, reshaped);
  if (!made) return;
  const shape = scene.find((el) => el.id === id)!;
  const follows = (el: ExcalidrawElement) => !el.isDeleted && el.id !== id && el.groupIds.length > 0 && el.groupIds.at(-1) === shape.groupIds.at(-1);
  const after = (el: ExcalidrawElement) => onPoints(el, followed(lineOf(el), lineOf(shape), lineOf(reshaped!)));
  const elements = !reshaped ? made
    : made.filter((el) => el.customData?.dimension && follows(el)).reduce((all, el) => labelled(all, el.id, new Map(), after(el)) ?? all, made.map((el) => (isFill(el) && follows(el) ? after(el) : el)));
  // it can be saved when something else is already selected
  const selected = api.getAppState().selectedElementIds[id];
  api.updateScene({ elements, ...(selected ? { appState: selectionWith(elements, new Set([id])) as AppState } : {}), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}

/** Adds a line such as a height or a circle, or takes it away. Throws a message for the teacher. */
export function toggleLine(api: ExcalidrawImperativeAPI, id: string, key: string) {
  const scene = api.getSceneElements();
  const shape = scene.find((el) => el.id === id);
  if (shape) setLabels(api, id, toggled(lineOf(shape), labelsOn(scene, shape), key));
}

/** The same drawing with another line. */
export const onPoints = (el: ExcalidrawElement, line: readonly Point[]): ExcalidrawElement => {
  const [{ x, y }] = line;
  return newElementWith(el, { ...around(line), x, y, points: line.map((p) => [p.x - x, p.y - y]), angle: 0 } as object);
};

/** Draws the shape again by the sizes that are written on it. Throws a message for the teacher. */
export function drawToScale(api: ExcalidrawImperativeAPI, id: string) {
  const scene = api.getSceneElements();
  const el = scene.find((x) => x.id === id);
  if (!el) return;
  const kind = el.type === "rectangle" || el.type === "diamond" ? el.type : null;
  const now = toScale(lineOf(el), labelsOn(scene, el), kind);
  const between = (i: number, j: number) => Math.hypot(now[i].x - now[j].x, now[i].y - now[j].y);
  let next: ExcalidrawElement;
  if (kind) {
    const [width, height] = kind === "rectangle" ? [between(0, 1), between(1, 2)] : [between(1, 3), between(0, 2)];
    next = newElementWith(el, { width, height, x: el.x + (el.width - width) / 2, y: el.y + (el.height - height) / 2 });
  } else {
    next = onPoints(el, now);
  }
  setLabels(api, id, new Map(), next);
}
