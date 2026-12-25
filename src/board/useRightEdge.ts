import { useEffect, type RefObject } from "react";
import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

/**
 * Excalidraw keeps the left edge in place when the canvas changes width. Hebrew work starts on the right,
 * so when the side panel opens the content has to stay fixed to the right edge.
 * `savedWidth` gives the width that the page was saved with.
 */
export function useRightEdge(api: ExcalidrawImperativeAPI | null, canvasRef: RefObject<HTMLDivElement | null>, savedWidth: () => number | undefined) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!api || !canvas) return;
    let width = savedWidth() ?? canvas.clientWidth;
    const observer = new ResizeObserver(() => {
      const delta = canvas.clientWidth - width;
      if (!delta || !canvas.clientWidth) return;
      width = canvas.clientWidth;
      const s = api.getAppState();
      api.updateScene({ appState: { scrollX: s.scrollX + delta / s.zoom.value }, captureUpdate: CaptureUpdateAction.NEVER });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);
}
