import { CaptureUpdateAction, getCommonBounds, viewportCoordsToSceneCoords } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { findFreeSpot, lineBelow, type Box } from "./placement";

/** The visible part of the board, in scene coordinates. */
export function viewBox(api: ExcalidrawImperativeAPI): Box {
  const s = api.getAppState();
  // on a small screen the open editor covers the bottom of the board (see .canvas-wrap in app.css)
  const height = Math.min(s.height, document.querySelector(".canvas-wrap")?.clientHeight || s.height);
  return { x: -s.scrollX, y: -s.scrollY, width: s.width / s.zoom.value, height: height / s.zoom.value };
}

/** Centre for a new item of the given size, without covering anything that's already on the page. */
export function placementCenter(api: ExcalidrawImperativeAPI, width: number, height: number) {
  return findFreeSpot(viewBox(api), api.getSceneElements(), width, height);
}

/**
 * Top-left corner for a new line of work: right under the selected element (typically the previous
 * step of a solution), or a free spot on screen.
 */
export function placeNewItem(
  api: ExcalidrawImperativeAPI,
  width: number,
  height: number,
  opts?: { align?: "left" | "right"; gap?: number },
) {
  const prev = singleSelected(api);
  const next = prev && prev.type !== "embeddable" ? lineBelow(prev, api.getSceneElements(), width, height, opts) : null;
  if (next) return next;
  const center = placementCenter(api, width, height);
  return { x: center.x - width / 2, y: center.y - height / 2 };
}

/** Scrolls the board so the given (just added) elements are in view, if they aren't already. */
export function ensureVisible(api: ExcalidrawImperativeAPI, elements: readonly ExcalidrawElement[]) {
  const view = viewBox(api);
  const inView = elements.every(
    (el) => el.x >= view.x && el.y >= view.y && el.x + el.width <= view.x + view.width && el.y + el.height <= view.y + view.height,
  );
  if (inView) return;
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

/** The single selected element, if exactly one is selected. */
export function singleSelected(api: ExcalidrawImperativeAPI): ExcalidrawElement | null {
  const ids = Object.keys(api.getAppState().selectedElementIds);
  if (ids.length !== 1) return null;
  return api.getSceneElements().find((el) => el.id === ids[0]) ?? null;
}
