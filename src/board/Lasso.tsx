import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting } from "../settings";
import { gridOf, mostlyWithin } from "./lasso";
import { middle } from "./ink";
import { PASSED, scenePoint } from "./overlay";
import type { Point } from "./placement";
import { itemsAt, selectItem } from "./sceneUtils";
import { boxOf, piecesOf, unitsOf } from "./units";

/** Selecting with a line that is drawn around the items, instead of a rectangle (setting `selectLasso`). It starts on an empty place; Excalidraw sees only a click there. */
export function Lasso({ api }: { api: ExcalidrawImperativeAPI }) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    let line: Point[] | null = null;
    /** Shift: what was selected before stays. */
    let kept: Record<string, boolean> = {};
    const stop = () => { line = null; setShown(""); };
    const down = (e: PointerEvent) => {
      if (line) return stop(); // a second finger
      const s = api.getAppState();
      if (!loadSetting("selectLasso") || e.button !== 0 || PASSED.has(e) || s.activeTool.type !== "selection" || s.editingTextElement) return;
      // over an item or a handle of the selection the cursor of the canvas says so
      if (!(e.target instanceof HTMLCanvasElement) || !["", "auto", "default"].includes(e.target.style.cursor)) return;
      const at = scenePoint(api, e);
      if (itemsAt(api, at)?.some((el) => !el.locked)) return;
      kept = e.shiftKey ? { ...s.selectedElementIds } : {};
      line = [at];
    };
    const move = (e: PointerEvent) => {
      if (!line || PASSED.has(e)) return;
      if (!e.buttons) return stop();
      e.stopImmediatePropagation();
      const s = api.getAppState();
      const [at, last] = [scenePoint(api, e), line[line.length - 1]];
      if (Math.hypot(at.x - last.x, at.y - last.y) * s.zoom.value < 4) return;
      line.push(at);
      setShown(line.map((p) => `${(p.x + s.scrollX) * s.zoom.value},${(p.y + s.scrollY) * s.zoom.value}`).join(" "));
    };
    const up = () => {
      const drawn = line;
      stop();
      if (!drawn || drawn.length < 3) return;
      // Excalidraw ends its click first, which leaves nothing selected
      window.setTimeout(() => {
        const scene = api.getSceneElements();
        const chosen = [...unitsOf(scene).values()].filter((els) => !els.some((el) => el.locked)
          && (els.some((el) => kept[el.id]) || mostlyWithin(els.flatMap((el) => ("points" in el ? piecesOf([el]).map(middle) : gridOf(boxOf([el])))), drawn)));
        if (chosen.length) selectItem(api, chosen.flat());
      });
    };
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
  return shown && <svg className="lasso"><polygon points={shown} /></svg>;
}
