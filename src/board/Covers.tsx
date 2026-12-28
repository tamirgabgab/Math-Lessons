import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { getMathData } from "../math/insertEquation";
import { uncover } from "./axesEquation";
import { inside, middle } from "./ink";
import { cellCover, uncoverCell } from "./limitActions";
import { focusBoard, keepFocus, passWheel } from "./overlay";

interface Spot { id: string; cell: boolean; x: number; y: number; width: number; height: number }

/** A click on an equation or on a cell that is covered shows it, whatever tool is in the hand. */
export function Covers({ api }: { api: ExcalidrawImperativeAPI }) {
  const [spots, setSpots] = useState<Spot[]>([]);
  useEffect(() => {
    const read = () => {
      const { scrollX, scrollY, zoom: { value: zoom } } = api.getAppState();
      const scene = api.getSceneElements();
      // of a cell, all of it is the button
      const next = scene.flatMap((el): Spot[] => {
        const cell = cellCover(el) !== null;
        if (!cell && !getMathData(el)?.covered) return [];
        const { x, y, width, height } = (cell && scene.find((c) => c.type === "rectangle" && c.groupIds[0] === el.groupIds[0] && inside(middle(el), c))) || el;
        return [{ id: el.id, cell, x: (x + scrollX) * zoom, y: (y + scrollY) * zoom, width: width * zoom, height: height * zoom }];
      });
      setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api]);
  return spots.map(({ id, cell, x, y, width, height }) => (
    <button key={id} className="cover" aria-label={cell ? "הצג את הערך" : "הצג את המשוואה"} title={cell ? "לחיצה מציגה את הערך" : "לחיצה מציגה את המשוואה"} style={{ left: x, top: y, width, height }} onMouseDown={keepFocus} onClick={() => { (cell ? uncoverCell : uncover)(api, id); focusBoard(); }} onWheel={passWheel} />
  ));
}
