import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { toast } from "../ui/dialogs";
import { lineOf } from "./inkActions";
import { drawToScale, labelsOn, setLabels, toggleLine } from "./labelActions";
import { NOTHING } from "./toScale";
import { LINES, lineKey, nextLetter, nextMark, placesFor, targetsOf, written, type LabelMode, type LabelPlace, type LabelSpot, type LineKind } from "./labels";
import { focusBoard, keepFocus, passWheel, useInHand } from "./overlay";

const NAMES = { corner: "קודקוד", side: "צלע", angle: "זווית" };
interface Dot extends LabelPlace { shape: string; text: string; x: number; y: number }

const MODES: [LabelMode, string, string][] = [
  ["names", "שמות ומידות", "לוחצים על קודקוד, על צלע או בתוך זווית. שדה ריק מוחק"],
  ["lines", "קווי עזר", ""],
  ["=", "שוויון", "כל לחיצה על צלע או על זווית מוסיפה סימן, והרביעית מוחקת"],
  ["/", "הקבלה", "כל לחיצה על צלע מוסיפה חץ, והרביעית מוחקת"],
];

/** Places to click on the selected shapes: a corner gets the next letter, a side or an angle what is typed or a mark, and lines such as a height go out of a corner. */
export function LabelTool({ api, ids, onClose }: { api: ExcalidrawImperativeAPI; ids: readonly string[]; onClose: () => void }) {
  const [mode, setMode] = useState<LabelMode>("names");
  const [kind, setKind] = useState<LineKind>("h");
  /** The corner that a line goes out of, while the other end is chosen. */
  const [start, setStart] = useState<{ shape: string; corner: number } | null>(null);
  const [dots, setDots] = useState<Dot[]>([]);
  const [typing, setTyping] = useState<{ shape: string; spot: LabelSpot; text: string } | null>(null);
  /** What the field holds now. */
  const typed = useRef<typeof typing>(null);
  const latest = useRef(onClose);
  latest.current = onClose;
  const save = () => {
    const now = typed.current;
    typed.current = null;
    if (now) setLabels(api, now.shape, new Map([[now.spot.key, written(now.spot.kind, now.text)]]));
  };
  const type = (next: typeof typing) => {
    typed.current = next;
    setTyping(next);
    if (!next) focusBoard();
  };
  const choose = (next: LabelMode) => {
    save();
    type(null);
    setStart(null);
    setMode(next);
  };
  useInHand(api, () => (typing ? type(null) : start ? setStart(null) : onClose()));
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
        if (start && start.shape !== shape.id) return [];
        return placesFor(lineOf(shape), labels, mode, kind, start?.corner).map((place): Dot => ({ ...place, shape: shape.id, text: labels.get(place.key) ?? "", x: (place.spot.dot.x + s.scrollX) * s.zoom.value, y: (place.spot.dot.y + s.scrollY) * s.zoom.value }));
      });
      setDots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api, ids, mode, kind, start]);

  const draw = (shape: string, from: number, to: number) => {
    setStart(null);
    try {
      toggleLine(api, shape, lineKey(kind, from, to));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const open = ({ shape, spot, key, index, text }: Dot) => {
    if (mode === "=" || mode === "/") return setLabels(api, shape, new Map([[key, nextMark(text)]]));
    const scene = api.getSceneElements();
    const el = scene.find((x) => x.id === shape)!;
    if (mode === "lines") {
      const at = index!;
      if (start) return draw(shape, start.corner, at);
      const targets = targetsOf(lineOf(el), kind, at);
      return targets.length > 1 ? setStart({ shape, corner: at }) : draw(shape, at, targets[0]);
    }
    save();
    // a corner has its letter at once, and it can still be changed
    const letter = spot.kind === "corner" && !text ? nextLetter([...labelsOn(api.getSceneElements(), el).values()]) : text;
    if (letter !== text) setLabels(api, shape, new Map([[spot.key, letter]]));
    type({ shape, spot, text: letter });
  };
  const scale = () => {
    save();
    type(null);
    setStart(null);
    // each shape by itself: one without sizes doesn't stop the others
    const { selectedElementIds } = api.getAppState();
    const failed = ids.filter((id) => selectedElementIds[id]).map((id) => { try { drawToScale(api, id); return ""; } catch (e) { return (e as Error).message; } });
    const message = failed.find((m) => m && m !== NOTHING) ?? (failed.every(Boolean) ? failed[0] : "");
    if (message) toast(message, "error");
  };
  const current = typing && dots.find((d) => d.shape === typing.shape && d.spot.key === typing.spot.key);
  const lines = (Object.keys(LINES) as LineKind[]).map((k) => [k, LINES[k]] as const);
  const hint = mode !== "lines" ? MODES.find(([id]) => id === mode)![2] : start ? `לוחצים על ${kind === "d" ? "הקודקוד השני" : "הצלע שהקו מגיע אליה"}` : dots.length ? "לוחצים על הקודקוד שהקו יוצא ממנו. עוד לחיצה מוחקת" : kind === "d" ? "אלכסון יש רק במרובע ובמצולע" : "קווי עזר יש רק בצורה סגורה";

  return (
    <>
      {dots.map((d) => {
        const name = `${NAMES[d.spot.kind]} ${d.index === undefined ? d.spot.key : d.index + 1}`;
        return (
          <button key={`${d.shape} ${d.spot.key}`} type="button" className={`label-dot ${d.spot.kind} ${d === current ? "on" : ""}`} style={{ left: d.x, top: d.y }}
            data-spot={d.spot.key} aria-label={`${name}${d.text ? `: ${d.text}` : ""}`} title={`${NAMES[d.spot.kind]}${d.text ? `: ${d.text}` : ""}`}
            onMouseDown={keepFocus} onClick={() => open(d)} onWheel={passWheel} />
        );
      })}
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
        {MODES.map(([id, name]) => <button key={id} type="button" className={mode === id ? "on" : ""} aria-pressed={mode === id} onClick={() => choose(id)}>{name}</button>)}
        {mode === "lines" && <span className="divider" />}
        {mode === "lines" && lines.map(([id, name]) => <button key={id} type="button" className={kind === id ? "on" : ""} aria-pressed={kind === id} onClick={() => { setStart(null); setKind(id); }}>{name}</button>)}
        <span className="hint">{hint}</span>
        <button type="button" title="מצייר את הצורה מחדש, ביחסים שכתובים עליה" onClick={scale}>צייר לפי המידות</button>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
