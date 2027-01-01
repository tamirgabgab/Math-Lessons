import { useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { FILLS, fillAt, type FillStyle } from "./fillActions";
import { keepFocus, passWheel, scenePoint, useInHand } from "./overlay";

/** The last style, until the lesson is closed. */
let last: FillStyle = { color: "blue", striped: false };

/** A click inside an area fills it, until Esc. */
export function FillTool({ api, onOpen, onClose }: { api: ExcalidrawImperativeAPI; onOpen: () => void; onClose: () => void }) {
  const [style, setStyle] = useState(last);
  useInHand(api, onClose);
  const choose = (next: Partial<FillStyle>) => setStyle((last = { ...style, ...next }));
  return (
    <>
      <div
        className="hand-layer"
        aria-label="לחיצה ממלאת את השטח"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          if (!fillAt(api, scenePoint(api, e), style)) onOpen();
        }}
        onWheel={passWheel}
      />
      <div className="hand-bar" role="toolbar" aria-label="מילוי שטח" onMouseDown={keepFocus}>
        {FILLS.map(({ id, title, solid, stripes }) => (
          <button key={id} type="button" className={`fill-color ${style.color === id ? "on" : ""}`} aria-pressed={style.color === id} aria-label={title} title={title} onClick={() => choose({ color: id })}>
            <span style={{ background: style.striped ? `repeating-linear-gradient(135deg, ${stripes} 0 2px, transparent 2px 6px)` : solid }} />
          </button>
        ))}
        <span className="divider" />
        {[false, true].map((striped) => <button key={String(striped)} type="button" className={style.striped === striped ? "on" : ""} aria-pressed={style.striped === striped} onClick={() => choose({ striped })}>{striped ? "מקווקו" : "מלא"}</button>)}
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
