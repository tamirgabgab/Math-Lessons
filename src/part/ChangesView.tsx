import { useRef } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { boxOf } from "../board/units";
import { useBarPlace } from "../board/useBarPlace";
import { useBoardFocus, useEscape, useParts } from "../board/useParts";
import { getMathData } from "../math/insertEquation";
import type { Range } from "../math/parts";
import { Icon } from "../ui/icons";

/** Two lines of a solution, and what changed in each of them. */
export interface Compared { lines: { id: string; latex: string; marks: Range[] }[]; /** What was selected when it was opened. */ selected: string }

export const selectionKey = (api: ExcalidrawImperativeAPI) => Object.keys(api.getAppState().selectedElementIds).sort().join();

function Marks({ api, id, marks, alive, onClose }: { api: ExcalidrawImperativeAPI; id: string; marks: Range[]; alive: () => boolean; onClose: () => void }) {
  const view = useParts(api, id, alive, onClose);
  return view && view.layer(marks.map((m) => view.boxOf(m)));
}

/** Marks what changed between two lines, until Esc or a click elsewhere. */
export function ChangesView({ api, lines, selected, onKeep, onClose }: Compared & { api: ExcalidrawImperativeAPI; onKeep: () => void; onClose: () => void }) {
  const bar = useRef<HTMLDivElement>(null);
  useEscape(onClose);
  useBoardFocus();
  useBarPlace(api, bar, () => {
    const els = api.getSceneElements().filter((el) => lines.some((x) => x.id === el.id));
    return els.length ? boxOf(els) : null;
  });
  // an equation that was changed has other places
  const alive = () => lines.every((x) => getMathData(api.getSceneElements().find((el) => el.id === x.id))?.latex === x.latex) && selectionKey(api) === selected && api.getAppState().activeTool.type === "selection";
  return (
    <>
      {lines.map((x) => <Marks key={x.id} api={api} id={x.id} marks={x.marks} alive={alive} onClose={onClose} />)}
      <div ref={bar} className="context-bar parts-bar" role="toolbar" aria-label="מה השתנה">
        <button title="החלקים שהשתנו נצבעים בלוח, וגם ב-PDF. Ctrl+Z מחזיר" onClick={onKeep}><Icon name="marker" size={16} />השאר צבוע</button>
        <button className="done" title="Esc" onClick={onClose}><Icon name="check" size={16} />סיום</button>
      </div>
    </>
  );
}
