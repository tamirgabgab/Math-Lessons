import { useMemo, useState } from "react";
import { hashElementsVersion } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { angleAt, nextGreek, type Angle } from "./angle";
import { drawingOf, setAngle, sidesOf, textAt } from "./angleActions";
import { written } from "./labels";
import { focusBoard, keepFocus, onScreen, passWheel, scenePoint, useBoardChanges, useInHand } from "./overlay";
import type { Point } from "./placement";
import { SizeField } from "./SizeField";

/** How far from the corner the click can be, on the screen. */
const REACH = 90;

/** Marks the angle between two lines: a click inside it draws the arc with the next letter, and another text can be typed over it. */
export function AngleTool({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const [mouse, setMouse] = useState<Point | null>(null);
  const [writing, setWriting] = useState<Angle | null>(null);
  useBoardChanges(api);
  const write = (next: Angle | null) => {
    setWriting(next);
    if (!next) focusBoard();
  };
  useInHand(api, () => (writing ? write(null) : onClose()));
  const version = hashElementsVersion(api.getSceneElements());
  const sides = useMemo(() => sidesOf(api.getSceneElements()), [api, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (p: Point) => angleAt(sides, p, REACH / api.getAppState().zoom.value);
  const now = mouse && at(mouse);
  const mark = now && drawingOf(now, textAt(api, now) || "α");

  return (
    <>
      <div
        className="hand-layer turn"
        aria-label="זווית בין שני קווים"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          write(null);
          const angle = at(scenePoint(api, e));
          if (!angle) return;
          if (!textAt(api, angle)) setAngle(api, angle, nextGreek(api.getSceneElements().flatMap((el) => (el.type === "text" ? [el.text.trim()] : []))));
          write(angle);
          setMouse(null);
        }}
        onPointerMove={(e) => setMouse(scenePoint(api, e))}
        onPointerLeave={() => setMouse(null)}
        onWheel={passWheel}
      >
        <svg aria-hidden="true">{mark?.lines.map(({ points, dashed }, i) => <path key={i} className={dashed ? "mirror" : "side"} d={`M${onScreen(api, points).join("L")}`} />)}</svg>
      </div>
      {writing && (
        <SizeField
          key={`${writing.p.x} ${writing.p.y} ${writing.a.x} ${writing.b.x}`} api={api} at={writing.p} text={textAt(api, writing)} name="הזווית" placeholder="40, α, 90"
          onSave={(text) => setAngle(api, writing, written("angle", text))} onDone={() => write(null)}
        />
      )}
      <div className="hand-bar wide" role="toolbar" aria-label="זווית בין שני קווים" onMouseDown={keepFocus}>
        <span className="hint">{mouse && !now ? "מתקרבים לנקודה שבה שני הקווים נפגשים, גם אם רק ההמשכים שלהם נפגשים" : "לוחצים בתוך הזווית. אפשר לכתוב אות אחרת או מספר, ו-90 נעשה ריבוע. שדה ריק מוחק"}</span>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
