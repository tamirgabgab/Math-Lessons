import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { getMathData } from "../math/insertEquation";
import { uncover } from "./axesEquation";
import { focusBoard, keepFocus, passWheel } from "./overlay";

interface Spot { id: string; x: number; y: number; width: number; height: number }

/** A click on an equation that is covered shows it, whatever tool is in the hand. */
export function Covers({ api }: { api: ExcalidrawImperativeAPI }) {
  const [spots, setSpots] = useState<Spot[]>([]);
  useEffect(() => {
    const read = () => {
      const { scrollX, scrollY, zoom: { value: zoom } } = api.getAppState();
      const next = api.getSceneElements().filter((el) => getMathData(el)?.covered).map((el): Spot => ({ id: el.id, x: (el.x + scrollX) * zoom, y: (el.y + scrollY) * zoom, width: el.width * zoom, height: el.height * zoom }));
      setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api]);
  return spots.map(({ id, x, y, width, height }) => (
    <button key={id} className="cover" aria-label="הצג את המשוואה" title="לחיצה מציגה את המשוואה" style={{ left: x, top: y, width, height }} onMouseDown={keepFocus} onClick={() => { uncover(api, id); focusBoard(); }} onWheel={passWheel} />
  ));
}
