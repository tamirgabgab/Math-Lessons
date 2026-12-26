import { useEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { Icon } from "../ui/icons";
import { gotoOf, type Goto } from "./links";
import { keepFocus, passWheel } from "./overlay";
import { boxOf, unitsOf } from "./units";

interface Mark { id: string; to: Goto; x: number; y: number; idle: boolean }
/** The room that the button takes at the left side of the board, when the item begins there. */
const ROOM = 84;

/** A small button beside every item that is a link. `describe` is null for a page that isn't in the lesson. */
export function GotoMarks({ api, describe, onGo }: { api: ExcalidrawImperativeAPI; describe: (to: Goto) => { label: string; title: string } | null; onGo: (to: Goto) => void }) {
  const [marks, setMarks] = useState<Mark[]>([]);
  useEffect(() => {
    const read = () => {
      const s = api.getAppState();
      const scene = api.getSceneElements();
      const linked = s.selectedElementsAreBeingDragged || !scene.some(gotoOf) ? [] : [...unitsOf(scene).values()].filter((els) => els.some(gotoOf));
      const next = linked.flatMap((els): Mark[] => {
        const el = els.find(gotoOf)!;
        const box = boxOf(els);
        // with a pen in the hand a click on the mark would stop the line
        const [x, y, w, h] = [box.x + s.scrollX, box.y + s.scrollY, box.width, box.height].map((v) => v * s.zoom.value);
        if (x + w < 0 || y + h < 0 || x > s.width || y > s.height) return [];
        return [{ id: el.id, to: gotoOf(el)!, x: Math.max(ROOM, x), y: y + Math.min(h / 2, 24), idle: s.activeTool.type !== "selection" }];
      });
      setMarks((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api]);
  return marks.map(({ id, to, x, y, idle }) => {
    const said = describe(to);
    return said && (
      <button key={id} className={`goto-mark ${idle ? "idle" : ""}`} style={{ left: x, top: y }} title={said.title} aria-label={`קישור: ${said.label}`} onMouseDown={keepFocus} onClick={() => onGo(to)} onWheel={passWheel}>
        <Icon name="link" size={13} /> {said.label}
      </button>
    );
  });
}

/** The item that a link led to blinks for a moment, so that the eye finds it. */
export function Flash({ api, id, onDone }: { api: ExcalidrawImperativeAPI; id: string; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const draw = () => {
      const els = [...unitsOf(api.getSceneElements()).values()].find((unit) => unit.some((el) => el.id === id));
      if (!els || !ref.current) return;
      const s = api.getAppState();
      const box = boxOf(els);
      const at = { left: (box.x + s.scrollX) * s.zoom.value - 8, top: (box.y + s.scrollY) * s.zoom.value - 8, width: box.width * s.zoom.value + 16, height: box.height * s.zoom.value + 16 };
      for (const [key, value] of Object.entries(at)) ref.current.style.setProperty(key, `${value}px`);
    };
    draw();
    const off = [api.onChange(draw), api.onScrollChange(() => queueMicrotask(draw))];
    const timer = window.setTimeout(() => done.current(), 2200);
    return () => {
      off.forEach((f) => f());
      window.clearTimeout(timer);
    };
  }, [api, id]);
  return <div ref={ref} className="goto-flash" aria-hidden="true" />;
}
