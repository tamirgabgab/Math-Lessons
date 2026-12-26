import { keepFocus } from "./overlay";
import { useEffect, useRef, useState } from "react";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { Icon, type IconName } from "../ui/icons";
import { getCommonBounds } from "@excalidraw/excalidraw";
import { selectedFigure } from "../probability/materialize";
import { isNote, singleSelected } from "./sceneUtils";

export interface ContextAction {
  id: string;
  label: string;
  title?: string;
  icon?: IconName;
  /** Only the icon is shown, with the label as its hint. */
  small?: boolean;
  onSelect: () => void;
}

/** Room kept free at the bottom of the canvas for the pen bar and the zoom buttons. */
const BOTTOM = 120;

/** Where a bar of buttons stands next to an item, given in scene coordinates: under it when there is room, or above it. */
export function placeBar(s: AppState, [x1, y1, x2, y2]: readonly number[], width: number, above = false): { x: number; y: number } | null {
  const zoom = s.zoom.value;
  const top = (y1 + s.scrollY) * zoom;
  const bottom = (y2 + s.scrollY) * zoom;
  if (bottom < 0 || top > s.height) return null;
  const half = Math.min(width / 2 + 8, s.width / 2);
  const under = bottom + 14 < s.height - BOTTOM ? bottom + 14 : null;
  const over = top - 58 > 70 ? top - 58 : null;
  return {
    x: Math.min(s.width - half, Math.max(half, ((x1 + x2) / 2 + s.scrollX) * zoom)),
    y: (above ? (over ?? under) : (under ?? over)) ?? s.height - BOTTOM,
  };
}

/** Actions for the selected item, floating next to it (so nothing in the top bar moves). */
export function ContextBar({
  api,
  actionsFor,
  actionsForMany,
}: {
  api: ExcalidrawImperativeAPI;
  actionsFor: (el: ExcalidrawElement) => ContextAction[];
  /** Several items that are selected together, and aren't one figure. */
  actionsForMany: (items: ExcalidrawElement[]) => ContextAction[];
}) {
  const [target, setTarget] = useState<{ items: ExcalidrawElement[]; x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = () => {
      const s = api.getAppState();
      const busy =
        s.selectedElementsAreBeingDragged || s.isResizing || s.isRotating || s.editingTextElement || s.newElement || s.croppingElementId || s.contextMenu;
      const single = busy ? null : singleSelected(api);
      // a figure is selected as a group; its first element speaks for all of it
      const figure = busy || single ? null : selectedFigure(api);
      const el = single ?? figure?.elements.find((e) => e.customData) ?? null;
      const chosen = busy ? [] : api.getSceneElements().filter((e) => s.selectedElementIds[e.id]);
      const items = el?.customData ? [el] : single || figure ? [] : chosen.filter((e) => !isNote(e));
      if (!items.length) {
        setTarget((t) => (t === null ? t : null));
        return;
      }
      const around = figure?.elements ?? chosen;
      const place = placeBar(s, getCommonBounds(around), ref.current?.offsetWidth ?? 320);
      if (!place) return setTarget(null);
      const { x, y } = place;
      setTarget((t) => (t && t.items.length === items.length && t.items.every((e, i) => e === items[i]) && t.x === x && t.y === y ? t : { items, x, y }));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((fn) => fn());
  }, [api]);

  const actions = !target ? [] : target.items.length === 1 ? actionsFor(target.items[0]) : actionsForMany(target.items);
  if (!target || actions.length === 0) return null;
  return (
    <div ref={ref} className="context-bar" role="toolbar" aria-label="פעולות על הפריט המסומן" style={{ left: target.x, top: target.y }} onMouseDown={keepFocus}>
      {actions.map((a) => (
        <button key={a.id} className={a.small ? "small" : undefined} aria-label={a.small ? a.label : undefined} title={a.title ?? a.label} onClick={a.onSelect}>
          {a.icon && <Icon name={a.icon} size={16} />}
          {!a.small && a.label}
        </button>
      ))}
    </div>
  );
}
