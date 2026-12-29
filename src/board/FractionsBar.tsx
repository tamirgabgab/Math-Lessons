import { useMemo, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getMathData, plainLatex } from "../math/insertEquation";
import { ParaView } from "../para/ParaView";
import { splitFrom, type Way } from "../substitute/fractions";
import { useBarOn } from "./useBarOn";

const WAYS: [Way, string][] = [["roots", "הצבת שורשים"], ["powers", "השוואת מקדמים"]];

/** Partial fractions line by line. The bar says what the next line is, and never the line itself, because the student sees the screen. */
export function FractionsBar({ api, id, onAdd, onClose }: { api: ExcalidrawImperativeAPI; id: string; onAdd: (el: ExcalidrawImageElement, way: Way, all: boolean) => void; onClose: () => void }) {
  const ref = useRef<HTMLFormElement>(null);
  const [el] = useBarOn(api, ref, [id], onClose) as ExcalidrawImageElement[];
  const mark = getMathData(el)?.split;
  const [way, setWay] = useState<Way>(mark?.way ?? "roots");
  const latex = plainLatex(el) ?? "";
  const state = useMemo(() => { try { return splitFrom(latex, mark, way); } catch { return null; } }, [latex, mark, way]);
  if (!el || !state) return null;
  const { next, open } = state;
  return (
    <form
      ref={ref}
      className="context-bar substitute-bar"
      aria-label="שברים חלקיים"
      onSubmit={(e) => { e.preventDefault(); onAdd(el, way, false); }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="row signs" role="group" aria-label="איך מוצאים את הקבועים">
        {WAYS.map(([value, name]) => <button key={value} type="button" aria-pressed={way === value} disabled={!open} onClick={() => setWay(value)}>{name}</button>)}
      </div>
      <div className="row">
        <button type="submit" autoFocus>השורה הבאה</button>
        <button type="button" onClick={() => onAdd(el, way, true)}>כל הדרך</button>
        <button type="button" onClick={onClose}>ביטול</button>
      </div>
      <div className="muted small"><ParaView source={`השורה הבאה: ${next[0].what}`} fontSize={13} /></div>
    </form>
  );
}
