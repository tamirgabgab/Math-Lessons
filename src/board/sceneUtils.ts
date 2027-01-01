import { CaptureUpdateAction, getCommonBounds, viewportCoordsToSceneCoords } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { loadSetting } from "../settings";
import { cornerAt, takeSpot, waitingSpot, type Spot } from "./spot";
import { INK_TYPES } from "./ink";
import { isMeasure } from "../instruments/geometry";
import { boxOf, piecesOf, unitsOf } from "./units";
import { findFreeSpot, lineBelow, overlaps, type Box, type Point } from "./placement";

/** The visible part of the board, in scene coordinates. */
export function viewBox(api: ExcalidrawImperativeAPI): Box {
  const s = api.getAppState();
  // on a small screen the open editor covers the bottom of the board (see .canvas-wrap in app.css)
  const height = Math.min(s.height, document.querySelector(".canvas-wrap")?.clientHeight || s.height);
  return { x: -s.scrollX, y: -s.scrollY, width: s.width / s.zoom.value, height: height / s.zoom.value };
}

const contentBoxes = (elements: readonly ExcalidrawElement[]) => elements.map((el) => boxOf([el]));

/** The selected element, or the figure that is selected as one group. */
function selectedLine(api: ExcalidrawImperativeAPI): readonly ExcalidrawElement[] {
  const s = api.getAppState();
  const groups = Object.keys(s.selectedGroupIds).filter((id) => s.selectedGroupIds[id]);
  if (groups.length === 1) return api.getSceneElements().filter((el) => el.groupIds.includes(groups[0]));
  const one = singleSelected(api);
  return one ? [one] : [];
}

/** Centre for a new item of the given size: the place that was clicked for it, or one without anything on it. */
export function placementCenter(api: ExcalidrawImperativeAPI, width: number, height: number) {
  return takeSpot(api) ?? findFreeSpot(viewBox(api), contentBoxes(api.getSceneElements()), width, height, loadSetting("itemGap"));
}

interface NewItem { align?: "left" | "right"; gap?: number; x?: number; above?: ExcalidrawElement }

/**
 * Top-left corner for a new line of work: right under the selected element (typically the previous
 * step of a solution), or a free spot on screen. A place that was clicked for it comes before both.
 */
export function placeNewItem(api: ExcalidrawImperativeAPI, width: number, height: number, opts?: NewItem): Point {
  const line = lineFrom(api, opts?.above ? null : takeSpot(api), width, height, opts);
  if (line) return line;
  const center = placementCenter(api, width, height);
  return { x: center.x - width / 2, y: center.y - height / 2 };
}
/** Where a new item is going to be, when the place doesn't have to be looked for. The place that was clicked goes on waiting for it. */
export const nextLinePlace = (api: ExcalidrawImperativeAPI, width: number, height: number, opts?: NewItem) => lineFrom(api, waitingSpot(api), width, height, opts);

function lineFrom(api: ExcalidrawImperativeAPI, spot: Spot | null, width: number, height: number, opts?: NewItem): Point | null {
  const exactly = spot && (spot.middle ? { x: spot.x - width / 2, y: spot.y - height / 2 } : cornerAt(spot, width, height, opts?.align));
  const joined = spot?.join && api.getSceneElements().find((el) => el.id === spot.join!.id);
  if (exactly && !joined) return exactly;
  const prev = joined ? [joined] : opts?.above ? [opts.above] : selectedLine(api);
  const others = api.getSceneElements().filter((el) => !prev.some((p) => p.id === el.id));
  // under an equation with a frame the line starts under the equation itself
  const framed = prev.length === 1 && opts?.align !== "right" && prev[0].customData?.frame ? prev[0] : null;
  const x = opts?.x ?? (framed ? framed.x + ((framed.customData!.lead ?? 0) * framed.width) / framed.customData!.baseWidth : undefined);
  const next = prev.length && !prev.some((el) => el.type === "embeddable") ? lineBelow(boxOf(prev), contentBoxes(others), width, height, { gap: loadSetting("lineGap"), ...opts, x, side: spot?.join?.side }) : null;
  return next ?? exactly;
}

/** The pens and the buttons of the selected item, at the bottom of the board. */
const BARS = 118;

/** Scrolls the board so the given (just added) elements are in view, if they aren't already. */
export function ensureVisible(api: ExcalidrawImperativeAPI, elements: readonly ExcalidrawElement[]) {
  const view = viewBox(api);
  const inView = elements.every(
    (el) => el.x >= view.x && el.y >= view.y && el.x + el.width <= view.x + view.width && el.y + el.height <= view.y + view.height,
  );
  if (inView) {
    // the bars at the bottom don't cover what was just added, when a small move is enough
    const { y, height } = boxOf(elements);
    const zoom = api.getAppState().zoom.value;
    const under = Math.min(y + height + BARS / zoom - view.y - view.height, y - view.y - 20 / zoom);
    if (under > 0) api.updateScene({ appState: { scrollY: -view.y - under }, captureUpdate: CaptureUpdateAction.NEVER });
    return;
  }
  if (view.height * api.getAppState().zoom.value >= api.getAppState().height) {
    api.scrollToContent(elements as ExcalidrawElement[], { animate: true });
    return;
  }
  const [x1, y1, x2, y2] = getCommonBounds(elements);
  api.updateScene({
    appState: { scrollX: view.width / 2 - (x1 + x2) / 2, scrollY: view.height / 2 - (y1 + y2) / 2 },
    captureUpdate: CaptureUpdateAction.NEVER,
  });
}

