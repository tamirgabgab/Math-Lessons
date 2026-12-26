import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import { useEffect, useRef } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { dialogOpen, isEditable, isTypingTarget, latinKey } from "./boardItems";
import type { ToolId } from "../profiles/profiles";
import { singleSelected } from "./sceneUtils";
import { TOOL_KEYS } from "./tools";

interface Handlers {
  search: () => void;
  present: () => void;
  help: () => void;
  /** Only while presenting. */
  turnPage: ((delta: -1 | 1) => void) | null;
  equation: () => void;
  paragraph: () => void;
  /** The page of text and equations. */
  writer: () => void;
  /** Opens the menu of the tools, with its search. */
  tools: () => void;
  tool: (id: ToolId) => void;
  graph: (app: "graphing" | "3d") => void;
  marker: () => void;
  tidy: () => void;
  edit: (el: ExcalidrawImageElement) => void;
}

/** The keyboard shortcuts of the board. They are listed for the teacher in ShortcutsDialog. */
export function useShortcuts(api: ExcalidrawImperativeAPI | null, handlers: Handlers) {
  const latest = useRef({ api, on: handlers });
  latest.current = { api, on: handlers };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { api, on } = latest.current;
      const handled = () => {
        e.preventDefault();
        e.stopPropagation(); // Excalidraw has its own meaning for some of these keys
      };
      if (dialogOpen()) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === "KeyK") {
        // Excalidraw uses Ctrl+K for links; here it searches the library
        handled();
        on.search();
        return;
      }
      if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyC") {
        // also while a field of a tool has the focus
        handled();
        on.present();
        return;
      }
      if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyK") {
        handled();
        on.tools();
        return;
      }
      if (isTypingTarget(e.target)) return;
      const latin = e.altKey ? null : latinKey(e);
      if (latin) Object.defineProperty(e, "key", { value: latin }); // Excalidraw gets the same event after us
      if (e.ctrlKey || e.metaKey) return;
      if (!api) return;
      if (api.getAppState().editingTextElement) return;
      const k = e.key.toLowerCase();
      if (e.key === "?") {
        handled();
        on.help();
        return;
      }
      if (on.turnPage && (e.key === "PageDown" || e.key === "PageUp")) {
        handled();
        on.turnPage(e.key === "PageDown" ? 1 : -1);
        return;
      }
      if (e.target instanceof Element && e.target.closest(".sim-body")) return; // moving a point with the arrows
      if (e.altKey && (e.key === "=" || e.code === "Equal")) {
        // same shortcut as Word's "insert equation"
        handled();
        on.equation();
      } else if (e.altKey && (k === "t" || e.code === "KeyT")) {
        handled();
        on.paragraph();
      } else if (e.altKey && !e.shiftKey && (k === "w" || e.code === "KeyW")) {
        handled();
        on.writer();
      } else if (e.altKey && !e.shiftKey && e.code === "KeyO") {
        handled();
        on.tidy();
      } else if (e.altKey && !e.shiftKey && TOOL_KEYS.has(e.code)) {
        handled();
        on.tool(TOOL_KEYS.get(e.code)!);
      } else if (e.altKey && (e.key === "3" || e.code === "Digit3")) {
        handled();
        on.graph("3d");
      } else if (e.altKey && (k === "g" || e.code === "KeyG")) {
        handled();
        on.graph("graphing");
      } else if (!e.altKey && (k === "m" || e.code === "KeyM")) {
        handled();
        on.equation();
      } else if (!e.altKey && (k === "u" || e.code === "KeyU")) {
        handled();
        on.marker();
      } else if (e.key === "Enter") {
        // Excalidraw would start cropping the image
        const el = singleSelected(api);
        if (!isEditable(el)) return;
        handled();
        on.edit(el);
      }
    };
    // Excalidraw moves with the arrow keys without a step of undo, and then Ctrl+Z took away the item itself.
    // When the key is up, the old places come back for a moment and the move is written as one step
    let before: Map<string, ExcalidrawElement> | null = null;
    const onArrowDown = (e: KeyboardEvent) => {
      const { api } = latest.current;
      if (before || !api || !/^Arrow/.test(e.key) || isTypingTarget(e.target) || dialogOpen()) return;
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
    return () => {
      window.removeEventListener("keydown", onArrowDown, true);
      window.removeEventListener("keyup", onArrowUp);
      window.removeEventListener("keydown", onKey, true);
    };
  }, []);
}
