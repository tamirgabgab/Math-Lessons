import { useEffect, useRef, type WheelEvent as Wheel } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { Point } from "./placement";

/** What the layers that lie over the board share (a space, stamps, the style brush). */

/** Scrolling and zooming go on to the board. */
export const passWheel = (e: Wheel) => void document.querySelector(".excalidraw canvas.interactive")?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent));

export function scenePoint(api: ExcalidrawImperativeAPI, e: { clientX: number; clientY: number }): Point {
  const s = api.getAppState();
  return { x: (e.clientX - s.offsetLeft) / s.zoom.value - s.scrollX, y: (e.clientY - s.offsetTop) / s.zoom.value - s.scrollY };
}

/** The keyboard stays with the board after a click on a bar, so Ctrl+Z works right away. */
export const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();
const board = () => document.querySelector<HTMLElement>(".excalidraw-container");
export const focusBoard = () => board()?.focus();
/** Excalidraw has undo and redo only as keys of the canvas. */
export const pressUndo = (redo = false) =>
  board()?.dispatchEvent(new KeyboardEvent("keydown", { key: redo ? "Z" : "z", code: "KeyZ", shiftKey: redo, ctrlKey: true, metaKey: true, bubbles: true, cancelable: true }));
/** Something in the hand of the teacher. It ends with Esc, wherever the focus is, and when another tool is chosen. */
export function useInHand(api: ExcalidrawImperativeAPI, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    api.setActiveTool({ type: "selection" });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector(".modal, .dropdown")) return;
      e.preventDefault();
      e.stopPropagation();
      latest.current();
    };
    window.addEventListener("keydown", onKey, true);
    // the tool that was chosen before is still there for a moment
    let ready = false;
    const off = api.onChange((_, s) => {
      if (s.activeTool.type === "selection") ready = true;
      else if (ready) queueMicrotask(() => latest.current());
    });
    return () => {
      window.removeEventListener("keydown", onKey, true);
      off();
    };
  }, [api]);
}
