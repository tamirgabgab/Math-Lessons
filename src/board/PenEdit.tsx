import { useEffect } from "react";
import { createPortal } from "react-dom";
import { LIMITS, loadSetting, PEN_LINES, saveSetting } from "../settings";
import { LINE_NAMES, pens, type Pen } from "./pens";

/** The colour, the width and the line of one pen, above its button. Every change is kept, and the pen is ready to write. */
export function PenEdit({ index, anchor, onPen, onClose }: { index: number; anchor: DOMRect; onPen: (pen: Pen) => void; onClose: () => void }) {
  const pen = pens()[index];
  const size = loadSetting("uiSize"); // the window opens in pixels of its own
  const change = (next: Pen) => {
    const put = <T,>(list: T[], value: T) => list.map((x, i) => (i === index ? value : x));
    if (next.color !== pen.color) saveSetting("penColors", put(loadSetting("penColors"), next.color));
    if (next.width !== pen.width) saveSetting("penWidths", put(loadSetting("penWidths"), next.width));
    if (next.line !== pen.line) saveSetting("penLines", put(loadSetting("penLines"), next.line));
    onPen(next);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation(); // the keys of the board stay quiet
      if (e.key !== "Escape" && e.key !== "Enter") return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);
  return createPortal(
    <>
      <div className="menu-overlay" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div className="dropdown pen-edit" role="dialog" aria-label={`עט ${index + 1}`} dir="rtl" style={{ bottom: (window.innerHeight - anchor.top) / size + 8, left: Math.min(Math.max(8, anchor.left / size - 110), window.innerWidth / size - 268) }}>
        <label>צבע<input type="color" value={pen.color} onChange={(e) => change({ ...pen, color: e.target.value })} /></label>
        <label>עובי<input type="range" autoFocus {...LIMITS.penWidth} value={pen.width} onChange={(e) => change({ ...pen, width: Number(e.target.value) })} /><output>{pen.width}</output></label>
        <div className="seg" role="radiogroup" aria-label="סוג הקו">
          {PEN_LINES.map((line) => <button key={line} type="button" role="radio" aria-checked={line === pen.line} className={line === pen.line ? "on" : ""} onClick={() => change({ ...pen, line })}>{LINE_NAMES[line]}</button>)}
        </div>
        <svg viewBox="0 0 220 40" aria-hidden="true" fill="none" strokeLinecap="round" stroke={pen.color} strokeWidth={pen.width * 1.5}>
          <path d="M 14 24 C 60 -8 80 52 120 20 S 180 8 206 22" strokeDasharray={pen.line === "dashed" ? `8 ${8 + pen.width * 2}` : undefined} />
          {pen.line === "arrow" && <path d="M 193 27 L 206 22 L 199 10" />}
        </svg>
      </div>
    </>,
    document.body,
  );
}
