import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { loadSetting } from "../settings";
import { focusBoard } from "./overlay";
import type { Point } from "./placement";
import { middleFor, placesAround, pointedAt, RADIUS } from "./wheel";

export interface WheelTool { id: string; title: string; content: ReactNode; run: () => void }

/**
 * Tools around the mouse. With a key that is held, the tool that the mouse points at is taken when the key is up.
 * Without moving, or with the right button, the wheel stays and waits for a click. Esc or a click outside closes it.
 */
export function ToolWheel({ at, held, tools, onClose }: { at: Point; /** The code of the key that is held. */ held: string | null; tools: readonly WheelTool[]; onClose: () => void }) {
  const size = loadSetting("uiSize");
  const [middle] = useState(() => middleFor(at, size, window.innerWidth, window.innerHeight));
  const [over, setOver] = useState<number | null>(null);
  const choose = (i: number) => {
    onClose();
    focusBoard(); // the button that was clicked is gone
    tools[i].run();
  };
  const latest = useRef({ over, count: tools.length, choose, onClose });
  latest.current = { over, count: tools.length, choose, onClose };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { over, count, choose, onClose } = latest.current;
      e.stopPropagation(); // the keys of the board stay quiet
      if (e.type === "keyup") return void (over !== null && e.code === held && choose(over));
      e.preventDefault();
      if (e.key === "Escape") onClose();
      else if (/^Arrow/.test(e.key)) setOver(((over ?? 0) + (over === null ? 0 : /Right|Down/.test(e.key) ? 1 : count - 1)) % count);
      else if (e.key === "Enter" && over !== null) choose(over);
    };
    const close = () => latest.current.onClose();
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      window.removeEventListener("blur", close);
    };
  }, [held]);
  return createPortal(
    <div
      className="dropdown tool-wheel"
      role="menu"
      aria-label="כלים ליד העכבר"
      onPointerMove={(e) => setOver(pointedAt(tools.length, middle, at, { x: e.clientX, y: e.clientY }))}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onContextMenu={(e) => { e.preventDefault(); onClose(); }}
    >
      {placesAround(tools.length, RADIUS * size).map((p, i) => (
        <button key={tools[i].id} type="button" role="menuitem" className={`wheel-tool ${i === over ? "on" : ""}`} style={{ left: middle.x + p.x, top: middle.y + p.y }} title={tools[i].title} aria-label={tools[i].title} onClick={() => choose(i)}>
          {tools[i].content}
        </button>
      ))}
      <span className="wheel-name" style={{ left: middle.x, top: middle.y }}>{over === null ? "" : tools[over].title}</span>
    </div>,
    document.body,
  );
}
