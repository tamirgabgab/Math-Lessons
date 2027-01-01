import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { readParts, type Range } from "../math/parts";
import { partBetween } from "../part/work";
import { texOf } from "./bond";
import { isEditable } from "./boardItems";
import { termAt, texOfText } from "./collect";
import { passWheel, seenAt, useBoardChanges } from "./overlay";
import { elementAtClientPoint } from "./sceneUtils";
import { isCovered } from "./svgElement";
import { useParts, type Spot } from "./useParts";

type Pick = (latex: string) => void;

/** The equation under the mouse: a click gives a term of it, and a drag all that it goes over. */
function Terms({ api, id, onPick, onGone }: { api: ExcalidrawImperativeAPI; id: string; onPick: Pick; onGone: () => void }) {
  const view = useParts(api, id, () => true, onGone);
  const [held, setHeld] = useState<{ formula: number; range: Range } | null>(null);
  if (!view) return null;
  const { formulas } = view.item;
  const pick = (formula: number, range: Range | null) => range && onPick(texOf(formulas[formula], range).trim());
  const termOf = (spot: Spot) => termAt(formulas[spot.formula], spot.path);
  return view.layer(held ? [view.boxOf(held.range, held.formula)] : [], {
    rangeOf: termOf,
    onClick: (spot) => pick(spot.formula, termOf(spot)),
    onDrag: (from, to) => {
      const range = from.formula === to.formula ? partBetween(readParts(formulas[from.formula]), from.path, to.path) : null;
      setHeld(range && { formula: from.formula, range });
    },
    onDrop: () => {
      if (held) pick(held.formula, held.range);
      setHeld(null);
    },
  });
}

/** While an equation is written: a click on a term of another line, or on a size of a drawing, puts it at the caret. Everywhere else a click is as always. */
export function CollectLayer({ api, editing, onPick }: { api: ExcalidrawImperativeAPI; editing?: string; onPick: Pick }) {
  const [over, setOver] = useState<string | null>(null);
  useBoardChanges(api);
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.buttons) return;
      const here = e.target instanceof HTMLCanvasElement || (e.target instanceof Element && e.target.closest(".collect"));
      const can = (el: ExcalidrawElement): el is ExcalidrawElement => el.id !== editing && !el.angle && !isCovered(el) && (el.type === "text" ? texOfText(el.text) !== null : isEditable(el));
      const el = here && api.getAppState().activeTool.type === "selection" ? elementAtClientPoint(api, e.clientX, e.clientY, can) : null;
      setOver(el?.id ?? null);
    };
    window.addEventListener("pointermove", onMove, true);
    return () => window.removeEventListener("pointermove", onMove, true);
  }, [api, editing]);
  const el = api.getSceneElements().find((x) => x.id === over);
  if (!el) return null;
  const k = api.getAppState().zoom.value;
  const { x: left, y: top } = seenAt(api, el);
  return (
    <div className="collect">
      {el.type !== "text" ? <Terms key={el.id} api={api} id={el.id} onPick={onPick} onGone={() => setOver(null)} /> : (
        <div
          className="collect-text" title="מכניס למשוואה" style={{ left, top, width: el.width * k, height: el.height * k }}
          onMouseDown={(e) => e.preventDefault() /* the equation keeps the caret */} onClick={() => onPick(texOfText(el.text)!)} onWheel={passWheel}
        />
      )}
    </div>
  );
}
