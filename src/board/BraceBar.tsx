import { useEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { ParaView } from "../para/ParaView";
import { boxOf } from "./units";
import { useBarPlace } from "./useBarPlace";

/** The explanation beside a brace: one field. Without text it's only a brace. */
export function BraceBar({ api, ids, initial, onDone, onClose }: { api: ExcalidrawImperativeAPI; /** The items, or the brace that is being changed. */ ids: readonly string[]; initial?: string; onDone: (source: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLFormElement>(null);
  const [text, setText] = useState(initial ?? "");
  useBarPlace(api, ref, () => {
    const items = api.getSceneElements().filter((el) => ids.includes(el.id));
    return items.length ? boxOf(items) : null;
  });
  // the keyboard goes back to the board, for Ctrl+Z
  useEffect(() => () => { if (!document.activeElement?.closest(".substitute-bar")) document.querySelector<HTMLElement>(".excalidraw-container")?.focus(); }, []);
  return (
    <form
      ref={ref}
      className="context-bar substitute-bar"
      aria-label="הסבר ליד סוגר"
      onSubmit={(e) => {
        e.preventDefault();
        onDone(text.trim());
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="row">
        <input autoFocus dir="auto" className="wide" aria-label="ההסבר" placeholder="למשל: מערכת עם שני נעלמים" value={text} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} />
        <button type="submit">{initial === undefined ? "הוסף סוגר" : "שמור"}</button>
        <button type="button" onClick={onClose}>ביטול</button>
      </div>
      {text.includes("$") ? <div><ParaView source={text} fontSize={15} /></div> : <p className="muted small">נוסחה נכתבת בין סימני $, למשל $x+y=5$. אפשר גם להשאיר ריק.</p>}
    </form>
  );
}
