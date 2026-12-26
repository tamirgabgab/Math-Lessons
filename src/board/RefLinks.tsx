import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { getParaData } from "../para/insertParagraph";

interface Spot { key: string; n: number; page?: true; x: number; y: number; width: number; height: number }

/** Every (1) that is written in a paragraph is a link to the equation with this number, and "עמוד 3" to the page. `isPage`: a page that a link can lead to. */
export function RefLinks({ api, known, isPage, onJump, onPage }: { api: ExcalidrawImperativeAPI; known: () => ReadonlyMap<number, unknown>; isPage: (n: number) => boolean; onJump: (n: number) => void; onPage: (n: number) => void }) {
  const [spots, setSpots] = useState<Spot[]>([]);
  useEffect(() => {
    const read = () => {
      const s = api.getAppState();
      const zoom = s.zoom.value;
      const written = s.activeTool.type === "selection" && !s.selectedElementsAreBeingDragged ? api.getSceneElements().filter((el) => !el.angle && getParaData(el)?.refs) : [];
      const numbers = written.length ? known() : new Map();
      const next = written.flatMap((el) => {
        const { refs = [], baseWidth } = getParaData(el)!;
        const scale = el.width / baseWidth;
        return refs.flatMap((r, i): Spot[] => {
          const [x, y] = [(el.x + r.x * scale + s.scrollX) * zoom, (el.y + r.y * scale + s.scrollY) * zoom];
          const [width, height] = [r.width * scale * zoom, r.height * scale * zoom];
          return (r.page ? isPage(r.n) : numbers.has(r.n)) && x + width > 0 && y + height > 0 && x < s.width && y < s.height ? [{ key: `${el.id}-${i}`, n: r.n, ...(r.page ? { page: true } : {}), x, y, width, height }] : [];
        });
      });
      setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api, known, isPage]);
  return spots.map(({ key, n, page, x, y, width, height }) => (
    <button
      key={key}
      className="ref-link"
      aria-label={page ? `עמוד ${n}` : `משוואה (${n})`}
      title={page ? `קפיצה לעמוד ${n}` : `קפיצה למשוואה (${n})`}
      style={{ left: x, top: y, width, height }}
      onClick={() => (page ? onPage(n) : onJump(n))}
      onWheel={(e) => document.querySelector(".excalidraw canvas.interactive")?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent))}
    />
  ));
}
