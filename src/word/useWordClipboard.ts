import { useEffect, useRef } from "react";
import type { BinaryFiles, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { dialogOpen, isTypingTarget } from "../board/boardItems";
import { equationDefaults, upsertEquation } from "../math/insertEquation";
import { paraDefaults, upsertParagraph } from "../para/insertParagraph";
import { byButton, fillClipboard } from "./clipboard";
import { hasMath, textsOf } from "./fromBoard";
import { onlyMath, pageFromHtml } from "./readHtml";
import { bareLatex, pageFromText } from "./readText";

/** Ctrl+C on the board also gives Word its equations, and equations that were copied in Word, or as LaTeX, are pasted as equations. */
export function useWordClipboard(api: ExcalidrawImperativeAPI | null) {
  const now = useRef(api);
  now.current = api;
  useEffect(() => {
    const copy = (e: ClipboardEvent) => {
      const api = now.current;
      if (!api || byButton.now || isTypingTarget(e.target) || dialogOpen() || getSelection()?.toString()) return;
      const { selectedElementIds, editingTextElement } = api.getAppState();
      const elements = api.getSceneElements().filter((el) => selectedElementIds[el.id]);
      if (editingTextElement || !hasMath(elements)) return;
      const files: BinaryFiles = {};
      const all = api.getFiles();
      for (const el of elements) {
        const { fileId } = el as ExcalidrawImageElement;
        if (fileId && all[fileId]) files[fileId] = all[fileId];
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      // the text is what Excalidraw itself copies, so pasting on the board works as always
      fillClipboard(e.clipboardData, textsOf(elements), JSON.stringify({ type: "excalidraw/clipboard", elements, files }));
    };
    const paste = (e: ClipboardEvent) => {
      const api = now.current;
      if (!api || isTypingTarget(e.target) || dialogOpen()) return;
      const page = pageFromHtml(e.clipboardData?.getData("text/html") ?? "");
      const text = e.clipboardData?.getData("text/plain") ?? "";
      const source = page ?? pageFromText(text);
      const latex = source ? onlyMath(source) : bareLatex(text);
      if (!source && !latex) return;
      try {
        if (latex) upsertEquation(api, { ...equationDefaults(), latex });
        else upsertParagraph(api, { ...paraDefaults(), source: source!, ...(page ? { page: { align: "center" } } : {}) });
      } catch (error) {
        console.error(error); // Excalidraw pastes it as text
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("copy", copy, true);
    window.addEventListener("paste", paste, true);
    return () => {
      window.removeEventListener("copy", copy, true);
      window.removeEventListener("paste", paste, true);
    };
  }, []);
}
