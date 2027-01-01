import { useEffect, useRef, type PointerEvent } from "react";
import { zoomOf } from "./zoom";

export interface Place { x: number; y: number }

/**
 * A window over the board that is dragged by its header, and stays inside the board also when the board gets smaller. `on`: it's a window now.
 * `onEnd` runs after it was dragged or resized by hand.
 */
export function useFloating(setPlace: (next: (now: Place | null) => Place | null) => void, on = true, onEnd?: () => void) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Place | null>(null);
  const pull = useRef<Place | null>(null);
  const inside = ({ x, y }: Place): Place => {
    const el = box.current;
    const parent = el?.offsetParent;
    if (!el || !parent) return { x, y };
    const zoom = zoomOf(el);
    return { x: Math.max(4, Math.min(parent.clientWidth / zoom - el.offsetWidth - 4, x)), y: Math.max(4, Math.min(parent.clientHeight / zoom - el.offsetHeight - 4, y)) };
  };
  useEffect(() => {
    const el = box.current;
    if (!on || !el?.offsetParent) return;
    const o = new ResizeObserver(() => setPlace((now) => now && inside(now)));
    o.observe(el.offsetParent);
    o.observe(el);
    return () => o.disconnect();
  }, [on]);
  const end = () => {
    if (drag.current || pull.current) onEnd?.();
    drag.current = pull.current = null;
  };
  const header = {
    onPointerDown: (e: PointerEvent) => {
      if ((e.target as Element).closest("button")) return;
      const [r, p] = [box.current!.getBoundingClientRect(), box.current!.offsetParent!.getBoundingClientRect()];
      drag.current = { x: e.clientX - r.left + p.left, y: e.clientY - r.top + p.top };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      const from = drag.current;
      const zoom = zoomOf(box.current!);
      if (from) setPlace(() => inside({ x: (e.clientX - from.x) / zoom, y: (e.clientY - from.y) / zoom }));
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
  /** For the corner that changes the size. */
  const corner = (resize: (size: { width: number; height: number }) => void) => ({
    className: "pinned-corner",
    title: "גרור כדי לשנות את הגודל",
    onPointerDown: (e: PointerEvent) => {
      const { offsetWidth, offsetHeight } = box.current!;
      const zoom = zoomOf(box.current!);
      pull.current = { x: offsetWidth - e.clientX / zoom, y: offsetHeight - e.clientY / zoom };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      const [el, from] = [box.current!, pull.current];
      const room = el.offsetParent!;
      const zoom = zoomOf(el);
      if (from) resize({ width: Math.min(room.clientWidth / zoom - el.offsetLeft - 4, from.x + e.clientX / zoom), height: Math.min(room.clientHeight / zoom - el.offsetTop - 4, from.y + e.clientY / zoom) });
    },
    onPointerUp: end,
    onPointerCancel: end,
  });
  return { box, header, corner };
}
