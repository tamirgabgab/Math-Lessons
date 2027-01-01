import { useLayoutEffect, useRef, type RefObject } from "react";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { zoomOf } from "../ui/zoom";
import { overlaps, type Box } from "./placement";

/** A box of the scene, where it is on the screen. */
export const onScreen = (s: AppState, b: Box): Box => {
  const zoom = s.zoom.value;
  return { x: (b.x + s.scrollX) * zoom, y: (b.y + s.scrollY) * zoom, width: b.width * zoom, height: b.height * zoom };
};

/**
 * The buttons of the selected item are always at the bottom of the board, above the pens, so they never cover the next line.
 * Only when the item itself is there they go up to the top (class `up`), unless it's there too.
 */
export function useBarPlace(api: ExcalidrawImperativeAPI, ref: RefObject<HTMLElement | null>, item: () => Box | null) {
  const latest = useRef(item);
  latest.current = item;
  useLayoutEffect(() => {
    const place = () => {
      const bar = ref.current;
      const box = latest.current();
      const board = bar?.parentElement;
      if (!bar || !box || !board) return;
      const zoom = zoomOf(bar);
      const [width, height] = [bar.offsetWidth * zoom, bar.offsetHeight * zoom];
      const x = (board.clientWidth - width) / 2;
      const bottom = board.clientHeight - parseFloat(getComputedStyle(bar).getPropertyValue("--bar-bottom")) * zoom - height;
      const covers = (y: number) => overlaps({ x, y, width, height }, onScreen(api.getAppState(), box));
      bar.classList.toggle("up", covers(bottom) && !covers(16 * zoom));
    };
    place();
    const off = [api.onChange(place), api.onScrollChange(() => queueMicrotask(place))];
    return () => off.forEach((f) => f());
  });
}
