import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { COLORS, written, type AxesConfig } from "../axes/axes";
import { Icon } from "../ui/icons";
import { getAxesData, revealed, setAxesLocked, toggleCurve } from "./axesActions";

interface Bar { id: string; x: number; y: number; locked: boolean; config: AxesConfig; shown: number[] }

/** The buttons of the empty axes that are on the screen. The axes are locked, so they have no other way to be clicked. */
export function AxesBars({ api, onEdit }: { api: ExcalidrawImperativeAPI; onEdit: (id: string, config: AxesConfig) => void }) {
  const [bars, setBars] = useState<Bar[]>([]);
  useEffect(() => {
    const read = () => {
      const s = api.getAppState();
      const zoom = s.zoom.value;
      const elements = api.getSceneElements();
      const next = elements.flatMap((el): Bar[] => {
        const data = getAxesData(el);
        if (!data) return [];
        const [left, right] = [(el.x + s.scrollX) * zoom, (el.x + el.width + s.scrollX) * zoom];
        const [top, bottom] = [(el.y + s.scrollY) * zoom, (el.y + el.height + s.scrollY) * zoom];
        if (right < 60 || left > s.width - 20 || bottom < 40 || top > s.height - 60) return [];
        return [{ id: el.id, x: Math.max(8, left), y: Math.max(64, top - 40), locked: el.locked, config: data.config, shown: revealed(elements, el.id) }];
      });
      setBars((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api]);

  return bars.map(({ id, x, y, locked, config, shown }) => {
    const list = written(config);
    return (
      <div key={id} className="context-bar axes-bar" role="toolbar" aria-label="מערכת צירים" style={{ left: x, top: y }} onPointerDown={(e) => e.preventDefault() /* the keyboard stays with the board, for Ctrl+Z */}>
        {list.map((_, i) => {
          const on = shown.includes(i);
          return (
            <button key={i} aria-pressed={on} className={on ? "on" : ""} title={on ? "מסתיר את הגרף, והשרטוט ביד נשאר" : "מציג את הגרף המדויק מעל מה ששורטט ביד"} onClick={() => toggleCurve(api, id, i)}>
              <span className="pen-dot" style={{ background: COLORS[i] }} />
              {on ? "הסתר" : "הצג"} {list.length > 1 ? `גרף ${i + 1}` : "את הגרף"}
            </button>
          );
        })}
        <button className="icon" onClick={() => onEdit(id, config)} title="טווח, שנתות ופונקציות" aria-label="ערוך את הצירים"><Icon name="edit" size={16} /></button>
        <button className="icon" onClick={() => setAxesLocked(api, id, !locked)} title={locked ? "משחרר את הצירים, כדי להזיז, להגדיל או למחוק אותם" : "נועל את הצירים במקום, כדי לשרטט עליהם"} aria-label={locked ? "שחרר את הצירים" : "נעל את הצירים"} aria-pressed={!locked}>
          <Icon name={locked ? "lock" : "unlock"} size={16} />
        </button>
      </div>
    );
  });
}
