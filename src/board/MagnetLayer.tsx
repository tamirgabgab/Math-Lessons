import { useEffect, useRef, useState } from "react";
import { hashElementsVersion } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting } from "../settings";
import { addRadius } from "./angleActions";
import { startOf } from "./inkActions";
import { magnetsOf, pulled, WHY, type Magnet, type Magnets } from "./magnet";
import { keepFocus, moveMouse, MOVED, scenePoint, seenAt, useBoardChanges } from "./overlay";
import type { Point } from "./placement";

const LINES = new Set(["line", "arrow"]);
const SHAPES = new Set(["rectangle", "ellipse", "diamond"]);
/** From how far an end is drawn to a place, on the screen. */
const REACH = 11;
/** How long the radius can be added after a tangent was drawn. */
const STAY = 6000;

/** A line that was drawn from a point to a circle and touches it. */
interface Touch { from: Point; at: Point; c: Point }
function RadiusButton({ api, touch, onDone }: { api: ExcalidrawImperativeAPI; touch: Touch; onDone: () => void }) {
  useBoardChanges(api);
  const { x, y } = seenAt(api, touch.at);
  return <button type="button" className="tangent-radius" dir="rtl" style={{ left: x, top: y }} onMouseDown={keepFocus} onClick={() => { addRadius(api, touch); onDone(); }}>הוסף רדיוס ו-90°</button>;
}

/**
 * While a line, an arrow or a shape is drawn, its end goes exactly to a corner, a middle, a crossing, a centre, a right angle or a place where it touches a circle that is near,
 * and a sign says which. Ctrl turns it off for as long as it's held, and with Shift the angle is the one that Excalidraw keeps.
 */
export function MagnetLayer({ api }: { api: ExcalidrawImperativeAPI }) {
  const [sign, setSign] = useState<{ x: number; y: number; why: Magnet["why"] } | null>(null);
  const [touch, setTouch] = useState<Touch | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!touch) return;
    const end = (e?: Event) => void (!(e?.target instanceof Element && e.target.closest(".tangent-radius")) && setTouch(null));
    const timer = window.setTimeout(end, STAY);
    // whatever is done next
    for (const name of ["pointerdown", "keydown"]) window.addEventListener(name, end, true);
    return () => {
      window.clearTimeout(timer);
      for (const name of ["pointerdown", "keydown"]) window.removeEventListener(name, end, true);
    };
  }, [touch]);
  useEffect(() => {
    const box = ref.current!.parentElement!;
    let down = false;
    /** What is on the board without the line that is being drawn: it's found before that, and again after it. */
    let known: (Magnets & { version: number }) | null = null;
    const off = api.onChange((elements) => void (known && !down && !api.getAppState().multiElement && hashElementsVersion(elements) !== known.version && (known = null)));
    const show = (next: typeof sign) => setSign((old) => (old?.x === next?.x && old?.y === next?.y && old?.why === next?.why ? old : next));
    const on = (e: PointerEvent) => {
      const s = api.getAppState();
      const line = LINES.has(s.activeTool.type);
      if (e.type === "pointerdown" ? !(e.target instanceof HTMLCanvasElement) || !box.contains(e.target) || e.button !== 0 : !down && !(e.target instanceof HTMLCanvasElement)) return show(null);
      if (!(line || SHAPES.has(s.activeTool.type)) || !loadSetting("magnet")) return show(null);
      const magnets = (known ??= { ...magnetsOf(api.getSceneElements()), version: hashElementsVersion(api.getSceneElements()) });
      const own = s.multiElement;
      const drawn = own ?? s.newElement;
      const places = own && own.points.length > 2 ? [...magnets.points, { x: own.x, y: own.y, why: "corner" as const }] : magnets.points;
      const from = drawn && "points" in drawn ? startOf(drawn) : undefined;
      const found = MOVED.has(e) || e.ctrlKey || e.metaKey || e.shiftKey ? null : pulled(scenePoint(api, e), { ...magnets, points: places }, REACH / s.zoom.value, from);
      if (found) {
        moveMouse(api, e, found);
        show({ ...seenAt(api, found), why: found.why });
        if (e.type === "pointerup" && found.c && from) setTouch({ from, at: found, c: found.c });
      } else show(null);
      if (e.type === "pointerdown") down = true;
      else if (e.type !== "pointermove") {
        down = false;
        show(null);
      }
    };
    const events = ["pointerdown", "pointermove", "pointerup", "pointercancel"] as const;
    for (const name of events) window.addEventListener(name, on, true);
    return () => {
      off();
      events.forEach((name) => window.removeEventListener(name, on, true));
    };
  }, [api]);
  return (
    <>
      <div ref={ref} className="magnet-layer" aria-hidden="true">{sign && <span className={`magnet ${sign.why}`} style={{ left: sign.x, top: sign.y }}><i />{WHY[sign.why]}</span>}</div>
      {touch && <RadiusButton api={api} touch={touch} onDone={() => setTouch(null)} />}
    </>
  );
}
