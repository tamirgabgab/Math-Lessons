import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { writingAt, type Stroke } from "./handwriting";
import { around, closed, touches } from "./ink";
import { byHand, lineOf } from "./inkActions";
import { scenePoint } from "./overlay";
import { itemsAt, selectItem } from "./sceneUtils";

const alone = (el: ExcalidrawElement) => !el.locked && !el.groupIds.length && byHand(el) && !el.customData?.vector;
const isPen = (el: ExcalidrawElement) => el.type === "freedraw" && el.opacity === 100 && alone(el); // the marker isn't writing
/** A minus, the line of a fraction, or a stroke that was straightened. */
const isLine = (el: ExcalidrawElement) => el.type === "line" && el.points.length === 2 && alone(el);

/** What was selected here last. */
let picked: ReadonlySet<string> = new Set();

/** Selects the word that was clicked, or its whole row. false: no writing by hand is there. */
export function selectWriting(api: ExcalidrawImperativeAPI, e: { target: EventTarget; clientX: number; clientY: number }, row: boolean): boolean {
  const { activeTool, zoom } = api.getAppState();
  if (activeTool.type !== "selection" || !(e.target instanceof HTMLCanvasElement)) return false;
  const [scene, at] = [api.getSceneElements(), scenePoint(api, e)];
  const hit = [...scene].reverse().find((el) => isPen(el) && touches(lineOf(el), at, 8 / zoom.value + el.strokeWidth));
  // a text or another item may be on top of it
  if (!hit || !(itemsAt(api, at)?.some(isPen) ?? true)) return false;
  const strokes = scene.filter((el) => isPen(el) || isLine(el)).map((el): Stroke => {
    const points = lineOf(el);
    const box = around(points);
    return { id: el.id, box, closed: closed({ type: "freedraw", points }, box) };
  });
  picked = new Set(writingAt(strokes, hit.id, row));
  selectItem(api, scene.filter((el) => picked.has(el.id)));
  return true;
}

/** What is selected is a word or a row of handwriting, and not items to line up. */
export const onlyWriting = (api: ExcalidrawImperativeAPI) => Object.keys(api.getAppState().selectedElementIds).every((id) => picked.has(id));
