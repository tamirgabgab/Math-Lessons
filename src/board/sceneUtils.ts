import { CaptureUpdateAction, getCommonBounds, viewportCoordsToSceneCoords } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { loadSetting } from "../settings";
import { boxOf } from "./units";
import { findFreeSpot, lineBelow, type Box } from "./placement";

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

/** Centre for a new item of the given size, without covering anything that's already on the page. */
export function placementCenter(api: ExcalidrawImperativeAPI, width: number, height: number) {
  return findFreeSpot(viewBox(api), contentBoxes(api.getSceneElements()), width, height, loadSetting("itemGap"));
}

/**
 * Top-left corner for a new line of work: right under the selected element (typically the previous
 * step of a solution), or a free spot on screen.
 */
export function placeNewItem(
  api: ExcalidrawImperativeAPI,
  width: number,
  height: number,
  opts?: { align?: "left" | "right"; gap?: number; x?: number; above?: ExcalidrawElement },
) {
  const prev = opts?.above ? [opts.above] : selectedLine(api);
  const others = api.getSceneElements().filter((el) => !prev.some((p) => p.id === el.id));
  // under an equation with a frame the line starts under the equation itself
  const framed = prev.length === 1 && opts?.align !== "right" && prev[0].customData?.frame ? prev[0] : null;
  const x = opts?.x ?? (framed ? framed.x + ((framed.customData!.lead ?? 0) * framed.width) / framed.customData!.baseWidth : undefined);
  const next = prev.length && !prev.some((el) => el.type === "embeddable") ? lineBelow(boxOf(prev), contentBoxes(others), width, height, { gap: loadSetting("lineGap"), ...opts, x }) : null;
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

/** The selected element, if exactly one is selected. An equation that is grouped with its notes counts as the equation. */
export function selectedOf(elements: readonly ExcalidrawElement[], selected: AppState["selectedElementIds"]): ExcalidrawElement | null {
  const ids = Object.keys(selected);
  if (ids.length === 0) return null;
  const chosen = elements.filter((el) => ids.includes(el.id) && (ids.length === 1 || !isNote(el)));
  if (chosen.length !== 1) return null;
  return ids.length === 1 || ["math", "para"].includes((chosen[0].customData as { kind?: string } | undefined)?.kind ?? "") ? chosen[0] : null;
}
export const singleSelected = (api: ExcalidrawImperativeAPI) => selectedOf(api.getSceneElements(), api.getAppState().selectedElementIds);

/** An arrow or its text, which explains a part of an equation. */
export const isNote = (el: ExcalidrawElement) => Boolean((el.customData as { note?: boolean } | undefined)?.note);
