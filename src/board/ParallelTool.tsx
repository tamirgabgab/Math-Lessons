import { useMemo, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { magnetsOn } from "./axesActions";
import { lineOf } from "./inkActions";
import { movedTo, pulled } from "./magnet";
import { keepFocus, onScreen, passWheel, scenePoint, useBoardChanges, useInHand } from "./overlay";
import { addParallel } from "./trimActions";

/** A line with the same length, parallel to the selected one, that follows the mouse until the click. */
export function ParallelTool({ api, id, onClose }: { api: ExcalidrawImperativeAPI; id: string; onClose: () => void }) {
  const [line, setLine] = useState<ReturnType<typeof movedTo> | null>(null);
  useBoardChanges(api);
  useInHand(api, onClose);
  const magnets = useMemo(() => magnetsOn(api.getSceneElements()), [api]);
  const at = (e: React.PointerEvent) => {
    const el = api.getSceneElements().find((x) => x.id === id);
    if (!el) return null;
    const p = scenePoint(api, e);
    const [a, b] = lineOf(el);
    return movedTo(a, b, (!e.ctrlKey && !e.metaKey && pulled(p, { points: magnets.points, segments: [] }, 12 / api.getAppState().zoom.value)) || p);
  };
  return (
    <>
      <div
        className="hand-layer turn"
        aria-label="קו מקביל"
        onPointerDown={(e) => e.preventDefault()}
        onPointerMove={(e) => setLine(at(e))}
        onPointerUp={(e) => {
          const now = e.button === 0 && at(e);
          if (!now) return;
          addParallel(api, id, now);
          onClose();
        }}
        onPointerLeave={() => setLine(null)}
        onWheel={passWheel}
      >
        <svg aria-hidden="true">{line && <path className="mirror" d={`M${onScreen(api, line).join("L")}`} />}</svg>
      </div>
      <div className="hand-bar wide" role="toolbar" aria-label="קו מקביל" onMouseDown={keepFocus}>
        <span className="hint">מזיזים את העכבר ולוחצים במקום של הקו המקביל. הוא נצמד לקצה, לאמצע ולחיתוך</span>
        <span className="divider" />
        <button type="button" onClick={onClose}>ביטול (Esc)</button>
      </div>
    </>
  );
}
