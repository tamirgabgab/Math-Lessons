import { useEffect, useMemo, useState } from "react";
import { hashElementsVersion } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { toSegment } from "./straighten";
import { axesLines } from "./axesActions";
import { lineOf } from "./inkActions";
import { magnetsOf, pulled } from "./magnet";
import { keepFocus, onScreen, passWheel, scenePoint, useBoardChanges, useInHand } from "./overlay";
import type { Point } from "./placement";
import { labelOf } from "./labelActions";
import { turned, type Turn } from "./transform";
import { turnDrawing } from "./turnActions";

const MODES = [
  ["reflect", "שיקוף", "לוחצים על קו בלוח, או גוררים קו משלכם, והציור משתקף בו"],
  ["right", "סיבוב ↻ 90°", "לוחצים על הנקודה שמסביבה הציור מסתובב"],
  ["left", "סיבוב ↺ 90°", "לוחצים על הנקודה שמסביבה הציור מסתובב"],
] as const;
/** On the screen: how near a line or a point the mouse is, and a drag that is long enough to be a line. */
const NEAR = 12;
const LONG = 16;

/** Reflecting the drawings in a line that is on the board or is drawn for it, and turning them around a point. What is going to be is seen before the click. */
export function TurnTool({ api, ids: first, onClose }: { api: ExcalidrawImperativeAPI; ids: readonly string[]; onClose: () => void }) {
  const [ids, setIds] = useState(first);
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("reflect");
  const [keep, setKeep] = useState(false);
  const [mouse, setMouse] = useState<Point | null>(null);
  const [from, setFrom] = useState<Point | null>(null);
  useBoardChanges(api);
  useInHand(api, onClose);
  const gone = !api.getSceneElements().some((el) => ids.includes(el.id));
  useEffect(() => {
    if (gone) onClose();
  });
  const version = hashElementsVersion(api.getSceneElements()); // moving the board changes nothing here
  const { lines, magnets } = useMemo(() => {
    const scene = api.getSceneElements();
    const mine = scene.filter((el) => ids.includes(el.id) && el.type !== "text" && !labelOf(el));
    return { lines: mine.map(lineOf), magnets: magnetsOf([...scene, ...axesLines(scene)]) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ids, version]);

  const s = api.getAppState();
  const zoom = s.zoom.value;
  /** What a click at this place does. */
  const turnAt = (p: Point | null): Turn | null => {
    if (!p) return null;
    const point = pulled(p, { points: magnets.points, segments: [] }, NEAR / zoom) ?? p;
    if (mode !== "reflect") return { kind: "rotate", at: point, way: mode === "right" ? 1 : -1 };
    if (from && Math.hypot(p.x - from.x, p.y - from.y) * zoom > LONG) return { kind: "reflect", a: from, b: point };
    const [line] = magnets.segments.map((seg) => ({ seg, far: toSegment(p, seg.a, seg.b) })).filter((x) => x.far * zoom < NEAR).sort((a, b) => a.far - b.far);
    return line ? { kind: "reflect", ...line.seg } : null;
  };
  const turn = turnAt(mouse);
  const path = (line: readonly Point[]) => `M${onScreen(api, line).join("L")}`;
  const act = (p: Point) => {
    const now = turnAt(p);
    setFrom(null);
    if (!now) return;
    setIds(turnDrawing(api, ids, now, keep));
    setMouse(null); // the picture of the next one waits until the mouse moves
  };
  const hint = MODES.find(([id]) => id === mode)![2];

  return (
    <>
      <div
        className="hand-layer turn"
        aria-label="שיקוף וסיבוב"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = scenePoint(api, e);
          setMouse(p);
          setFrom(pulled(p, { points: magnets.points, segments: [] }, NEAR / zoom) ?? p);
        }}
        onPointerMove={(e) => setMouse(scenePoint(api, e))}
        onPointerUp={(e) => from && act(scenePoint(api, e))}
        onPointerCancel={() => setFrom(null)}
        onPointerLeave={() => !from && setMouse(null)}
        onWheel={passWheel}
      >
        <svg aria-hidden="true">
          {turn && lines.map((line, i) => <path key={i} className="ghost" d={path(line.map((p) => turned(p, turn)))} />)}
          {turn?.kind === "reflect" && <path className="mirror" d={path([turn.a, turn.b])} />}
          {turn?.kind === "rotate" && <circle cx={(turn.at.x + s.scrollX) * zoom} cy={(turn.at.y + s.scrollY) * zoom} r={5} />}
        </svg>
      </div>
      <div className="hand-bar wide" role="toolbar" aria-label="שיקוף וסיבוב" onMouseDown={keepFocus}>
        {MODES.map(([id, name]) => <button key={id} type="button" className={mode === id ? "on" : ""} aria-pressed={mode === id} onClick={() => setMode(id)}>{name}</button>)}
        <span className="divider" />
        <button type="button" className={keep ? "on" : ""} aria-pressed={keep} title="הציור נשאר במקומו, והמשוקף או המסובב נוסף לידו" onClick={() => setKeep(!keep)}>להשאיר גם את המקור</button>
        <span className="hint">{hint}</span>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
