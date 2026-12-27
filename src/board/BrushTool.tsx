import { useRef, useState, type PointerEvent as Pointer } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { toast } from "../ui/dialogs";
import { describe, type Look } from "./look";
import { applyLook, dressableAt, dressableIn } from "./lookActions";
import { keepFocus, passWheel, scenePoint, useInHand } from "./overlay";
import { unionBox, type Box, type Point } from "./placement";
import { boxOf } from "./units";

/** The copied style in the hand: a click gives it to an item, and dragging gives it to all the items inside, until Esc. */
export function BrushTool({ api, look, onUse, onClose }: { api: ExcalidrawImperativeAPI; look: Look; onUse: () => void; onClose: () => void }) {
  const [marks, setMarks] = useState<Box[]>([]);
  const [area, setArea] = useState<Box | null>(null);
  const from = useRef<Point | null>(null);
  useInHand(api, onClose);

  const onScreen = (b: Box) => {
    const { zoom, scrollX, scrollY } = api.getAppState();
    return { left: (b.x + scrollX) * zoom.value, top: (b.y + scrollY) * zoom.value, width: b.width * zoom.value, height: b.height * zoom.value };
  };
  const show = (items: readonly ExcalidrawElement[]) => setMarks(items.map((el) => boxOf([el])));
  /** The dragged area, or null for a click. */
  const dragged = (to: Point): Box | null => {
    const a = from.current;
    const small = 6 / api.getAppState().zoom.value;
    return a && Math.hypot(to.x - a.x, to.y - a.y) > small ? unionBox([{ ...a, width: 0, height: 0 }, { ...to, width: 0, height: 0 }]) : null;
  };
  const itemsAt = (to: Point, box: Box | null) => {
    if (box) return dressableIn(api, box);
    const one = dressableAt(api, to);
    return one ? [one] : [];
  };
  const move = (e: Pointer) => {
    const to = scenePoint(api, e);
    const box = dragged(to);
    setArea(box);
    show(itemsAt(to, box));
  };
  const drop = () => {
    from.current = null;
    setArea(null);
  };
  const release = (e: Pointer) => {
    if (!from.current) return;
    const to = scenePoint(api, e);
    const items = itemsAt(to, dragged(to));
    drop();
    if (!items.length) return;
    try {
      applyLook(api, items, look);
      onUse();
      show(itemsAt(to, null));
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };
  return (
    <>
      <div
        className="hand-layer brush"
        aria-label="לחיצה על פריט נותנת לו את העיצוב"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          from.current = scenePoint(api, e);
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={drop}
        onPointerLeave={() => setMarks([])}
        onWheel={(e) => { setMarks([]); passWheel(e); }}
      >
        {marks.map((b, i) => <span key={i} className="brush-mark" style={onScreen(b)} />)}
        {area && <span className="brush-area" style={onScreen(area)} />}
      </div>
      <div className="hand-bar" role="status" onMouseDown={keepFocus}>
        <span className="pen-dot" style={{ background: look.color }} />
        <span>{describe(look) && <b>{describe(look)}. </b>}לוחצים על פריט, או גוררים על כמה יחד</span>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
