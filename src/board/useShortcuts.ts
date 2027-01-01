import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import { useEffect, useRef } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { dialogOpen, isEditable, isTypingTarget, latinKey } from "./boardItems";
import { isBrace } from "./braceActions";
import { actionOf, comboOf, isCanvasKey, isRetired, keysOf, type ActionId } from "./keys";
import { PASSED, pressKey } from "./overlay";
import { singleSelected } from "./sceneUtils";

/** Tools that can be on only while their key is held, by the name that Excalidraw has for them. */
export const HELD_TOOLS = { eraser: "eraser", laser: "laser", select: "selection", marker: "freedraw" } as const;
export type HeldTool = keyof typeof HELD_TOOLS;
/** A key that is held does these only once. */
const ONCE: ReadonlySet<ActionId> = new Set(["wheel", "temp", "fill", "space", "words"]);
/** A key that is down for longer than this was held. */
const HOLD = 300;

interface Handlers {
  run: (id: ActionId) => void;
  /** PageUp and PageDown move between the pages only then; otherwise they scroll the board. */
  presenting: boolean;
  edit: (el: ExcalidrawImageElement) => void;
  /** Deletes the selected lines. false: Excalidraw does it. */
  remove: () => boolean;
  /** What Esc closes on the board itself. */
  escape: (() => void) | null;
  /** Before a tool that may be held: how to go back to the one that is in the hand. "on": it's this one already. */
  borrow: (id: HeldTool) => (() => void) | "on" | null;
  /** The student has the board, and gets all the keys. */
  student: ((e: KeyboardEvent) => void) | null;
}
/** Also while a field of a tool has the focus. */
const ANYWHERE = new Set<ActionId>(["search", "present", "tools"]);

/** The keyboard shortcuts of the board. The list of them is in keys.ts. */
export function useShortcuts(api: ExcalidrawImperativeAPI | null, handlers: Handlers) {
  const latest = useRef({ api, on: handlers });
  latest.current = { api, on: handlers };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { api, on } = latest.current;
      if (on.student) return on.student(e);
      const handled = () => {
        e.preventDefault();
        e.stopPropagation(); // Excalidraw has its own meaning for some of these keys
      };
      // also in a field that was opened meanwhile, and K again and again turns the laser on and off
      if (e.repeat && e.code === held?.code) return handled();
      if (dialogOpen()) return;
      const action = PASSED.has(e) ? null : actionOf(e);
      const run = (id: ActionId) => {
        handled();
        on.run(id);
      };
      if (action && ANYWHERE.has(action) && /^(?:Ctrl|Alt)/.test(keysOf(action))) return run(action);
      if (isTypingTarget(e.target)) return;
      const retired = !PASSED.has(e) && isRetired(e);
      const latin = e.altKey ? null : latinKey(e);
      if (latin) Object.defineProperty(e, "key", { value: latin }); // Excalidraw gets the same event after us
      if (!api || api.getAppState().editingTextElement) return;
      if ((action === "nextPage" || action === "prevPage") && !on.presenting && /^Page/.test(comboOf(e)!)) return;
      // moving a point of a simulation with the arrows
      if (action !== "help" && action !== "nextPage" && action !== "prevPage" && e.target instanceof Element && e.target.closest(".sim-body")) return;
      if (action && e.repeat && ONCE.has(action)) return handled();
      if (action) {
        const { key, code, timeStamp: since } = e;
        const back = action in HELD_TOOLS ? on.borrow(action as HeldTool) : null;
        // a second press of E or K puts the tool away, and that has to wait: it may be held
        const again = back === "on" && isCanvasKey(action);
        held = again ? { code, since, tap: () => pressKey(key, code) } : back && back !== "on" ? { code, since, back } : null;
        if (again) handled();
        else if (!isCanvasKey(action)) run(action); // the canvas knows its own keys
      } else if (retired) handled();
      else if (e.key === "Escape" && on.escape) {
        handled();
        on.escape();
      }
      else if ((e.key === "Delete" || e.key === "Backspace") && !e.ctrlKey && !e.metaKey) {
        // only from the board, and not when a button of a panel has the focus
        const onBoard = e.target === document.body || (e.target instanceof Element && e.target.closest(".excalidraw"));
        if (onBoard && on.remove()) handled();
      }
      else if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
        // Excalidraw would start cropping the image
        const el = singleSelected(api);
        if (!isEditable(el) && !isBrace(el)) return;
        handled();
        on.edit(el);
      }
    };
    // the tool of a key that was held goes back when the key is up, after what is being done with the mouse
    let held: { code: string; since: number; back?: () => void; tap?: () => void } | null = null;
    let pressed = false;
    let waiting: (() => void) | null = null;
    const letGo = (e: Event) => {
      if (!held || (e instanceof KeyboardEvent && e.code !== held.code)) return;
      const { since, back, tap } = held;
      held = null;
      if (e.timeStamp - since < HOLD) tap?.();
      else if (pressed && e.type === "keyup") waiting = back ?? null;
      else back?.();
    };
    const onPointer = (e: PointerEvent) => {
      pressed = e.type === "pointerdown";
      if (pressed || !waiting) return;
      window.setTimeout(waiting); // Excalidraw ends its gesture first
      waiting = null;
    };
    const pointer = ["pointerdown", "pointerup", "pointercancel"] as const;
    // Excalidraw moves with the arrow keys without a step of undo, and then Ctrl+Z took away the item itself.
    // When the key is up, the old places come back for a moment and the move is written as one step
    let before: Map<string, ExcalidrawElement> | null = null;
    const onArrowDown = (e: KeyboardEvent) => {
      const { api } = latest.current;
      if (before || !api || actionOf(e) || !/^Arrow/.test(e.key) || isTypingTarget(e.target) || dialogOpen()) return;
      const s = api.getAppState();
      if (!s.editingTextElement && Object.values(s.selectedElementIds).some(Boolean)) before = new Map(api.getSceneElementsIncludingDeleted().map((el) => [el.id, { ...el }]));
    };
    const onArrowUp = (e: KeyboardEvent) => {
      if (!before || !/^Arrow/.test(e.key)) return;
      const { api } = latest.current;
      const old = before;
      before = null;
      const now = api?.getSceneElementsIncludingDeleted() ?? [];
      if (!api || !now.some((el) => old.has(el.id) && old.get(el.id)!.version !== el.version)) return;
      const moved = now.map((el) => (old.has(el.id) && old.get(el.id)!.version !== el.version ? { ...el } : el));
      api.updateScene({ elements: now.map((el) => old.get(el.id) ?? el) });
      api.updateScene({ elements: moved, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    };
    window.addEventListener("keydown", onArrowDown, true);
    window.addEventListener("keyup", onArrowUp);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", letGo, true);
    window.addEventListener("blur", letGo); // a click in a graph: the key goes up there
    pointer.forEach((type) => window.addEventListener(type, onPointer, true));
    return () => {
      window.removeEventListener("keydown", onArrowDown, true);
      window.removeEventListener("keyup", onArrowUp);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", letGo, true);
      window.removeEventListener("blur", letGo);
      pointer.forEach((type) => window.removeEventListener(type, onPointer, true));
    };
  }, []);
}
