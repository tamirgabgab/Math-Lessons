import { useEffect, useRef } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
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
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}
