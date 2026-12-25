import { useEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { Icon, type IconName } from "../ui/icons";
import { getCommonBounds } from "@excalidraw/excalidraw";
import { selectedFigure } from "../probability/materialize";
import { singleSelected } from "./sceneUtils";

export interface ContextAction {
  id: string;
  label: string;
  title?: string;
  icon?: IconName;
  onSelect: () => void;
}

/** Room kept free at the bottom of the canvas for the pen bar and the zoom buttons. */
const BOTTOM = 120;

/** Actions for the selected item, floating next to it (so nothing in the top bar moves). */
export function ContextBar({
  api,
  actionsFor,
}: {
  api: ExcalidrawImperativeAPI;
  actionsFor: (el: ExcalidrawElement) => ContextAction[];
}) {
  const [target, setTarget] = useState<{ el: ExcalidrawElement; x: number; y: number } | null>(null);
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
      if (!el || !el.customData) {
        setTarget((t) => (t === null ? t : null));
        return;
      }
      const zoom = s.zoom.value;
      const [x1, y1, x2, y2] = figure ? getCommonBounds(figure.elements) : [el.x, el.y, el.x + el.width, el.y + el.height];
      const top = (y1 + s.scrollY) * zoom;
      const bottom = (y2 + s.scrollY) * zoom;
      const half = (ref.current?.offsetWidth ?? 320) / 2 + 8;
      const x = Math.min(s.width - half, Math.max(half, ((x1 + x2) / 2 + s.scrollX) * zoom));
      const y = bottom + 14 < s.height - BOTTOM ? bottom + 14 : top - 58 > 70 ? top - 58 : s.height - BOTTOM;
      if (bottom < 0 || top > s.height) return setTarget(null);
      setTarget((t) => (t && t.el === el && t.x === x && t.y === y ? t : { el, x, y }));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((fn) => fn());
  }, [api]);

  const actions = target ? actionsFor(target.el) : [];
  if (!target || actions.length === 0) return null;
  return (
    <div ref={ref} className="context-bar" role="toolbar" aria-label="פעולות על הפריט המסומן" style={{ left: target.x, top: target.y }}>
      {actions.map((a) => (
        <button key={a.id} title={a.title ?? a.label} onClick={a.onSelect}>
          {a.icon && <Icon name={a.icon} size={16} />}
          {a.label}
        </button>
      ))}
    </div>
  );
}
