import { useMemo, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { svgToDataURL } from "../math/latexToSvg";
import { loadSetting } from "../settings";
import { keepFocus, passWheel, scenePoint, useInHand } from "./overlay";
import { drawStamp, stampAt } from "./stampActions";
import { allStamps, type Stamp } from "./stamps";

const Face = ({ stamp, size }: { stamp: Stamp; size: number }) => {
  const picture = useMemo(() => drawStamp(stamp, size), [stamp, size]);
  return <img className="math-img" src={svgToDataURL(picture.svg)} width={picture.width} height={picture.height} alt="" />;
};

/** A stamp in the hand: every click on the board puts one, until Esc. */
export function StampTool({ api, stamp, onStamp, onUse, onClose }: { api: ExcalidrawImperativeAPI; stamp: Stamp; onStamp: (stamp: Stamp) => void; onUse: () => void; onClose: () => void }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [stamps] = useState(() => allStamps(loadSetting("stamps")));
  useInHand(api, onClose);
  return (
    <>
      <div
        className="hand-layer"
        aria-label="לחיצה מניחה חותמת"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setAt({ x: e.clientX - box.left, y: e.clientY - box.top });
        }}
        onPointerLeave={() => setAt(null)}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          stampAt(api, stamp, scenePoint(api, e));
          onUse();
        }}
        onWheel={passWheel}
      >
        {at && <span className="stamp-ghost" style={{ left: at.x, top: at.y }}><Face stamp={stamp} size={loadSetting("equationSize") * api.getAppState().zoom.value} /></span>}
      </div>
      <div className="hand-bar" role="toolbar" aria-label="חותמות" onMouseDown={keepFocus}>
        {stamps.map((s) => (
          <button key={s.id} type="button" className={s.id === stamp.id ? "on" : ""} aria-pressed={s.id === stamp.id} aria-label={s.label} title={s.label} onClick={() => onStamp(s)}><Face stamp={s} size={18} /></button>
        ))}
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
