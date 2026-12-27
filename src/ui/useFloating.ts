import { useEffect, useRef, type PointerEvent } from "react";

export interface Place { x: number; y: number }

/** A window over the board that is dragged by its header, and stays inside the board also when the board gets smaller. */
export function useFloating(setPlace: (next: (now: Place | null) => Place | null) => void) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Place | null>(null);
  const inside = ({ x, y }: Place): Place => {
    const el = box.current;
    const parent = el?.offsetParent;
    if (!el || !parent) return { x, y };
    return { x: Math.max(4, Math.min(parent.clientWidth - el.offsetWidth - 4, x)), y: Math.max(4, Math.min(parent.clientHeight - el.offsetHeight - 4, y)) };
  };
  useEffect(() => {
    const el = box.current;
    if (!el?.offsetParent) return;
    const o = new ResizeObserver(() => setPlace((now) => now && inside(now)));
    o.observe(el.offsetParent);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const end = () => void (drag.current = null);
  const header = {
    onPointerDown: (e: PointerEvent) => {
      if ((e.target as Element).closest("button")) return;
      const [r, p] = [box.current!.getBoundingClientRect(), box.current!.offsetParent!.getBoundingClientRect()];
      drag.current = { x: e.clientX - r.left + p.left, y: e.clientY - r.top + p.top };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      const from = drag.current;
      if (from) setPlace(() => inside({ x: e.clientX - from.x, y: e.clientY - from.y }));
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
  return { box, header };
}
