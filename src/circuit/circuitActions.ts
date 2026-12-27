import { CaptureUpdateAction, getCommonBounds, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { lineOf } from "../board/inkActions";
import { keepGoto } from "../board/links";
import type { Point } from "../board/placement";
import { ensureVisible, selectItem } from "../board/sceneUtils";
import { findFigure, materialize, resized, type FigureData } from "../probability/materialize";
import { EMPTY, type Circuit } from "./circuit";
import { circuitPicture, STEP } from "./picture";
import { readings, stepsOf, type Readings } from "./solve";

/** The circuit on the board: a normal figure that keeps its circuit, and is drawn again in its place after every change. */

export interface OnBoard {
  circuit: Circuit;
  /** Where the spot (0,0) of the grid is, and how much the teacher enlarged the drawing. */
  origin: Point;
  scale: number;
}
/** The figure as it was before it was rotated. */
function upright(elements: readonly ExcalidrawElement[]): ExcalidrawElement[] {
  const middle = (els: readonly ExcalidrawElement[]) => { const [x1, y1, x2, y2] = getCommonBounds(els); return [(x1 + x2) / 2, (y1 + y2) / 2]; };
  const [cx, cy] = middle(elements);
  return elements.map((el) => {
    const [x, y] = middle([el]);
    const [sin, cos] = [Math.sin(-el.angle), Math.cos(-el.angle)];
    return { ...el, angle: 0 as ExcalidrawElement["angle"], x: el.x + cx - x + (x - cx) * cos - (y - cy) * sin, y: el.y + cy - y + (x - cx) * sin + (y - cy) * cos };
  });
}
/** The grid is never rotated, so a circuit that was is drawn straight when it's opened. */
export function straighten(api: ExcalidrawImperativeAPI, groupId: string) {
  if (findFigure(api, groupId)?.elements.some((el) => el.angle)) writeCircuit(api, groupId, readCircuit(api, groupId).circuit, readCircuit(api, groupId));
}

/** The circuit of a figure. One that isn't there yet starts at the squares of the board. */
export function readCircuit(api: ExcalidrawImperativeAPI, groupId: string): OnBoard {
  const old = findFigure(api, groupId);
  const circuit = old?.data.config.circuit as Circuit | undefined;
  if (!old || !circuit) return { circuit: EMPTY, origin: { x: 0, y: 0 }, scale: 1 };
  const elements = upright(old.elements);
  const [left, , right] = getCommonBounds(elements);
  const scale = old.data.baseWidth > 0 ? (right - left) / old.data.baseWidth : 1;
  const [first] = lineOf(elements.find((el) => el.customData?.kind === "figure")!);
  const [x, y] = circuit.parts[0].a;
  return { circuit, origin: { x: first.x - x * STEP * scale, y: first.y - y * STEP * scale }, scale };
}

/** The solution, and what keeps it from being found. */
export function solved(circuit: Circuit): { answers: Readings | null; error: string } {
  if (!circuit.solved) return { answers: null, error: "" };
  try {
    return { answers: readings(circuit), error: "" };
  } catch (e) {
    return { answers: null, error: (e as Error).message };
  }
}
function lettersOf(circuit: Circuit) {
  try {
    return circuit.lettered ? stepsOf(circuit).letters : [];
  } catch {
    return [];
  }
}

/** Draws the circuit in its place, in one step of undo. One without parts goes away. */
export function writeCircuit(api: ExcalidrawImperativeAPI, groupId: string, circuit: Circuit, { origin, scale }: OnBoard) {
  const old = findFigure(api, groupId);
  const natural = materialize(circuitPicture(circuit, solved(circuit).answers, lettersOf(circuit)), groupId);
  const [left, , right] = getCommonBounds(natural);
  const data = keepGoto<FigureData>(old?.elements.find((el) => el.customData?.kind === "figure"), { kind: "figure", tool: "wires", config: { circuit }, baseWidth: right - left });
  const placed = natural.map((el, i) => {
    const big = resized(el, scale);
    return { ...big, x: big.x + origin.x, y: big.y + origin.y, groupIds: old?.groupIds ?? [groupId], ...(i ? {} : { customData: data }) } as ExcalidrawElement;
  });
  const scene = api.getSceneElementsIncludingDeleted();
  const gone = new Set(old?.elements.map((el) => el.id));
  const at = old ? scene.findIndex((el) => gone.has(el.id)) : scene.length;
  const rest = scene.map((el) => (gone.has(el.id) ? newElementWith(el, { isDeleted: true }) : el));
  api.updateScene({ elements: [...rest.slice(0, at), ...placed, ...rest.slice(at)], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}

/** The board moves so that the circuit is seen beside the panel. */
export function showCircuit(api: ExcalidrawImperativeAPI, groupId: string) {
  const figure = findFigure(api, groupId);
  if (figure) ensureVisible(api, figure.elements);
}

export function selectCircuit(api: ExcalidrawImperativeAPI, groupId: string) {
  const figure = findFigure(api, groupId);
  if (figure) selectItem(api, figure.elements);
}
