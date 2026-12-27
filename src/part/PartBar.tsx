import { useMemo, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { singleSelected } from "../board/sceneUtils";
import { boxOf } from "../board/units";
import { useBarPlace } from "../board/useBarPlace";
import { useBoardFocus, useEscape, useParts, type Spot } from "../board/useParts";
import { plainLatex } from "../math/insertEquation";
import { MathView } from "../math/MathView";
import { readParts, type Range } from "../math/parts";
import { ParaView } from "../para/ParaView";
import { loadSetting, saveSetting } from "../settings";
import { partBetween, partsAt, replaceWith, work, type Changed, type PartOp } from "./work";

const OPS: { id: PartOp; label: string; title: string }[] = [
  { id: "simplify", label: "פשט ופתח סוגריים", title: "כינוס איברים, צמצום ופתיחת סוגריים בחלק המסומן בלבד" },
  { id: "factor", label: "פרק לגורמים", title: "החלק המסומן נכתב כמכפלה" },
  { id: "common", label: "מכנה משותף", title: "סכום של שברים נכתב כשבר אחד" },
  { id: "square", label: "השלמה לריבוע", title: "ביטוי ריבועי נכתב כריבוע ועוד מספר" },
];

interface Props {
  api: ExcalidrawImperativeAPI;
  id: string;
  /** Writes the next line. `range`: the part that was changed, in the equation itself. */
  onAdd: (el: ExcalidrawImageElement, range: Range, next: Changed) => void;
  onClose: () => void;
}

/** Work on one part of an equation: a click chooses it, and the next line has only this part changed. */
export function PartBar({ api, id, onAdd, onClose }: Props) {
  const bar = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [pick, setPick] = useState<{ latex: string; range: Range | null; spot: Spot; level: number } | null>(null);
  const [typed, setTyped] = useState("");
  const [colour, setColour] = useState(loadSetting("partColor"));
  const view = useParts(api, id, () => singleSelected(api)?.id === id && api.getAppState().activeTool.type === "selection", onClose);
  useEscape(onClose);
  useBoardFocus();
  useBarPlace(api, bar, () => (view ? boxOf([view.el]) : null));

  const latex = plainLatex(view?.el) ?? "";
  // Ctrl+Z may have brought another equation back
  const range = pick?.latex === latex ? pick.range : null;
  const ops = useMemo(() => OPS.map((op) => ({ ...op, next: range && work(latex, range, op.id) })), [latex, range]);
  const own = useMemo((): { next: Changed | null; error?: string } => {
    if (!range || !typed.trim()) return { next: null };
    try {
      return { next: replaceWith(latex, range, typed) };
    } catch (e) {
      return { next: null, error: (e as Error).message };
    }
  }, [latex, range, typed]);
  if (!view) return null;

  const click = (spot: Spot) => {
    const steps = partsAt(readParts(latex), spot.path);
    const again = range && pick!.spot.path.join() === spot.path.join();
    const level = again ? (pick!.level + 1) % steps.length : 0;
    setPick({ latex, range: steps[level] ?? null, spot, level });
  };
  const drag = (from: Spot, to: Spot) => {
    const between = partBetween(readParts(latex), from.path, to.path);
    if (between) setPick({ latex, range: between, spot: from, level: -1 });
  };
  const add = (next: Changed) => onAdd(view.el, range!, next);
  const error = pick && !range ? "כאן אין ביטוי שאפשר לעבוד עליו. לוחצים על איבר, על סוגריים או על שבר" : typed.trim() && !range ? "קודם לוחצים על החלק במשוואה" : own.error;

  return (
    <>
      {view.layer([range && view.boxOf(range)], { onClick: click, onDrag: drag })}
      <form ref={bar} className="context-bar substitute-bar" aria-label="פעולה על חלק" onSubmit={(e) => { e.preventDefault(); if (own.next) add(own.next); }}>
        <div className="row signs">
          {ops.map((op) => (
            <button key={op.id} type="button" disabled={!op.next} title={op.title} onMouseDown={(e) => e.preventDefault()} onClick={() => add(op.next!)}>{op.label}</button>
          ))}
          <label className="end" title="החלק נצבע בשתי השורות, כדי לראות מה השתנה">
            <input type="checkbox" checked={colour} onChange={(e) => { setColour(e.target.checked); saveSetting("partColor", e.target.checked); field.current?.focus(); }} /> צבע את החלק
          </label>
        </div>
        <div className="row">
          <input ref={field} autoFocus dir="ltr" aria-label="ביטוי אחר במקום החלק" placeholder="2(x+3)" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button type="submit" disabled={!own.next}>הוסף שורה</button>
          <button type="button" onClick={onClose}>סיום</button>
        </div>
        {own.next ? (
          <div className="substitute-line" dir="ltr"><MathView latex={own.next.latex} fontSize={17} /></div>
        ) : (
          <p className="muted small">{error ? <ParaView source={error} fontSize={13} /> : range ? "בוחרים פעולה, או כותבים ביטוי ששווה לחלק המסומן" : "לחיצה בוחרת חלק, ועוד לחיצה באותו מקום מרחיבה. אפשר גם לגרור על כמה איברים"}</p>
        )}
      </form>
    </>
  );
}
