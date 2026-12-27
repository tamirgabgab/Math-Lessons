import { newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { useEffect, useRef, useState } from "react";
import { MathView } from "../math/MathView";
import { branchesTex, canPick, onPaths, toggled, type Branch } from "../probability/branches";
import { COLORS } from "../probability/shapes";
import { toast } from "../ui/dialogs";
import { lineOf } from "./inkActions";
import { keepFocus, passWheel, useInHand } from "./overlay";
import type { Point } from "./placement";
import { putUnder } from "./systemActions";
import { boxOf } from "./units";

const PICKED = "#e03131";
const GIVEN = "#1971c2";
export const branchOf = (el: ExcalidrawElement): Branch | null => el.customData?.branch ?? null;

/** Dots at the ends of the branches: a click adds the path to the sum, and "בתנאי" makes what was picked the condition. */
export function TreeTool({ api, groupId, onClose }: { api: ExcalidrawImperativeAPI; groupId: string; onClose: () => void }) {
  const inTree = () => api.getSceneElements().filter((el) => el.groupIds.includes(groupId));
  const [picked, setPicked] = useState<string[]>([]);
  const [given, setGiven] = useState<string[] | null>(null);
  const [lines, setLines] = useState<{ branch: Branch; from: Point; to: Point }[]>([]);
  const latest = useRef(onClose);
  latest.current = onClose;
  useInHand(api, onClose);
  useEffect(() => {
    const read = () => {
      const s = api.getAppState();
      const next = inTree().flatMap((el) => {
        const branch = branchOf(el);
        if (!branch) return [];
        const ends = lineOf(el).map((p) => ({ x: (p.x + s.scrollX) * s.zoom.value, y: (p.y + s.scrollY) * s.zoom.value }));
        return [{ branch, from: ends[0], to: ends[ends.length - 1] }];
      });
      if (!next.length) return queueMicrotask(() => latest.current());
      setLines((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, groupId]);

  const branches = lines.map((l) => l.branch);
  const [red, blue] = [onPaths(picked), onPaths(given ?? [])];
  const colourOf = (path: string) => (red.has(path) ? PICKED : blue.has(path) ? GIVEN : null);
  let latex = "";
  let error = "";
  try {
    if (picked.length) latex = branchesTex(branches, picked, given);
  } catch (e) {
    error = (e as Error).message;
  }
  const write = () => {
    try {
      // the colours of the last calculation go back to ink
      const scene = api.getSceneElementsIncludingDeleted().map((el) => {
        const branch = !el.isDeleted && el.groupIds.includes(groupId) ? branchOf(el) : null;
        if (!branch) return el;
        const strokeColor = colourOf(branch.path) ?? ([PICKED, GIVEN].includes(el.strokeColor) ? COLORS.ink : el.strokeColor);
        return strokeColor === el.strokeColor ? el : newElementWith(el, { strokeColor });
      });
      putUnder(api, scene, boxOf(inTree()), [latex]);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <>
      <svg className="tree-paths" aria-hidden="true">
        {lines.map(({ branch: { path }, from, to }) => { const colour = colourOf(path); return colour && <line key={path} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={colour} />; })}
      </svg>
      {lines.map(({ branch, to }) => (
        canPick(branch.path, given) && (
          <button key={branch.path} type="button" className={`label-dot ${picked.includes(branch.path) ? "on" : ""}`} style={{ left: to.x, top: to.y }}
            data-branch={branch.path} aria-label={`ענף ${branch.label}`} aria-pressed={picked.includes(branch.path)} title={branch.label}
            onMouseDown={keepFocus} onClick={() => setPicked(toggled(branches, picked, branch.path))} onWheel={passWheel} />
        )
      ))}
      <div className="hand-bar" role="toolbar" aria-label="חישוב מהענפים" onMouseDown={(e) => e.target instanceof HTMLButtonElement && keepFocus(e)}>
        <button type="button" className={given ? "on" : ""} aria-pressed={Boolean(given)} disabled={!given && !picked.length} title="מה שסומן נעשה התנאי, ואז מסמנים בתוכו את מה ששואלים עליו"
          onClick={() => { setGiven(given ? null : picked); setPicked(given ?? []); }}>בתנאי</button>
        <button type="button" disabled={!picked.length} onClick={() => setPicked([])}>נקה</button>
        <button type="button" disabled={!latex} onClick={write}>כתוב מתחת לעץ</button>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
        {latex ? <span className="tree-line" dir="ltr"><MathView latex={latex} fontSize={17} /></span> : <span className="hint">{error || (given ? "התנאי כחול. לוחצים על הענפים שבתוכו, של המאורע ששואלים עליו" : "לוחצים על הקצה של ענף, והמסלול אליו נכפל. עוד ענפים מתחברים לסכום")}</span>}
      </div>
    </>
  );
}
