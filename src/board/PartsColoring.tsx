import { useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { colorable } from "../math/colorable";
import { ladder, paint, readParts, withoutColors, write, type Range } from "../math/parts";
import { COLORS } from "../ui/EditorDock";
import { Icon } from "../ui/icons";
import { addNote } from "./notes";
import { singleSelected } from "./sceneUtils";
import { boxOf } from "./units";
import { useBarPlace } from "./useBarPlace";
import { chosen, useEscape, useParts, type Spot } from "./useParts";

/** The last click: what was there before it, how much it marks, and what it left. */
interface Pick { spot: Spot; before: string; level: number; result: string; range: Range | null }

/** Colouring parts of an equation with clicks on the board. */
export function PartsColoring({ api, id, onClose }: { api: ExcalidrawImperativeAPI; id: string; onClose: () => void }) {
  const [color, setColor] = useState(chosen.color);
  const [pick, setPick] = useState<Pick | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  // another tool, another item, or the item is gone
  const view = useParts(api, id, () => singleSelected(api)?.id === id && api.getAppState().activeTool.type === "selection", onClose);
  useEscape(() => (note !== null ? setNote(null) : onClose()));

  // with its notes
  const group = view?.el.groupIds.at(-1);
  useBarPlace(api, bar, () => (view ? boxOf(group ? api.getSceneElements().filter((e) => e.groupIds.includes(group)) : [view.el]) : null));
  if (!view) return null;
  const { el, item, zoom, left, top } = view;

  const live = pick && item.formulas[pick.spot.formula] === pick.result ? pick : null;

  /** Colours what the click means at this level. The last level leaves the equation as it was. */
  const apply = (spot: Spot, before: string, level: number, to: string | null) => {
    try {
      const root = readParts(before);
      const steps = ladder(root, spot.path);
      const range = steps[level % (steps.length + 1)] ?? null;
      const result = range ? write(paint(root, range, to)) : write(root);
      if (result !== item.formulas[spot.formula]) item.change(api, spot.formula, result);
      setPick({ spot, before, level, result, range });
    } catch (e) {
      console.error(e);
    }
  };
  const click = (spot: Spot) => {
    const again = live && live.spot.formula === spot.formula && live.spot.path.join() === spot.path.join();
    if (again) apply(spot, live.before, live.level + 1, color);
    else apply(spot, item.formulas[spot.formula], 0, color);
  };
  const choose = (to: string | null) => {
    setColor((chosen.color = to));
    if (live?.range) apply(live.spot, live.before, live.level, to);
  };
  const marked = live?.range ? view.boxOf(live.range, live.spot.formula) : null;
  const coloured = item.formulas.some((f) => f.includes("\\textcolor"));

  const add = () => {
    if (!note?.trim() || !marked) return;
    const part = { x: el.x + marked.x / zoom, y: el.y + marked.y / zoom, width: marked.width / zoom, height: marked.height / zoom };
    const size = Number((el.customData as { fontSize?: number }).fontSize ?? 22) * view.size;
    addNote(api, id, part, note, color ?? COLORS[0].value, Math.max(16, Math.round(size * 0.75)));
    setNote(null);
  };

  return (
    <>
      {view.layer([marked], { onClick: click })}
      <div ref={bar} className="context-bar parts-bar" role="toolbar" aria-label="צביעת חלקים">
        {note === null ? (
          <>
            <div className="swatches" role="radiogroup" aria-label="צבע">
              {COLORS.slice(1).map((c) => (
                <button key={c.value} role="radio" aria-checked={c.value === color} className={`swatch ${c.value === color ? "selected" : ""}`} style={{ background: c.value }} onClick={() => choose(c.value)} aria-label={c.name} title={c.name} />
              ))}
            </div>
            <button className={color === null ? "on" : ""} aria-pressed={color === null} title="לחיצה על חלק מחזירה אותו לצבע הרגיל" onClick={() => choose(null)}><Icon name="eraser" size={16} />בלי צבע</button>
            <button disabled={!marked} title={marked ? "חץ מהסבר קצר אל החלק המסומן" : "קודם לוחצים על חלק במשוואה"} onClick={() => setNote("")}><Icon name="plus" size={16} />חץ והסבר</button>
            {coloured && <button title="מחזיר את כל המשוואה לצבע הרגיל" onClick={() => { item.formulas.forEach((f, i) => { if (f.includes("\\textcolor")) colorable(singleSelected(api))?.change(api, i, withoutColors(f)); }); setPick(null); }}>נקה הכול</button>}
            <button className="done" title="Esc" onClick={onClose}><Icon name="check" size={16} />סיום</button>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); add(); }}>
            <input autoFocus aria-label="ההסבר" placeholder="הסבר קצר, למשל: נגזרת פנימית" value={note} onChange={(e) => setNote(e.target.value)} />
            <button type="submit" disabled={!note.trim()}>הוסף</button>
            <button type="button" onClick={() => setNote(null)}>ביטול</button>
          </form>
        )}
      </div>
      {!pick && <p className="parts-hint" style={{ left: left + (el.width * zoom) / 2, top: top + el.height * zoom + 12 }}>לחיצה צובעת, ועוד לחיצה באותו מקום מרחיבה</p>}
    </>
  );
}
