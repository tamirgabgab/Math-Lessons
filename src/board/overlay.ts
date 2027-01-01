import { useEffect, useReducer, useRef, type KeyboardEvent as Key, type WheelEvent as Wheel } from "react";
import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { Point } from "./placement";

/** What the layers that lie over the board share (a space, stamps, the style brush). */

/** Scrolling and zooming go on to the board. */
export const passWheel = (e: Wheel) => void document.querySelector(".excalidraw canvas.interactive")?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent));

export function scenePoint(api: ExcalidrawImperativeAPI, e: { clientX: number; clientY: number }): Point {
  const s = api.getAppState();
  return { x: (e.clientX - s.offsetLeft) / s.zoom.value - s.scrollX, y: (e.clientY - s.offsetTop) / s.zoom.value - s.scrollY };
}

/** A place of the board on the screen, from the corner of the board. */
export function seenAt(api: ExcalidrawImperativeAPI, p: Point): Point {
  const { scrollX, scrollY, zoom } = api.getAppState();
  return { x: (p.x + scrollX) * zoom.value, y: (p.y + scrollY) * zoom.value };
}

/** Events of the mouse that already have the place that they need. */
export const MOVED = new WeakSet<Event>();
/** While something is drawn: as if the mouse was exactly at this place of the board. Excalidraw reads it from the event. */
export function moveMouse(api: ExcalidrawImperativeAPI, e: PointerEvent, to: Point) {
  const s = api.getAppState();
  // with Ctrl it doesn't move the place to the squares of the page or to other items
  const ctrl = s.gridModeEnabled || s.objectsSnapModeEnabled;
  const seen = seenAt(api, to);
  const [x, y] = [seen.x + s.offsetLeft, seen.y + s.offsetTop];
  Object.defineProperties(e, { clientX: { value: x }, clientY: { value: y }, ctrlKey: { value: ctrl }, metaKey: { value: ctrl } });
  // and with Ctrl an arrow isn't tied to the shape that it reaches
  if (e.type === "pointerup" && !s.isBindingEnabled) api.updateScene({ appState: { isBindingEnabled: true } as AppState, captureUpdate: CaptureUpdateAction.NEVER });
  MOVED.add(e);
  if (e.type !== "pointerup") return;
  // Excalidraw skips moves that come in the same frame, and the last one is the one that counts
  const last = new PointerEvent("pointermove", { clientX: x, clientY: y, ctrlKey: ctrl, metaKey: ctrl, pointerId: e.pointerId, pointerType: e.pointerType, buttons: 1, bubbles: true });
  MOVED.add(last);
  e.target!.dispatchEvent(last);
}

/** Places of the board as "x,y" on the screen, for an SVG over it. */
export const onScreen = (api: ExcalidrawImperativeAPI, line: readonly Point[]) => line.map((p) => { const { x, y } = seenAt(api, p); return `${x},${y}`; });
/** Makes one step of undo of what changed without one. Excalidraw leaves out elements that it knows already, so the old ones come back for a moment. */
export function asOneStep(api: ExcalidrawImperativeAPI, old: ReadonlyMap<string, ExcalidrawElement>) {
  const now = api.getSceneElementsIncludingDeleted();
  const changed = (el: ExcalidrawElement) => old.has(el.id) && old.get(el.id)!.version !== el.version;
  if (!now.some(changed)) return;
  const next = now.map((el) => (changed(el) ? { ...el } : el));
  api.updateScene({ elements: now.map((el) => old.get(el.id) ?? el) });
  api.updateScene({ elements: next, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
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