/** The smallest move of the board that shows this box, above the bars. When there is no room for all of it, its end and its right side are shown. */
export function keepInView(api: ExcalidrawImperativeAPI, { x, y, width, height }: Box) {
  const { scrollX, scrollY, zoom } = api.getAppState();
  const view = viewBox(api);
  const edge = 20 / zoom.value;
  const down = y + height + (BARS / zoom.value) - view.y - view.height;
  const across = x + width + edge - view.x - view.width;
  const dy = down > 0 ? down : Math.min(0, Math.max(y - edge - view.y, down));
  const dx = across > 0 ? across : Math.min(0, Math.max(x - edge - view.x, across));
  if (dx || dy) api.updateScene({ appState: { scrollX: scrollX - dx, scrollY: scrollY - dy }, captureUpdate: CaptureUpdateAction.NEVER });
}

/** What is at this point, as the canvas sees it: everything that is selected when the point is inside it, or the item on top. Only the line of an empty shape counts. */
export function itemsAt(api: ExcalidrawImperativeAPI, at: Point): readonly ExcalidrawElement[] | null {
  const { selectedElementIds, zoom } = api.getAppState();
  const near = 8 / zoom.value;
  const spot: Box = { x: at.x - near, y: at.y - near, width: 2 * near, height: 2 * near };
  const scene = api.getSceneElements();
  const chosen = scene.filter((el) => selectedElementIds[el.id]);
  if (chosen.length && overlaps(boxOf(chosen), spot)) return chosen;
  const top = [...scene].reverse().find((el) => {
    if (!piecesOf([el]).some((p) => overlaps(p, spot))) return false;
    if (!["rectangle", "ellipse", "diamond", "frame"].includes(el.type) || (el.type !== "frame" && el.backgroundColor !== "transparent")) return true;
    const b = boxOf([el]);
    return !(at.x - near > b.x && at.y - near > b.y && at.x + near < b.x + b.width && at.y + near < b.y + b.height);
  });
  return top ? ([...unitsOf(scene).values()].find((els) => els.includes(top)) ?? null) : null;
}

/** Selects whole items, ready for the hand. */
export function selectItem(api: ExcalidrawImperativeAPI, els: readonly ExcalidrawElement[]) {
  if (api.getAppState().activeTool.type !== "selection") api.setActiveTool({ type: "selection" });
  api.updateScene({
    // the text inside a shape goes with it
    appState: { selectedElementIds: Object.fromEntries(els.filter((el) => !("containerId" in el && el.containerId)).map((el) => [el.id, true as const])), selectedGroupIds: Object.fromEntries(els.flatMap((el) => el.groupIds.slice(-1)).map((id) => [id, true])), editingGroupId: null },
    captureUpdate: CaptureUpdateAction.NEVER,
  });
}

/** Topmost element (of the given filter) under a screen point. Ignores rotation. */
export function elementAtClientPoint<T extends ExcalidrawElement>(
  api: ExcalidrawImperativeAPI,
  clientX: number,
  clientY: number,
  filter: (el: ExcalidrawElement) => el is T,
): T | null {
  const appState = api.getAppState();
  const { x, y } = viewportCoordsToSceneCoords({ clientX, clientY }, appState);
  const elements = api.getSceneElements();
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (!filter(el)) continue;
    if (x >= el.x && x <= el.x + el.width && y >= el.y && y <= el.y + el.height) return el;
  }
  return null;
}

/** The selected element, if exactly one is selected. An item that is grouped with its notes, or with what was drawn on it, counts as the item. */
export function selectedOf(elements: readonly ExcalidrawElement[], selected: AppState["selectedElementIds"]): ExcalidrawElement | null {
  const ids = Object.keys(selected);
  if (ids.length === 0) return null;
  const chosen = elements.filter((el) => ids.includes(el.id) && (ids.length === 1 || !isNote(el)));
  if (chosen.length !== 1) return null;
  return ids.length === 1 || elements.some((el) => ids.includes(el.id) && (el.customData?.label?.at || isFill(el) || isMeasure(el))) || ["math", "para", "ggb", "photo", "sim"].includes((chosen[0].customData as { kind?: string } | undefined)?.kind ?? "") ? chosen[0] : null;
}
export const singleSelected = (api: ExcalidrawImperativeAPI) => selectedOf(api.getSceneElements(), api.getAppState().selectedElementIds);

/** An area that was filled. It's a group with the lines around it. */
export const isFill = (el: ExcalidrawElement) => Boolean(el.customData?.fill);
/** A line or a shape that was drawn, and not a colour between them, a dimension line or an angle. */
export const isStroke = (el: ExcalidrawElement) => INK_TYPES.has(el.type) && !isFill(el) && !isMeasure(el);
/** An arrow or its text, which explains a part of an equation. */
export const isNote = (el: ExcalidrawElement) => Boolean((el.customData as { note?: boolean } | undefined)?.note);
/** What was written while the student had the mouse, with the time when that turn began. */
export const isStudents = (el: ExcalidrawElement) => el.customData?.student !== undefined;
