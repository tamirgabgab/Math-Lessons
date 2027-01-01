import { useEffect, useMemo, useState } from "react";
import { hashElementsVersion } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { keepFocus, onScreen, passWheel, scenePoint, useBoardChanges, useInHand } from "./overlay";
import type { Point } from "./placement";
import { cutAt, nearestOn, stretch } from "./trim";
import { cuttable, redraw } from "./trimActions";

const MODES = [
  ["cut", "קיצוץ", "לוחצים על החלק שצריך לרדת, והוא נחתך עד החיתוך הקרוב"],
  ["longer", "הארכה", "לוחצים ליד הקצה של קו, והוא נמשך עד הקו הבא"],
] as const;
/** How near a line the mouse is, on the screen. */
const NEAR = 14;

/** Cuts what goes over a crossing, and makes a line longer until the next one. What is going to happen is seen before the click. */
export function TrimTool({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const [chosen, setMode] = useState<(typeof MODES)[number][0]>("cut");
  const [swapped, setSwapped] = useState(false);
  const [mouse, setMouse] = useState<Point | null>(null);
  useBoardChanges(api);
  useInHand(api, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent | FocusEvent) => setSwapped(e instanceof KeyboardEvent && e.shiftKey);
    const events = ["keydown", "keyup", "blur"] as const;
    for (const name of events) window.addEventListener(name, onKey);
    return () => events.forEach((name) => window.removeEventListener(name, onKey));
  }, []);
  const mode = swapped ? (chosen === "cut" ? "longer" : "cut") : chosen;
  const version = hashElementsVersion(api.getSceneElements());
  const { shapes, walls } = useMemo(() => cuttable(api.getSceneElements()), [api, version]); // eslint-disable-line react-hooks/exhaustive-deps

  /** What a click there does: the lines that the drawing is going to be, and the part that changes. */
  const at = (p: Point | null) => {
    const near = p && shapes.map((shape) => ({ shape, far: nearestOn(shape.points, p).far })).filter((x) => x.far * api.getAppState().zoom.value < NEAR).sort((a, b) => a.far - b.far)[0];
    if (!near) return null;
    const { shape } = near;
    const others = walls.filter((w) => w.id !== shape.id).map((w) => w.points);
    const cut = mode === "cut" && cutAt(shape, others, p);
    if (cut) return { shape, part: cut.gone, lines: cut.rest };
    const more = mode === "longer" && stretch(shape, others, p);
    return { shape, part: more ? more.added : null, lines: more ? [more.line] : [] };
  };
  const now = at(mouse);
  const hint = now && !now.part ? (mode === "cut" ? "שום קו לא חותך את הקו הזה" : "אין קו בהמשך של הקצה הזה") : MODES.find(([id]) => id === mode)![2];

  return (
    <>
      <div
        className="hand-layer turn"
        aria-label="קיצוץ והארכה"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          const click = at(scenePoint(api, e));
          if (!click?.part) return;
          redraw(api, click.shape.id, click.lines, mode === "longer");
          setMouse(null); // the next one is seen when the mouse moves
        }}
        onPointerMove={(e) => setMouse(scenePoint(api, e))}
        onPointerLeave={() => setMouse(null)}
        onWheel={passWheel}
      >
        <svg aria-hidden="true">{now?.part && <path className={mode === "cut" ? "cut" : "mirror"} d={`M${onScreen(api, now.part).join("L")}`} />}</svg>
      </div>
      <div className="hand-bar wide" role="toolbar" aria-label="קיצוץ והארכה" onMouseDown={keepFocus}>
        {MODES.map(([id, name]) => <button key={id} type="button" className={mode === id ? "on" : ""} aria-pressed={mode === id} onClick={() => setMode(id)}>{name}</button>)}
        <span className="hint">{hint}. Shift מחליף ביניהם</span>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
