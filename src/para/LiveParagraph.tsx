import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { overlaps, type Box, type Point } from "../board/placement";
import { keepInView, nextLinePlace, placementCenter, viewBox } from "../board/sceneUtils";
import { boxOf } from "../board/units";
import { onScreen } from "../board/useBarPlace";
import { getParaData } from "./insertParagraph";

export interface ParaPicture { url: string; width: number; height: number }

/**
 * The paragraph that is being written, in its place on the board. It's a picture over the canvas and not an element,
 * so nothing is saved and there is no step of undo until it's added.
 */
export function LiveParagraph({ api, picture, existing, place }: {
  api: ExcalidrawImperativeAPI;
  picture: ParaPicture;
  /** The paragraph that is being changed. It's covered, and the new one is in its place. */
  existing?: ExcalidrawImageElement;
  /** Its right upper corner, when it's in a free place that was found for it: the paragraph is added exactly there. */
  place: RefObject<Point | null>;
}) {
  const img = useRef<HTMLImageElement>(null);
  const cover = useRef<HTMLDivElement>(null);

  const where = (): { box: Box; old?: ExcalidrawElement } | null => {
    const { width, height } = picture;
    if (existing) {
      const old = api.getSceneElements().find((el) => el.id === existing.id);
      const data = getParaData(old);
      if (!old || !data) return null;
      const scale = old.width / data.baseWidth;
      return { old, box: { x: old.x + old.width - width * scale, y: old.y, width: width * scale, height: height * scale } };
    }
    const line = nextLinePlace(api, width, height, { align: "right" });
    if (line) {
      place.current = null;
      return { box: { ...line, width, height } };
    }
    // it doesn't jump with every letter: it stays while there is room there
    const kept = place.current && { x: place.current.x - width, y: place.current.y, width, height };
    if (kept && overlaps(kept, viewBox(api)) && !api.getSceneElements().some((el) => overlaps(boxOf([el]), kept))) return { box: kept };
    const center = placementCenter(api, width, height);
    const box = { x: center.x - width / 2, y: center.y - height / 2, width, height };
    place.current = { x: box.x + width, y: box.y };
    return { box };
  };

  const draw = () => {
    const now = where();
    const put = (el: HTMLElement | null, box: Box | undefined, angle = 0) => {
      if (!el) return;
      el.style.display = box ? "" : "none";
      if (!box) return;
      const { x, y, width, height } = onScreen(api.getAppState(), box);
      Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, transform: angle ? `rotate(${angle}rad)` : "" });
    };
    put(cover.current, now?.old, now?.old?.angle);
    put(img.current, now?.box, now?.old?.angle);
    return now?.box;
  };
  const latest = useRef(draw);
  latest.current = draw;

  useLayoutEffect(() => {
    const box = latest.current();
    if (box) keepInView(api, box);
  }, [api, picture, existing]);
  useEffect(() => {
    const redraw = () => void latest.current();
    const off = [api.onChange(redraw), api.onScrollChange(() => queueMicrotask(redraw))];
    return () => off.forEach((f) => f());
  }, [api]);

  return (
    <div className="live-para" aria-label="הפסקה על הלוח" role="img">
      <div ref={cover} className="live-cover" />
      <img ref={img} className="math-img" src={picture.url} alt="" />
    </div>
  );
}
