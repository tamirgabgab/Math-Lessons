import { useEffect, useRef, useState, type RefObject } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting } from "../settings";

/** The board gets wider only when the hand rests, so that a stroke or a double click is never cut in the middle. */
const REST = 350;
const NOT_WORK = new Set(["hand", "laser"]);

/**
 * The panel beside the board folds to a strip when the work on the board begins: something is drawn or selected there, or an editor opens.
 * `panel` is which panel is there now (another one is never folded), and `writing` the editor that is open. The setting `panelsStay` turns it off.
 */
export function useFold(api: ExcalidrawImperativeAPI | null, canvas: RefObject<HTMLElement | null>, panel: string | null, writing: number | undefined) {
  const [was, setFolded] = useState<string | null>(null);
  const latest = useRef(panel);
  latest.current = panel;
  const fold = () => void (loadSetting("panelsStay") || setFolded(latest.current));

  useEffect(() => {
    if (writing) fold();
  }, [writing]);
  useEffect(() => {
    if (!api) return;
    let [drawing, waiting] = [false, 0];
    const down = (e: PointerEvent) => {
      window.clearTimeout(waiting);
      drawing = e.button === 0 && e.target instanceof HTMLCanvasElement && Boolean(canvas.current?.contains(e.target));
    };
    const up = () => {
      if (!drawing) return;
      const tool = api.getAppState().activeTool.type;
      waiting = window.setTimeout(() => {
        const { selectedElementIds } = api.getAppState();
        if (tool === "selection" ? Object.values(selectedElementIds).some(Boolean) : !NOT_WORK.has(tool)) fold();
      }, REST);
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    return () => {
      window.clearTimeout(waiting);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
    };
  }, [api, canvas]);

  return { folded: panel !== null && was === panel, unfold: () => setFolded(null) };
}
