import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { isMathElement, plainLatex } from "../math/insertEquation";
import { loadSetting } from "../settings";
import { joined } from "../substitute/join";
import { toast } from "../ui/dialogs";
import { PASSED, scenePoint } from "./overlay";
import type { Box } from "./placement";
import { singleSelected } from "./sceneUtils";
import { addUnder } from "./systemActions";
import { boxOf } from "./units";

const loose = (el: ExcalidrawElement | null | undefined): el is ExcalidrawImageElement => isMathElement(el) && !el.angle && !el.locked;

/** An equation that is dropped on another one goes back to its place, and what comes out of the two is written under the other one. With Alt, or when nothing comes out, it's a normal move. */
export function JoinDrag({ api }: { api: ExcalidrawImperativeAPI }) {
  const [frame, setFrame] = useState<Box | null>(null);
  useEffect(() => {
    /** The page as it was when the mouse went down. */
    let before: ExcalidrawElement[] | null = null;
    let found: { id: string; lines: string[] | null } | null = null;
    const show = (next: typeof found) => {
      found = next;
      const el = next?.lines && api.getSceneElements().find((x) => x.id === next.id);
      const s = api.getAppState();
      const box = el && boxOf([el]);
      setFrame(box ? { x: (box.x + s.scrollX) * s.zoom.value, y: (box.y + s.scrollY) * s.zoom.value, width: box.width * s.zoom.value, height: box.height * s.zoom.value } : null);
    };
    const down = (e: PointerEvent) => {
      const free = !before && e.button === 0 && e.target instanceof HTMLCanvasElement && api.getAppState().activeTool.type === "selection";
      before = free ? api.getSceneElementsIncludingDeleted().map((el) => ({ ...el })) : null;
      show(null);
    };
    const move = (e: PointerEvent) => {
      if (!before || !e.buttons) return;
      const el = api.getAppState().selectedElementsAreBeingDragged && !e.altKey ? singleSelected(api) : null;
      const at = scenePoint(api, e);
      const on = loose(el) ? api.getSceneElements().find((x) => x.id !== el.id && loose(x) && at.x >= x.x && at.x <= x.x + x.width && at.y >= x.y && at.y <= x.y + x.height) : undefined;
      if (on?.id === found?.id) return;
      show(on ? { id: on.id, lines: joined(plainLatex(el)!, plainLatex(on)!, loadSetting("joinSimplify")) } : null);
    };
    const up = (e: PointerEvent) => {
      if (PASSED.has(e)) return;
      const [old, target] = [before, found];
      before = null;
      show(null);
      if (!old || !target?.lines || e.altKey) return;
      // Excalidraw still has the last move waiting for the next frame. After it the old places come back, and only then it hears that the button is up: nothing moved
      e.stopImmediatePropagation();
      requestAnimationFrame(() => {
        api.updateScene({ elements: old });
        const end = new PointerEvent("pointerup", e);
        PASSED.add(end);
        (e.target ?? window).dispatchEvent(end);
        window.setTimeout(() => {
          const on = api.getSceneElements().find((x) => x.id === target.id);
          try {
            if (loose(on)) addUnder(api, on, target.lines!);
          } catch (error) {
            toast((error as Error).message, "error");
          }
        });
      });
    };
    const stop = () => { before = null; show(null); };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", stop, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", stop, true);
    };
  }, [api]);
  return frame && <div className="join-target" style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}><span>הצבה כאן</span></div>;
}
