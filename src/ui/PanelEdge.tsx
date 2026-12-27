import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { DEFAULTS, LIMITS, loadSetting, resetSettings, saveSetting } from "../settings";

export type PanelWidth = "knowledgeWidth" | "toolWidth";

/** The width goes to the panel through CSS, so that the panel of the teacher window can ignore it. A wide one leaves room for the board. */
export const panelStyle = (key: PanelWidth) => ({ "--panel-width": `${loadSetting(key)}px` }) as CSSProperties;

/** The edge of a side panel. Dragging it changes the width, and a double click brings the first one back. The panel is on the left of the board. */
export function PanelEdge({ of, title }: { of: PanelWidth; title: string }) {
  const { min, max, step } = LIMITS[of];
  const drag = useRef<{ panel: HTMLElement; left: number; grip: number; width: number | null } | null>(null);
  const fit = (width: number) => Math.min(max, Math.max(min, min + Math.round((width - min) / step) * step));

  const press = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId); // also over a graph, which is a page of its own
    const panel = e.currentTarget.parentElement!;
    const { left, right } = panel.getBoundingClientRect();
    drag.current = { panel, left, grip: right - e.clientX, width: null };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    // saved at the end: every save draws the whole board again
    d.width = fit(e.clientX + d.grip - d.left);
    d.panel.style.setProperty("--panel-width", `${d.width}px`);
  };
  const release = () => {
    const width = drag.current?.width;
    drag.current = null;
    if (width) saveSetting(of, width);
  };
  const reset = () => {
    drag.current = null;
    resetSettings([of]);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const by = { ArrowRight: 5, ArrowLeft: -5 }[e.key];
    if (by) saveSetting(of, fit(loadSetting(of) + by * step));
    else if (e.key === "Home") reset();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      className="panel-edge"
      role="separator"
      aria-orientation="vertical"
      aria-label={title}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={loadSetting(of)}
      tabIndex={0}
      title={`גרירה משנה את הרוחב. לחיצה כפולה מחזירה ל-${DEFAULTS[of]}`}
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onDoubleClick={reset}
      onKeyDown={onKeyDown}
    />
  );
}
