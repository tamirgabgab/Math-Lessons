import { useEffect, useRef, useState, type PointerEvent as Pointer } from "react";
import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { loadSetting } from "../settings";
import { passWheel } from "./overlay";
import { reach, under } from "./space";
import { boxOf, unitsOf } from "./units";

interface Drag {
  from: number;
  up: number;
  ids: Set<string>;
  before: readonly ExcalidrawElement[];
}

/** A line over the page. Dragging it moves everything under it, up or down, in one step of undo. */
export function SpaceTool({ api, at, onClose }: { api: ExcalidrawImperativeAPI; /** Height on the screen where the line waits. */ at?: number; onClose: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<number | null>(null);
  const [moved, setMoved] = useState<number | null>(null);
  const drag = useRef<Drag | null>(null);

  const sceneY = (clientY: number) => {
    const s = api.getAppState();
    return (clientY - s.offsetTop) / s.zoom.value - s.scrollY;
  };
  const local = (clientY: number) => clientY - (layer.current?.getBoundingClientRect().top ?? 0);
  const place = (dy: number) => {
    const { before, ids } = drag.current!;
    return before.map((el) => (ids.has(el.id) ? newElementWith(el, { y: el.y + dy }) : el));
  };
  const grid = () => (api.getAppState().gridModeEnabled ? loadSetting("gridSize") : null);
  /** Everything goes back to where it was. */
  const cancel = () => {
    const d = drag.current;
    drag.current = null;
    setMoved(null);
    if (d) api.updateScene({ elements: d.before, captureUpdate: CaptureUpdateAction.NEVER });
  };

  useEffect(() => {
    if (at !== undefined) setLine(local(at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      cancel();
      close.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  const press = (e: Pointer<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const units = unitsOf(api.getSceneElements());
    const y = sceneY(e.clientY);
    const { moving, up } = under(new Map([...units].map(([key, els]) => [key, boxOf(els)])), y);
    drag.current = { from: y, up, ids: new Set([...moving].flatMap((key) => units.get(key)!.map((el) => el.id))), before: api.getSceneElementsIncludingDeleted() };
    setMoved(0);
  };
  const move = (e: Pointer<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return setLine(local(e.clientY));
    const dy = reach(sceneY(e.clientY) - d.from, d.up, grid());
    if (dy === moved) return;
    setMoved(dy);
    api.updateScene({ elements: place(dy), captureUpdate: CaptureUpdateAction.NEVER });
  };
  const release = () => {
    const d = drag.current;
    if (!d) return;
    const dy = moved ?? 0;
    const next = dy && d.ids.size ? place(dy) : null;
    cancel(); // the old places come back for a moment, so that the move is one step of undo
    if (!next) return;
    api.updateScene({ elements: next, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    onClose();
  };

  const zoom = api.getAppState().zoom.value;
  const top = line ?? 0;
  const size = loadSetting("gridSize");
  const amount = moved === null ? "" : `${moved < 0 ? "סגירה" : "רווח"} של ${Math.abs(Math.round((moved / size) * 10) / 10)} משבצות`;
  return (
    <div
      ref={layer}
      className="space-tool"
      onPointerMove={move}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={() => { cancel(); onClose(); }}
      onWheel={(e) => { if (!drag.current) passWheel(e); }}
    >
      {line !== null && moved !== null && moved !== 0 && <div className="space-gap" style={{ top: Math.min(top, top + moved * zoom), height: Math.abs(moved * zoom) }} />}
      {line !== null && <div className="space-line" style={{ top: top + (moved ?? 0) * zoom }}>{moved !== null && <span>{drag.current?.ids.size === 0 ? "אין כלום מתחת לקו" : amount}</span>}</div>}
      <div className="space-hint" role="status">גוררים את הקו למטה כדי להוסיף רווח, או למעלה כדי לסגור. כל מה שמתחתיו זז יחד. Esc מבטל</div>
    </div>
  );
}
