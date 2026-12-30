import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { getParaData } from "../para/insertParagraph";
import { uncover } from "./axesEquation";
import { inside, middle } from "./ink";
import { cellCover, nextStage, stageOf, uncoverCell, uncoverStage } from "./coverActions";
import { focusBoard, keepFocus, passWheel } from "./overlay";
import { isCovered } from "./svgElement";

interface Spot { id: string; cell: boolean; para?: boolean; /** The tree that is uncovered one stage at a time. */ tree?: string; x: number; y: number; width: number; height: number }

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
        if (!cell && !isCovered(el)) return [];
        const stage = cell ? stageOf(el) : undefined;
        if (stage !== undefined) {
          const tree = el.groupIds[0];
          if (stage !== nextStage(scene.filter((x) => x.groupIds[0] === tree))) return [];
          // the "?" alone is too small for the mouse
          return [{ id: el.id, cell, tree, x: (el.x - 12 + scrollX) * zoom, y: (el.y - 5 + scrollY) * zoom, width: (el.width + 24) * zoom, height: (el.height + 10) * zoom }];
        }
        const { x, y, width, height } = (cell && scene.find((c) => c.type === "rectangle" && c.groupIds[0] === el.groupIds[0] && inside(middle(el), c))) || el;
        return [{ id: el.id, cell, para: getParaData(el) !== null, x: (x + scrollX) * zoom, y: (y + scrollY) * zoom, width: width * zoom, height: height * zoom }];
      });
      setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api]);
  return spots.map(({ id, cell, para, tree, x, y, width, height }) => {
    const [label, title] = tree ? ["הצג את ההסתברויות של השלב", "לחיצה מציגה את כל ההסתברויות של השלב הזה, והחישוב שלהן נכתב מתחת לעץ"] : cell ? ["הצג את הערך", "לחיצה מציגה את הערך"] : para ? ["הצג את המשפט", "לחיצה מציגה את המשפט"] : ["הצג את המשוואה", "לחיצה מציגה את המשוואה"];
    const show = () => { if (tree) uncoverStage(api, tree); else (cell ? uncoverCell : uncover)(api, id); focusBoard(); };
    return <button key={id} className="cover" aria-label={label} title={title} style={{ left: x, top: y, width, height }} onMouseDown={keepFocus} onClick={show} onWheel={passWheel} />;
  });
}
