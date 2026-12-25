import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../ui/icons";
import { pushDesmosState, type GgbApp } from "./graphs";

/**
 * One graph over the whole screen. It is a second copy of the graph; closing it writes the result
 * back to the graph on the board.
 */
export function GraphFocus({ id, app, onClose }: { id: string; app: GgbApp; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);

  const close = useCallback(() => {
    const calculator = (frame.current?.contentWindow as { calculator?: { getState: () => unknown } } | null)?.calculator;
    if (calculator) {
      const state = JSON.stringify(calculator.getState());
      window.mlGgbBridge?.onChange(id, state, null);
      pushDesmosState(id, state);
    }
    onClose();
  }, [id, onClose]);

  useEffect(() => {
    const bridge = window.mlGgbBridge;
    if (bridge) bridge.closeFocus = close;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      if (bridge) delete bridge.closeFocus;
    };
  }, [close]);

  return createPortal(
    <div className="graph-focus" role="dialog" aria-modal="true" aria-label="גרף על כל המסך">
      <div className="graph-focus-header">
        <button className="btn small" onClick={close} autoFocus>
          <Icon name="back" size={16} /> חזור ללוח
        </button>
        <span className="muted small">כל שינוי כאן נשמר בגרף שעל הלוח</span>
      </div>
      <iframe ref={frame} title="Desmos" src={`${import.meta.env.BASE_URL}desmos.html?key=${encodeURIComponent(id)}&app=${app}&focus=1`} />
    </div>,
    document.body,
  );
}
