import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { isForce } from "../forces/forces";
import { INK_TYPES } from "./ink";
import { byHand, lineOf, selectionWith } from "./inkActions";
import { labelled, labelOf, labelsOn, onPoints } from "./labelActions";
import { turned, turnedAngle, type Turn } from "./transform";

type Scene = readonly ExcalidrawElement[];

/** Drawings with what is written on them. Not a ready figure, a force or an arrow with its components, which know their own direction. */
export const canTurn = (items: Scene) =>
  items.some((el) => INK_TYPES.has(el.type)) && items.every((el) => !el.locked && !el.boundElements?.some((b) => b.type === "text") && !isForce(el) && !el.customData?.vector && (el.type === "text" ? !el.customData || el.customData.label : byHand(el)));

/** The same drawing after the turn. Texts stay upright, and only their places change. */
function afterTurn(el: ExcalidrawElement, turn: Turn, named: boolean): ExcalidrawElement {
  const shape = el.type === "rectangle" || el.type === "diamond";
  // in a mirror the corners go the other way around, and the names know them by their order
  if ("points" in el || (shape && named && turn.kind === "reflect")) {
    return {
      ...onPoints(el, lineOf(el).map((p) => turned(p, turn))),
      ...(shape ? { type: "line", roundness: null, startBinding: null, endBinding: null, startArrowhead: null, endArrowhead: null, lastCommittedPoint: null } : el.type === "arrow" ? { startBinding: null, endBinding: null, ...("elbowed" in el && el.elbowed ? { elbowed: false, fixedSegments: null } : {}) } : {}),
    } as unknown as ExcalidrawElement;
  }
  const middle = turned({ x: el.x + el.width / 2, y: el.y + el.height / 2 }, turn);
  return newElementWith(el, { x: middle.x - el.width / 2, y: middle.y - el.height / 2, ...(el.type === "text" ? {} : { angle: turnedAngle(el.angle, turn) as typeof el.angle }) });
}

/** Turns these drawings, or a copy of them when the first ones stay too. One step of undo. Returns what was turned. */
export function turnDrawing(api: ExcalidrawImperativeAPI, ids: readonly string[], turn: Turn, keep: boolean): string[] {
  let scene: Scene = api.getSceneElementsIncludingDeleted();
  let mine = scene.filter((el) => ids.includes(el.id) && !el.isDeleted);
  if (!mine.length) return [];
  if (keep) {
    const fresh = new Map<string, string>();
    const other = (id: string) => fresh.get(id) ?? fresh.set(id, crypto.randomUUID()).get(id)!;
    mine = mine.map((el) => ({ ...newElementWith(el, { boundElements: null }, true), id: other(el.id), groupIds: el.groupIds.map(other), index: null }) as unknown as ExcalidrawElement);
    scene = [...scene, ...mine];
  }
  for (const el of mine) {
    if (labelOf(el)) continue; // it's written again with its shape
    const named = labelsOn(scene, el).size > 0;
    const next = afterTurn(el, turn, named);
    scene = named ? labelled(scene, el.id, new Map(), next)! : scene.map((x) => (x.id === el.id ? next : x));
  }
  const groups = new Set(mine.flatMap((el) => el.groupIds));
  const now = mine.map((el) => el.id);
  const all = scene.filter((el) => !el.isDeleted && (now.includes(el.id) || el.groupIds.some((g) => groups.has(g)))).map((el) => el.id);
  api.updateScene({ elements: scene, appState: selectionWith(scene, new Set(all)) as AppState, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  return all;
}
