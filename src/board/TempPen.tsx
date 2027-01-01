import { useEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { keepFocus, onScreen, passWheel, scenePoint, useBoardChanges, useInHand } from "./overlay";
import type { Point } from "./placement";

/** A colour that none of the pens has, so that nobody takes the marks for writing. */
const COLOR = "#f76707";

/** A pen for marks while explaining. They are only a picture over the board, so nothing of them is saved, and all of them go with Esc or with another tool. */
export function TempPen({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const [lines, setLines] = useState<Point[][]>([]);
  const drawing = useRef(false);
  useBoardChanges(api);
  useInHand(api, onClose);
  useEffect(() => {
    // Ctrl+Z is of the marks: nobody would see what it takes back under them
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.code !== "KeyZ") return;
      e.preventDefault();
      e.stopPropagation();
      drawing.current = false; // also in the middle of a mark
      setLines((old) => old.slice(0, -1));
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  const path = (line: Point[]) => `M${onScreen(api, [...line, line[line.length - 1]]).join("L")}`;
  const end = () => void (drawing.current = false);
  return (
    <>
      <div
        className="hand-layer temp-pen"
        aria-label="סימון זמני"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const at = scenePoint(api, e);
          setLines((old) => [...old, [at]]);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const at = scenePoint(api, e);
          setLines((old) => [...old.slice(0, -1), [...old[old.length - 1], at]]);
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onWheel={passWheel}
      >
        <svg aria-hidden="true">{lines.map((line, i) => <path key={i} d={path(line)} stroke={COLOR} />)}</svg>
      </div>
      <div className="hand-bar" role="status" onMouseDown={keepFocus}>
        <span className="pen-dot" style={{ background: COLOR }} />
        <span>סימון זמני: לא נשמר ולא נכנס ל-PDF</span>
        <span className="divider" />
        <button type="button" disabled={!lines.length} onClick={() => setLines([])}>נקה</button>
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
