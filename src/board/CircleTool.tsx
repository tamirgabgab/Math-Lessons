import { useMemo, useState } from "react";
import { hashElementsVersion } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { drawArc } from "../instruments/draw";
import { arcPoints, circleThrough, dist } from "../instruments/geometry";
import { toast } from "../ui/dialogs";
import { magnetsOn } from "./axesActions";
import { pulled } from "./magnet";
import { keepFocus, onScreen, passWheel, scenePoint, seenAt, useBoardChanges, useInHand } from "./overlay";
import type { Point } from "./placement";

/** On the screen: how near a corner or a crossing the mouse is. */
const NEAR = 14;
/** Three points that are almost on one line have a circle that is bigger than any page. */
const MOST = 5000;

/** The circle through three points: each click is one of them, and the circle follows the mouse until the third. */
export function CircleTool({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const [mouse, setMouse] = useState<Point | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  useBoardChanges(api);
  useInHand(api, () => (points.length ? setPoints([]) : onClose()));
  const version = hashElementsVersion(api.getSceneElements());
  const magnets = useMemo(() => magnetsOn(api.getSceneElements()), [api, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const snap = (p: Point): Point => pulled(p, magnets, NEAR / api.getAppState().zoom.value) ?? p;
  const through = (list: readonly Point[]) => { const circle = list.length === 3 ? circleThrough(list[0], list[1], list[2]) : null; return circle && circle.r < MOST ? { ...circle, from: 0, sweep: 360 } : null; };
  const now = mouse && snap(mouse);
  const seen = now ? [...points, now] : points;
  const circle = through(seen);

  const put = (p: Point) => {
    if (points.some((q) => dist(p, q) < 2)) return;
    const next = [...points, p];
    if (next.length < 3) return setPoints(next);
    const arc = through(next);
    if (!arc) return toast("שלוש הנקודות על ישר אחד, ואין מעגל שעובר בהן. לוחצים על נקודה אחרת");
    drawArc(api, arc, false);
    setPoints([]);
    setMouse(null);
  };

  return (
    <>
      <div
        className="hand-layer turn"
        aria-label="מעגל דרך שלוש נקודות"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          put(snap(scenePoint(api, e)));
        }}
        onPointerMove={(e) => setMouse(scenePoint(api, e))}
        onPointerLeave={() => setMouse(null)}
        onWheel={passWheel}
      >
        <svg aria-hidden="true">
          {circle && <path className="mirror" d={`M${onScreen(api, arcPoints(circle)).join("L")}`} />}
          {seen.map((p, i) => { const { x, y } = seenAt(api, p); return <circle key={i} cx={x} cy={y} r={4} />; })}
        </svg>
      </div>
      <div className="hand-bar wide" role="toolbar" aria-label="מעגל דרך שלוש נקודות" onMouseDown={keepFocus}>
        <span className="hint">{["לוחצים על שלוש נקודות. ליד קודקוד או חיתוך הנקודה נצמדת אליו", "עוד שתי נקודות", "עוד נקודה אחת"][points.length]}</span>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
