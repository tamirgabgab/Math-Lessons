import { useEffect, useRef, useState } from "react";
import { CaptureUpdateAction, hashElementsVersion } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting } from "../settings";
import { magnetsOf, pulled, WHY, type Magnet, type Magnets } from "./magnet";
import { scenePoint } from "./overlay";
import type { Point } from "./placement";

const LINES = new Set(["line", "arrow"]);
const SHAPES = new Set(["rectangle", "ellipse", "diamond"]);
/** From how far an end is drawn to a place, on the screen. */
const REACH = 11;

/**
 * While a line, an arrow or a shape is drawn, its end goes exactly to a corner, a middle, a crossing, a centre or a right angle that is near,
 * and a sign says which. Ctrl turns it off for as long as it's held, and with Shift the angle is the one that Excalidraw keeps.
 */
export function MagnetLayer({ api }: { api: ExcalidrawImperativeAPI }) {
  const [sign, setSign] = useState<{ x: number; y: number; why: Magnet["why"] } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current!.parentElement!;
    /** Where the line that is drawn now begins. With clicks: its last corner. */
    let from: Point | undefined;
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
      if (!down && !s.multiElement) from = undefined;
      const { points, segments } = (known ??= { ...magnetsOf(api.getSceneElements()), version: hashElementsVersion(api.getSceneElements()) });
      const own = s.multiElement;
      const places = own && own.points.length > 2 ? [...points, { x: own.x, y: own.y, why: "corner" as const }] : points;
      const found = e.ctrlKey || e.metaKey || e.shiftKey ? null : pulled(scenePoint(api, e), { points: places, segments: line ? segments : [] }, REACH / s.zoom.value, from);
      if (found) {
        const at = { x: (found.x + s.scrollX) * s.zoom.value, y: (found.y + s.scrollY) * s.zoom.value };
        // Excalidraw reads the place from the event, and with Ctrl it doesn't move it to the squares of the page or to other items
        const ctrl = s.gridModeEnabled || s.objectsSnapModeEnabled;
        Object.defineProperties(e, { clientX: { value: at.x + s.offsetLeft }, clientY: { value: at.y + s.offsetTop }, ctrlKey: { value: ctrl }, metaKey: { value: ctrl } });
        // and with Ctrl an arrow isn't tied to the shape that it reaches
        if (e.type === "pointerup" && !s.isBindingEnabled) api.updateScene({ appState: { isBindingEnabled: true } as AppState, captureUpdate: CaptureUpdateAction.NEVER });
        show({ ...at, why: found.why });
      } else show(null);
      if (e.type === "pointerdown") {
        from = scenePoint(api, e);
        down = true;
      } else if (e.type !== "pointermove") {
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
  return <div ref={ref} className="magnet-layer" aria-hidden="true">{sign && <span className={`magnet ${sign.why}`} style={{ left: sign.x, top: sign.y }}><i />{WHY[sign.why]}</span>}</div>;
}
