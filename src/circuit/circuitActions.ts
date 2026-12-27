import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { ensureVisible, selectItem } from "../board/sceneUtils";
import { findFigure } from "../probability/materialize";
import { isTurned, placeOf, redraw, type Place } from "../probability/redraw";
import { EMPTY, type Circuit } from "./circuit";
import { circuitPicture, STEP } from "./picture";
import { readings, stepsOf, type Readings } from "./solve";

/** The circuit on the board: a normal figure that keeps its circuit, and is drawn again in its place after every change. */

export interface OnBoard extends Place {
  circuit: Circuit;
}
/** The grid is never rotated, so a circuit that was is drawn straight when it's opened. */
export function straighten(api: ExcalidrawImperativeAPI, groupId: string) {
  if (isTurned(api, groupId)) writeCircuit(api, groupId, readCircuit(api, groupId).circuit, readCircuit(api, groupId));
}

/** The circuit of a figure. One that isn't there yet starts at the squares of the board. */
export function readCircuit(api: ExcalidrawImperativeAPI, groupId: string): OnBoard {
  const old = findFigure(api, groupId);
  const circuit = old?.data.config.circuit as Circuit | undefined;
  if (!old || !circuit) return { circuit: EMPTY, origin: { x: 0, y: 0 }, scale: 1 };
  const [x, y] = circuit.parts[0].a;
  return { circuit, ...placeOf(old, [x * STEP, y * STEP]) };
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
export const writeCircuit = (api: ExcalidrawImperativeAPI, groupId: string, circuit: Circuit, place: Place) =>
  redraw(api, groupId, circuitPicture(circuit, solved(circuit).answers, lettersOf(circuit)), { tool: "wires", config: { circuit } }, place);

/** The board moves so that the circuit is seen beside the panel. */
export function showCircuit(api: ExcalidrawImperativeAPI, groupId: string) {
  const figure = findFigure(api, groupId);
  if (figure) ensureVisible(api, figure.elements);
}

export function selectCircuit(api: ExcalidrawImperativeAPI, groupId: string) {
  const figure = findFigure(api, groupId);
  if (figure) selectItem(api, figure.elements);
}
