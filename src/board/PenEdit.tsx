import { useEffect } from "react";
import { createPortal } from "react-dom";
import { LIMITS, loadSetting, saveSetting } from "../settings";
import { pens, type Pen } from "./pens";

/** The colour and the width of one pen, above its button. Every change is kept, and the pen is ready to write. */
export function PenEdit({ index, anchor, onPen, onClose }: { index: number; anchor: DOMRect; onPen: (pen: Pen) => void; onClose: () => void }) {
  const pen = pens()[index];
  const size = loadSetting("uiSize"); // the window opens in pixels of its own
  const change = (next: Pen) => {
    const put = <T,>(list: T[], value: T) => list.map((x, i) => (i === index ? value : x));
    if (next.color !== pen.color) saveSetting("penColors", put(loadSetting("penColors"), next.color));
    if (next.width !== pen.width) saveSetting("penWidths", put(loadSetting("penWidths"), next.width));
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
        <svg viewBox="0 0 220 40" aria-hidden="true"><path d="M 14 24 C 60 -8 80 52 120 20 S 180 8 206 22" fill="none" strokeLinecap="round" stroke={pen.color} strokeWidth={pen.width * 1.5} /></svg>
      </div>
    </>,
    document.body,
  );
}
