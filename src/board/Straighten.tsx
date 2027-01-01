import { useEffect, useRef, useState } from "react";
import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { loadSetting } from "../settings";
import { around } from "./ink";
import { scenePoint } from "./overlay";
import type { Point } from "./placement";
import { lineOfShape, straightened, type Straight } from "./straighten";

/** How long the hand rests before the button is up, and how much it may shake then, on the screen. */
const HOLD = 500;
const SHAKE = 5;
/** A line of the pen is wider than a shape with the same number, and one of the marker is much wider. */
const wider = (el: ExcalidrawElement) => el.strokeWidth * (el.type !== "freedraw" ? 1 : el.opacity < 100 ? 4 : 2);

/** The shape that takes the place of a drawing, with its colour and on the item that it was drawn on. */
export function shapeOf(old: ExcalidrawElement, shape: Straight): ExcalidrawElement {
  const [type, box] = "points" in shape ? [shape.kind === "arrow" || (old.type === "arrow" && shape.kind !== "polygon") ? ("arrow" as const) : ("line" as const), around(shape.points)] : [shape.kind, shape.box];
  const points = "points" in shape && shape.points;
  const [made] = convertToExcalidrawElements([{
    type, ...box, strokeColor: old.strokeColor, strokeWidth: wider(old), opacity: old.opacity, roughness: 0,
    ...(points ? { x: points[0].x, y: points[0].y, points: points.map((p) => [p.x - points[0].x, p.y - points[0].y]) } : {}),
  }] as unknown as Parameters<typeof convertToExcalidrawElements>[0]);
  const arc = shape.kind === "curve" && shape.arc;
  // dashes start again at every corner, and a curve has many
  const look = old.strokeStyle === "solid" ? {} : { strokeStyle: old.strokeStyle, ...(shape.kind === "curve" ? { roundness: { type: 2 } } : {}) };
  return { ...made, ...look, groupIds: old.groupIds, angle: shape.kind === "ellipse" ? shape.angle : 0, customData: arc ? { ...old.customData, arc } : old.customData, index: null } as ExcalidrawElement;
}
/** One more step of undo brings the drawing back. */
function replace(api: ExcalidrawImperativeAPI, id: string, shape: Straight) {
  const old = api.getSceneElements().find((el) => el.id === id);
  if (!old) return;
  const next = shapeOf(old, shape);
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().flatMap((el) => (el.id === id ? [newElementWith(el, { isDeleted: true }), next] : [el])),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

/** Resting at the end of a line of the pen turns it into the shape that it was meant to be. The shape is seen before the button is up, and going on drawing forgets it. */
export function Straighten({ api }: { api: ExcalidrawImperativeAPI }) {
  const ref = useRef<SVGSVGElement>(null);
  const [path, setPath] = useState<string | null>(null);
  useEffect(() => {
    const box = ref.current!.parentElement!;
    let points: Point[] | null = null;
    let rest = { x: 0, y: 0 };
    let timer = 0;
    let found: { id: string; shape: Straight } | null = null;
    let off: (() => void) | null = null;
    const show = (next: typeof found) => {
      found = next;
      const s = api.getAppState();
      setPath(next && lineOfShape(next.shape).map((p, i) => `${i ? "L" : "M"}${(p.x + s.scrollX) * s.zoom.value} ${(p.y + s.scrollY) * s.zoom.value}`).join(""));
    };
    const wait = (e: PointerEvent) => {
      rest = { x: e.clientX, y: e.clientY };
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const [id, shape] = [api.getAppState().newElement?.id, points && straightened(points)];
        if (id && shape) show({ id, shape });
      }, HOLD);
    };
    const stop = () => {
      window.clearTimeout(timer);
      points = null;
      show(null);
    };
    const down = (e: PointerEvent) => {
      if (points) return stop(); // two fingers move the board
      const s = api.getAppState();
      if (!(e.target instanceof HTMLCanvasElement) || e.button !== 0 || s.activeTool.type !== "freedraw" || !loadSetting("straighten")) return;
      points = [scenePoint(api, e)];
      wait(e);
    };
    const move = (e: PointerEvent) => {
      if (!points) return;
      points.push(scenePoint(api, e));
      if (Math.hypot(e.clientX - rest.x, e.clientY - rest.y) <= SHAKE) return;
      if (found) show(null);
      wait(e);
    };
    const up = () => {
      const ready = found;
      if (points) stop();
      if (!ready) return;
      // after the drawing has its own step of undo, and belongs to the item that it's on
      off?.();
      off = api.onChange(() => {
        if (api.getAppState().newElement) return;
        off?.();
        off = null;
        window.setTimeout(() => replace(api, ready.id, ready.shape));
      });
    };
    box.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", stop, true);
    return () => {
      window.clearTimeout(timer);
      off?.();
      box.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", stop, true);
    };
  }, [api]);
  return <svg ref={ref} className="straight-view" aria-hidden="true">{path && <path d={path} />}</svg>;
}
