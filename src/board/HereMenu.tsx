import { useEffect, useRef } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { Dropdown, type MenuSection } from "../ui/Menu";
import type { Point } from "./placement";
import { focusBoard, PASSED } from "./overlay";

/** A place on the board that was clicked with the right button, on the screen and in the scene. */
export interface Here { client: Point; scene: Point; /** What is there, and is selected now. Missing: nothing. */ item?: readonly ExcalidrawElement[] }

/** What can be done at an empty place, or with the item that is there. The last row opens the menu that the canvas itself has. */
export function HereMenu({ here, sections, onClose }: { here: Here; sections: MenuSection[]; onClose: () => void }) {
  return (
    <Dropdown
      label={here.item ? "פעולות על הפריט" : "הוספה במקום הזה"}
      anchor={new DOMRect(here.client.x, here.client.y, 0, 0)}
      sections={sections}
      onClose={(refocus) => {
        onClose();
        if (refocus) focusBoard();
      }}
    />
  );
}

/** Where the next item will go, while an editor or a tool is open for it. */
export function HereMark({ api, at }: { api: ExcalidrawImperativeAPI; at: Point }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const draw = () => {
      const s = api.getAppState();
      if (!ref.current) return;
      ref.current.style.left = `${(at.x + s.scrollX) * s.zoom.value}px`;
      ref.current.style.top = `${(at.y + s.scrollY) * s.zoom.value}px`;
    };
    draw();
    const off = [api.onChange(draw), api.onScrollChange(() => queueMicrotask(draw))];
    return () => off.forEach((f) => f());
  }, [api, at]);
  return <div ref={ref} className="here-mark" aria-hidden="true" />;
}

export function openCanvasMenu({ x, y }: Point) {
  const canvas = document.querySelector(".excalidraw canvas.interactive");
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 });
  PASSED.add(event);
  canvas?.dispatchEvent(event);
}
