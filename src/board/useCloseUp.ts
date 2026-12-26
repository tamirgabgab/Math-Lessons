import { useCallback, useRef, useState } from "react";
import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { boxOf, unitsOf } from "./units";

type View = Pick<AppState, "scrollX" | "scrollY" | "zoom">;
/** An equation of one letter doesn't have to fill the whole wall. */
const MOST = 6;
/** The part of the screen that an item may fill: the pens and the buttons of the item need the rest. */
const [WIDE, HIGH] = [0.92, 0.66];

/** The board gets close to one item, and goes back to exactly where it was. */
export function useCloseUp(api: ExcalidrawImperativeAPI | null) {
  const before = useRef<View | null>(null);
  const [close, setClose] = useState(false);

  const show = useCallback((view: View) => api?.updateScene({ appState: view as AppState, captureUpdate: CaptureUpdateAction.NEVER }), [api]);
  const back = useCallback(() => {
    if (before.current) show(before.current);
    before.current = null;
    setClose(false);
  }, [show]);
  const zoomTo = (el: ExcalidrawElement) => {
    if (!api) return;
    const all = [...unitsOf(api.getSceneElements()).values()];
    const box = boxOf(all.find((els) => els.some((x) => x.id === el.id)) ?? [el]);
    const s = api.getAppState();
    const height = Math.min(s.height, document.querySelector(".canvas-wrap")?.clientHeight || s.height);
    const zoom = Math.min(MOST, (s.width * WIDE) / box.width, (height * HIGH) / box.height);
    before.current ??= { scrollX: s.scrollX, scrollY: s.scrollY, zoom: s.zoom };
    // a little above the middle, because the buttons of the item are under it
    show({ zoom: { value: zoom as AppState["zoom"]["value"] }, scrollX: s.width / zoom / 2 - box.x - box.width / 2, scrollY: (height * 0.46) / zoom - box.y - box.height / 2 });
    setClose(true);
  };
  /** Another page: nothing to go back to. */
  const forget = useCallback(() => {
    before.current = null;
    setClose(false);
  }, []);
  /** The view to save: a lesson never opens again from close. */
  const viewToSave = useCallback((s: AppState): View => before.current ?? s, []);
  return { close, zoomTo, back, forget, viewToSave };
}
