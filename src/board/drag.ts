import type { PointerEvent as Pressed } from "react";
import type { Box, Point } from "./placement";

/**
 * Dragging something from a panel to the board. Whoever shows it says what a click would add (`run`), and the board says where it goes.
 * There is one board in a window. The teacher window and the home screen have none, so nothing can be dragged there.
 */
export interface DropTarget {
  /** Is this place on the board, and which line will the item go on from? On the screen. */
  look: (at: Point, line: boolean) => { guide: Box | null } | null;
  drop: (at: Point, line: boolean, run: () => void) => void;
}
let target: DropTarget | null = null;
export const setDropTarget = (next: DropTarget | null) => void (target = next);

/** A click that moves a little is still a click. */
const START = 6;

/** Props of what can be dragged. A line goes under the line that it's let go near to; a figure stays exactly where it was let go. */
export const draggable = (run: () => void, kind: "line" | "figure" = "line") => ({
  "data-drag": "",
  // the teacher window shows the same panels, without a board
  title: globalThis.location?.hash.startsWith("#/board") ? "אפשר לגרור ללוח" : undefined,
  onPointerDown: (e: Pressed<HTMLElement>) => begin(e, run, kind === "line"),
});

function begin(e: Pressed<HTMLElement>, run: () => void, line: boolean) {
  const source = e.currentTarget;
  const inner = (e.target as Element).closest("button, a, input, select");
  // a finger scrolls the panel
  if (!target || e.button !== 0 || e.pointerType === "touch" || (inner && inner !== source && source.contains(inner))) return;
  const from = { x: e.clientX, y: e.clientY };
  let layer: HTMLElement | null = null;
  let [ghost, guide]: (HTMLElement | null)[] = [null, null];

  const start = () => {
    // over everything, also over the graphs, which would take the mouse
    layer = document.createElement("div");
    layer.className = "drag-layer";
    guide = layer.appendChild(document.createElement("div"));
    guide.className = "drag-guide";
    ghost = layer.appendChild(document.createElement("div"));
    ghost.className = "drag-ghost";
    ghost.dir = "rtl";
    ghost.style.maxWidth = `${source.offsetWidth || 360}px`;
    ghost.appendChild(source.cloneNode(true));
    document.body.appendChild(layer);
    document.getSelection()?.removeAllRanges();
  };
  const move = (m: PointerEvent) => {
    if (!layer) {
      if (Math.hypot(m.clientX - from.x, m.clientY - from.y) < START) return;
      start();
    }
    m.preventDefault();
    const at = { x: m.clientX, y: m.clientY };
    const found = target?.look(at, line) ?? null;
    ghost!.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
    layer!.classList.toggle("off", !found);
    const place = found?.guide;
    guide!.hidden = !place;
    if (place) Object.assign(guide!.style, { left: `${place.x}px`, top: `${place.y}px`, width: `${place.width}px` });
  };
  const end = () => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", end, true);
    window.removeEventListener("keydown", key, true);
    window.removeEventListener("blur", end);
    source.removeEventListener("dragstart", stop);
    if (!layer) return;
    // the click that comes after the drag isn't a click on the card
    window.addEventListener("click", stop, true);
    setTimeout(() => {
      window.removeEventListener("click", stop, true);
      layer?.remove();
    });
  };
  const up = (u: PointerEvent) => {
    const dragged = Boolean(layer);
    end();
    const at = { x: u.clientX, y: u.clientY };
    if (dragged && target?.look(at, line)) target.drop(at, line, run);
  };
  const key = (k: KeyboardEvent) => {
    if (k.key !== "Escape" || !layer) return;
    stop(k);
    end();
  };
  const stop = (x: Event) => {
    x.preventDefault();
    x.stopPropagation();
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", end, true);
  window.addEventListener("keydown", key, true);
  window.addEventListener("blur", end);
  source.addEventListener("dragstart", stop); // a picture has a drag of its own
}
