import { useEffect, type RefObject } from "react";
import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { lineOf } from "./inkActions";
import { penLine, smooth } from "./pens";
import { shapeOf } from "./Straighten";

/** A pen with a dashed line, or with an arrow at its end: what was drawn becomes such a line when the button is up. Excalidraw draws a free line only whole. */
export function usePenLine(api: ExcalidrawImperativeAPI | null, wrap: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const box = wrap.current;
    if (!api || !box || !on) return;
    const up = () => {
      const { currentItemStrokeColor: color, currentItemStrokeWidth: width, currentItemOpacity } = api.getAppState();
      const kind = currentItemOpacity < 100 ? "solid" : penLine(color, width);
      const old = api.getSceneElements().find((el) => el.id === id);
      const points = old && kind !== "solid" && smooth(lineOf(old), kind);
      if (!old || !points) return;
      const made = { ...shapeOf(old, { kind: kind === "arrow" ? "arrow" : "curve", points, arc: false }), strokeStyle: kind === "dashed" ? "dashed" : "solid", roundness: { type: 2 } };
      // the same id, so that everything that follows a new drawing goes on with it, and the step of undo that it already has is of the new line
      const next = { ...made, id: old.id, index: old.index, version: old.version + 1 } as typeof old;
      api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((el) => (el.id === id ? next : el)), captureUpdate: CaptureUpdateAction.NEVER });
    };
    let id: string | undefined;
    const down = (e: PointerEvent) => {
      window.removeEventListener("pointerup", up);
      if (!(e.target instanceof HTMLCanvasElement) || e.button !== 0 || api.getAppState().activeTool.type !== "freedraw") return;
      // after Excalidraw's own listeners, so that the drawing is finished when it's changed
      window.setTimeout(() => {
        id = api.getAppState().newElement?.id;
        if (id) window.addEventListener("pointerup", up, { once: true });
      });
    };
    box.addEventListener("pointerdown", down, true);
    return () => {
      box.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up);
    };
  }, [api, wrap, on]);
}
