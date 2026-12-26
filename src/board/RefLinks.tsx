import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { getParaData } from "../para/insertParagraph";

interface Spot { key: string; n: number; x: number; y: number; width: number; height: number }

/** Every (1) that is written in a paragraph is a link to the equation with this number. */
export function RefLinks({ api, known, onJump }: { api: ExcalidrawImperativeAPI; known: () => ReadonlyMap<number, unknown>; onJump: (n: number) => void }) {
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
          return numbers.has(r.n) && x + width > 0 && y + height > 0 && x < s.width && y < s.height ? [{ key: `${el.id}-${i}`, n: r.n, x, y, width, height }] : [];
        });
      });
      setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api, known]);
  return spots.map(({ key, n, x, y, width, height }) => (
    <button
      key={key}
      className="ref-link"
      aria-label={`משוואה (${n})`}
      title={`קפיצה למשוואה (${n})`}
      style={{ left: x, top: y, width, height }}
      onClick={() => onJump(n)}
      onWheel={(e) => document.querySelector(".excalidraw canvas.interactive")?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent))}
    />
  ));
}
