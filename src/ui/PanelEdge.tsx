import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { zoomOf } from "./zoom";
import { DEFAULTS, LIMITS, loadSetting, resetSettings, saveSetting } from "../settings";

export type PanelWidth = "knowledgeWidth" | "toolWidth";
export type EditorHeight = "equationHeight" | "paragraphHeight";

/** The width goes to the panel through CSS, so that the panel of the teacher window can ignore it. A wide one leaves room for the board. */
export const panelStyle = (key: PanelWidth) => ({ "--panel-width": `${loadSetting(key)}px` }) as CSSProperties;
export const editorStyle = (key: EditorHeight) => ({ "--editor-height": `${loadSetting(key)}px` }) as CSSProperties;

/**
 * The edge of a side panel, which is on the left of the board, or of an editor, which is under it. Dragging it changes the width of the panel,
 * or the height of the field of the editor, and a double click brings the first one back.
 */
export function PanelEdge({ of, title }: { of: PanelWidth | EditorHeight; title: string }) {
  const { min, max, step } = LIMITS[of];
  const tall = of === "equationHeight" || of === "paragraphHeight";
  const drag = useRef<{ panel: HTMLElement; from: number; at: number; size: number | null } | null>(null);
  const fit = (size: number) => Math.min(max, Math.max(min, min + Math.round((size - min) / step) * step));

  const press = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId); // also over a graph, which is a page of its own
    const panel = e.currentTarget.parentElement!;
    // what is on the screen: a small window shows less than the setting
    drag.current = { panel, from: tall ? panel.querySelector<HTMLElement>("math-field, .para-input")!.offsetHeight : panel.offsetWidth, at: tall ? e.clientY : e.clientX, size: null };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    // saved at the end: every save draws the whole board again
    d.size = fit(d.from + (tall ? d.at - e.clientY : e.clientX - d.at) / zoomOf(d.panel));
    d.panel.style.setProperty(tall ? "--editor-height" : "--panel-width", `${d.size}px`);
  };
  const release = () => {
    const size = drag.current?.size;
    drag.current = null;
    if (size) saveSetting(of, size);
  };
  const reset = () => {
    drag.current = null;
    resetSettings([of]);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (by) saveSetting(of, fit(loadSetting(of) + by * step));
    else if (e.key === "Home") reset();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      className={`panel-edge ${tall ? "tall" : ""}`}
      role="separator"
      aria-orientation={tall ? "horizontal" : "vertical"}
      aria-label={title}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={loadSetting(of)}
      tabIndex={0}
      title={`גרירה משנה את ${tall ? "הגובה" : "הרוחב"}. לחיצה כפולה מחזירה ל-${DEFAULTS[of]}`}
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onDoubleClick={reset}
      onKeyDown={onKeyDown}
    />
  );
}
