import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { lineOf } from "./inkActions";
import { labelsOn, setLabel } from "./labelActions";
import { nextLetter, spotsOf, written, type LabelSpot } from "./labels";
import { focusBoard, keepFocus, passWheel, useInHand } from "./overlay";

const NAMES = { corner: "קודקוד", side: "צלע", angle: "זווית" };
interface Dot { shape: string; spot: LabelSpot; text: string; x: number; y: number }

/** Places to click on the selected shapes: a corner gets the next letter, and a side or an angle what is typed. */
export function LabelTool({ api, ids, onClose }: { api: ExcalidrawImperativeAPI; ids: readonly string[]; onClose: () => void }) {
  const [dots, setDots] = useState<Dot[]>([]);
  const [typing, setTyping] = useState<{ shape: string; spot: LabelSpot; text: string } | null>(null);
  /** What the field holds now. */
  const typed = useRef<typeof typing>(null);
  const latest = useRef(onClose);
  latest.current = onClose;
  const save = () => {
    const now = typed.current;
    typed.current = null;
    if (now) setLabel(api, now.shape, now.spot, written(now.spot.kind, now.text));
  };
  const type = (next: typeof typing) => {
    typed.current = next;
    setTyping(next);
    if (!next) focusBoard();
  };
  useInHand(api, () => (typing ? type(null) : onClose()));
  // however the tool is closed, what was typed stays
  useLayoutEffect(() => save, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const read = () => {
      const s = api.getAppState();
      const scene = api.getSceneElements();
      const shapes = scene.filter((el) => ids.includes(el.id) && s.selectedElementIds[el.id]);
      if (!shapes.length) return queueMicrotask(() => latest.current());
      const next = s.selectedElementsAreBeingDragged || s.isResizing || s.isRotating ? [] : shapes.flatMap((shape) => {
        const labels = labelsOn(scene, shape);
        return spotsOf(lineOf(shape)).map((spot): Dot => ({ shape: shape.id, spot, text: labels.get(spot.key) ?? "", x: (spot.dot.x + s.scrollX) * s.zoom.value, y: (spot.dot.y + s.scrollY) * s.zoom.value }));
      });
      setDots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api, ids]);

  const open = ({ shape, spot, text }: Dot) => {
    save();
    // a corner has its letter at once, and it can still be changed
    const scene = api.getSceneElements();
    const letter = spot.kind === "corner" && !text ? nextLetter([...labelsOn(scene, scene.find((el) => el.id === shape)!).values()]) : text;
    if (letter !== text) setLabel(api, shape, spot, letter);
    type({ shape, spot, text: letter });
  };
  const current = typing && dots.find((d) => d.shape === typing.shape && d.spot.key === typing.spot.key);

  return (
    <>
      {dots.map((d) => (
        <button key={`${d.shape} ${d.spot.key}`} type="button" className={`label-dot ${d.spot.kind} ${d === current ? "on" : ""}`} style={{ left: d.x, top: d.y }}
          aria-label={`${NAMES[d.spot.kind]} ${Number(d.spot.key.slice(1)) + 1}${d.text ? `: ${d.text}` : ""}`} title={`${NAMES[d.spot.kind]}${d.text ? `: ${d.text}` : ""}`}
          onMouseDown={keepFocus} onClick={() => open(d)} onWheel={passWheel} />
      ))}
      {current && (
        <input
          key={`${current.shape} ${current.spot.key}`} className="label-field" dir="ltr" autoFocus defaultValue={typing.text} spellCheck={false} autoComplete="off"
          style={{ left: current.x, top: current.y }} aria-label={`מה לכתוב ב${NAMES[current.spot.kind]}`} placeholder={current.spot.kind === "angle" ? "40, α, 90" : current.spot.kind === "side" ? "5, x+2" : "A"}
          onFocus={(e) => e.target.select()} onChange={(e) => { typed.current = { ...typing, text: e.target.value }; }} onBlur={save}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key !== "Enter") return;
            e.preventDefault();
            save();
            type(null);
          }}
        />
      )}
      <div className="hand-bar" role="toolbar" aria-label="שמות ומידות" onMouseDown={(e) => e.target instanceof HTMLButtonElement && keepFocus(e)}>
        <span className="hint">לוחצים על קודקוד, על צלע או בתוך זווית. שדה ריק מוחק</span>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
