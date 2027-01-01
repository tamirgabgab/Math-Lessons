import { focusBoard, keepFocus } from "./overlay";
import { useEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { getMathData } from "../math/insertEquation";
import { loadSetting } from "../settings";
import { Icon, type IconName } from "../ui/icons";
import { Menu, type MenuItem } from "../ui/Menu";
import { divided, grouped } from "./itemBar";
import { selectedFigure } from "../probability/materialize";
import { hasActions } from "./contextActions";
import { overlaps, type Box } from "./placement";
import { isNote, singleSelected, viewBox } from "./sceneUtils";
import { boxOf } from "./units";
import { useBarPlace } from "./useBarPlace";

export interface ContextAction {
  id: string;
  label: string;
  title?: string;
  icon?: IconName;
  /** Only the icon is shown, with the label as its hint. */
  small?: boolean;
  onSelect: () => void;
}

/** Actions for the selected item, at the bottom of the board. They are gone while the item is out of sight. */
export function ContextBar({
  api,
  actionsFor,
  actionsForMany,
  onArrange,
  closed,
}: {
  api: ExcalidrawImperativeAPI;
  actionsFor: (el: ExcalidrawElement) => ContextAction[];
  /** Several items that are selected together, and aren't one figure. */
  actionsForMany: (items: ExcalidrawElement[]) => ContextAction[];
  /** Opens the settings, where the buttons of an equation are chosen. */
  onArrange: () => void;
  /** While presenting: only a small ⋯, with everything in it. */
  closed: boolean;
}) {
  const [target, setTarget] = useState<{ items: ExcalidrawElement[]; box: Box } | null>(null);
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
      const items = el && hasActions(api, el) ? [el] : single || figure ? [] : chosen.filter((e) => !isNote(e));
      if (!items.length) {
        setTarget((t) => (t === null ? t : null));
        return;
      }
      const box = boxOf(figure?.elements ?? chosen);
      if (!overlaps(box, viewBox(api))) return setTarget(null);
      setTarget((t) => (t && t.items.length === items.length && t.items.every((e, i) => e === items[i]) && t.box.x === box.x && t.box.y === box.y ? t : { items, box }));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((fn) => fn());
  }, [api]);
  useBarPlace(api, ref, () => target?.box ?? null);

  const actions = !target ? [] : target.items.length === 1 ? actionsFor(target.items[0]) : actionsForMany(target.items);
  if (!target || actions.length === 0) return null;
  // only an equation has more buttons than there is room for
  const chosen = target.items.length === 1 && getMathData(target.items[0]) !== null;
  const { bar, more } = closed ? { bar: [], more: actions } : chosen ? divided(actions, loadSetting("itemBar")) : { bar: actions, more: [] };
  // the keyboard goes back to the board, and an action that opens a field takes it from there
  const item = (a: ContextAction): MenuItem => ({ id: a.id, label: a.label, icon: a.icon, description: a.title, onSelect: () => { focusBoard(); a.onSelect(); } });
  return (
    <div ref={ref} className="context-bar item-bar" role="toolbar" aria-label="פעולות על הפריט המסומן" onMouseDown={keepFocus}>
      {bar.map((a) => (
        <button key={a.id} className={a.small ? "small" : undefined} aria-label={a.small ? a.label : undefined} title={a.title ?? a.label} onClick={a.onSelect}>
          {a.icon && <Icon name={a.icon} size={16} />}
          {!a.small && a.label}
        </button>
      ))}
      {(chosen || closed) && (
        <Menu
          name="item"
          title={chosen ? "עוד פעולות על המשוואה" : "פעולות על הפריט המסומן"}
          className="small"
          button={<Icon name="more" size={16} />}
          brief
          sections={[
            ...grouped(more).map((g) => ({ title: g.title, items: g.items.map(item) })),
            ...(closed ? [] : [{ title: "הסרגל הזה", items: [{ id: "arrange", icon: "settings" as const, label: "בחר אילו כפתורים יהיו גלויים", description: "מה תמיד בסרגל, ומה מחכה בתפריט הזה", onSelect: onArrange }] }]),
          ]}
        />
      )}
    </div>
  );
}
