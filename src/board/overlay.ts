import { useEffect, useReducer, useRef, type KeyboardEvent as Key, type WheelEvent as Wheel } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { Point } from "./placement";

/** What the layers that lie over the board share (a space, stamps, the style brush). */

/** Scrolling and zooming go on to the board. */
export const passWheel = (e: Wheel) => void document.querySelector(".excalidraw canvas.interactive")?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent));

export function scenePoint(api: ExcalidrawImperativeAPI, e: { clientX: number; clientY: number }): Point {
  const s = api.getAppState();
  return { x: (e.clientX - s.offsetLeft) / s.zoom.value - s.scrollX, y: (e.clientY - s.offsetTop) / s.zoom.value - s.scrollY };
}

/** Places of the board as "x,y" on the screen, for an SVG over it. */
export function onScreen(api: ExcalidrawImperativeAPI, line: readonly Point[]): string[] {
  const { scrollX, scrollY, zoom } = api.getAppState();
  return line.map((p) => `${(p.x + scrollX) * zoom.value},${(p.y + scrollY) * zoom.value}`);
}
/** Draws again when the board changes or moves. */
export function useBoardChanges(api: ExcalidrawImperativeAPI) {
  const [, changed] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const off = [api.onChange(changed), api.onScrollChange(() => queueMicrotask(changed))];
    return () => off.forEach((f) => f());
  }, [api]);
}

/** The keyboard stays with the board after a click on a bar, so Ctrl+Z works right away. */
export const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();
/** For a bar with fields: a button of it gets what was typed, because the field is left before the click. */
export const leaveField = (e: { target: EventTarget; preventDefault: () => void }) => {
  if ((e.target as Element).closest("input, select")) return;
  e.preventDefault();
  focusBoard();
};
const board = () => document.querySelector<HTMLElement>(".excalidraw-container");
export const focusBoard = () => board()?.focus();
/** For a field in a bar: Enter is the end of typing, and no key gets to the board. */
export const leaveOnEnter = (e: Key) => {
  e.stopPropagation();
  if (e.key === "Enter") focusBoard();
};
/** Events that we made for Excalidraw. Our own menus and shortcuts let them through. */
export const PASSED = new WeakSet<Event>();
/** What Excalidraw has only as keys of the canvas. */
export const pressKey = (key: string, code: string, ctrl = false) => {
  const event = new KeyboardEvent("keydown", { key, code, shiftKey: key === "Z", ctrlKey: ctrl, metaKey: ctrl, bubbles: true, cancelable: true });
  PASSED.add(event);
  board()?.dispatchEvent(event);
};
export const pressUndo = (redo = false) => pressKey(redo ? "Z" : "z", "KeyZ", true);
/** As if Ctrl+C was pressed. Chrome gives it up when no text is selected, unless the page says that it has something to copy. */
export function copySelected(): boolean {
  focusBoard();
  const allow = (e: Event) => e.preventDefault();
  document.addEventListener("beforecopy", allow);
  const done = document.execCommand("copy");
  document.removeEventListener("beforecopy", allow);
  return done;
}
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
