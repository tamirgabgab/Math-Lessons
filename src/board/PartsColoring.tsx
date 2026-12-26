import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getCommonBounds } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { colorable } from "../math/colorable";
import { ladder, paint, readParts, withoutColors, write, type Range } from "../math/parts";
import { COLORS } from "../ui/EditorDock";
import { Icon } from "../ui/icons";
import { placeBar } from "./ContextBar";
import { addNote } from "./notes";
import type { Box } from "./placement";
import { selectedOf } from "./sceneUtils";

/** A part on the screen, relative to the corner of the picture. */
interface Spot extends Box { formula: number; path: number[] }
/** The last click: what was there before it, how much it marks, and what it left. */
interface Pick { spot: Spot; before: string; level: number; result: string; range: Range | null }

// kept for the next equation
let lastColor: string | null = COLORS[2].value;

const inside = (path: readonly number[], of: readonly number[]) => of.every((x, i) => path[i] === x);
const inRange = (s: Spot, formula: number, r: Range) => s.formula === formula && s.path.length > r.path.length && inside(s.path, r.path) && s.path[r.path.length] >= r.from && s.path[r.path.length] < r.to;

function union(spots: readonly Box[]): Box | null {
  if (!spots.length) return null;
  const x = Math.min(...spots.map((s) => s.x));
  const y = Math.min(...spots.map((s) => s.y));
  return { x, y, width: Math.max(...spots.map((s) => s.x + s.width)) - x, height: Math.max(...spots.map((s) => s.y + s.height)) - y };
}

/** The part under the mouse: the smallest letter there, or the nearest one. Between letters it's what holds them, such as a fraction. */
function spotAt(spots: readonly Spot[], x: number, y: number): Spot | null {
  const away = (s: Box) => Math.hypot(Math.max(s.x - x, 0, x - s.x - s.width), Math.max(s.y - y, 0, y - s.y - s.height));
  const letters = spots.filter((s) => !spots.some((o) => o !== s && o.formula === s.formula && o.path.length > s.path.length && inside(o.path, s.path)));
  const best = (list: readonly Spot[], reach: number) => list.filter((s) => away(s) <= reach).sort((a, b) => away(a) - away(b) || a.width * a.height - b.width * b.height)[0];
  return best(letters, 3) ?? best(spots, 0) ?? best(letters, 24) ?? null;
}

/** Colouring parts of an equation with clicks on the board. An invisible copy of the picture, with an id on every part, lies on the element. */
export function PartsColoring({ api, id, onClose }: { api: ExcalidrawImperativeAPI; id: string; onClose: () => void }) {
  const read = () => {
    const el = selectedOf(api.getSceneElements(), api.getAppState().selectedElementIds);
    return el?.id === id ? { el: el as ExcalidrawImageElement, s: api.getAppState() } : null;
  };
  const [view, setView] = useState<{ el: ExcalidrawImageElement; s: AppState } | null>(read);
  const [color, setColor] = useState(lastColor);
  const [pick, setPick] = useState<Pick | null>(null);
  const [over, setOver] = useState<Spot | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const copy = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const update = () => {
      const next = read();
      // another tool, another item, or the item is gone
      if (!next || next.s.activeTool.type !== "selection") close.current();
      else setView((old) => (old && old.el === next.el && ["scrollX", "scrollY", "width", "height"].every((k) => old.s[k as "scrollX"] === next.s[k as "scrollX"]) && old.s.zoom.value === next.s.zoom.value ? old : next));
    };
    const off = [api.onChange(update), api.onScrollChange(() => queueMicrotask(update))];
    return () => off.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      if (note !== null) setNote(null);
      else close.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [note]);

  const el = view?.el;
  const item = useMemo(() => colorable(el), [el?.fileId]); // eslint-disable-line react-hooks/exhaustive-deps
  const picture = useMemo(() => item?.picture() ?? null, [item]);
  const zoom = view?.s.zoom.value ?? 1;
  const scale = el && picture ? (el.width * zoom) / picture.width : 1;

  useLayoutEffect(() => {
    const host = copy.current;
    if (!host || !picture) return;
    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    const svg = document.importNode(new DOMParser().parseFromString(picture.svg, "image/svg+xml").documentElement, true);
    svg.setAttribute("width", String(picture.width));
    svg.setAttribute("height", String(picture.height));
    root.replaceChildren(svg);
  }, [picture]);
  useLayoutEffect(() => {
    const [host, frame] = [copy.current?.shadowRoot, area.current?.getBoundingClientRect()];
    if (!host || !frame) return;
    setSpots(
      [...host.querySelectorAll('[id^="p"]')].flatMap((g): Spot[] => {
        const [, formula, path] = /^p(\d+)_([\d-]*)$/.exec(g.id) ?? [];
        const b = g.getBoundingClientRect();
        return path && b.width + b.height > 0 ? [{ formula: Number(formula), path: path.split("-").map(Number), x: b.left - frame.left, y: b.top - frame.top, width: b.width, height: b.height }] : [];
      }),
    );
  }, [picture, scale]);

  if (!view || !el || !item || !picture) return null;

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
  const click = (x: number, y: number) => {
    const spot = spotAt(spots, x, y);
    if (!spot) return;
    const again = live && live.spot.formula === spot.formula && live.spot.path.join() === spot.path.join();
    if (again) apply(spot, live.before, live.level + 1, color);
    else apply(spot, item.formulas[spot.formula], 0, color);
  };
  const choose = (to: string | null) => {
    setColor((lastColor = to));
    if (live?.range) apply(live.spot, live.before, live.level, to);
  };
  const marked = live?.range ? union(spots.filter((s) => inRange(s, live.spot.formula, live.range!))) : null;
  const coloured = item.formulas.some((f) => f.includes("\\textcolor"));

  const left = (el.x + view.s.scrollX) * zoom;
  const top = (el.y + view.s.scrollY) * zoom;
  const group = el.groupIds.at(-1);
  const place = placeBar(view.s, getCommonBounds(group ? api.getSceneElements().filter((e) => e.groupIds.includes(group)) : [el]), bar.current?.offsetWidth ?? 420, true);
  const add = () => {
    if (!note?.trim() || !marked) return;
    const part = { x: el.x + marked.x / zoom, y: el.y + marked.y / zoom, width: marked.width / zoom, height: marked.height / zoom };
    const size = Number((el.customData as { fontSize?: number }).fontSize ?? 22) * (el.width / picture.width);
    addNote(api, id, part, note, color ?? COLORS[0].value, Math.max(16, Math.round(size * 0.75)));
    setNote(null);
  };
  const point = (e: React.MouseEvent) => {
    const frame = area.current!.getBoundingClientRect();
    return [e.clientX - frame.left, e.clientY - frame.top] as const;
  };

  return (
    <>
      <div
        ref={area}
        className="parts-area"
        style={{ left, top, width: el.width * zoom, height: el.height * zoom, cursor: over ? "pointer" : "default" }}
        onMouseDown={(e) => e.preventDefault()}
        onMouseMove={(e) => setOver(spotAt(spots, ...point(e)))}
        onMouseLeave={() => setOver(null)}
        onClick={(e) => click(...point(e))}
        onWheel={(e) => document.querySelector(".excalidraw canvas.interactive")?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent))}
      >
        <div ref={copy} className="parts-copy" style={{ width: picture.width, height: picture.height, transform: `scale(${scale})` }} />
        {over && <span className="part-over" style={{ left: over.x - 2, top: over.y - 2, width: over.width + 4, height: over.height + 4 }} />}
        {marked && <span className="part-marked" style={{ left: marked.x - 4, top: marked.y - 4, width: marked.width + 8, height: marked.height + 8 }} />}
      </div>
      {place && (
        <div ref={bar} className="context-bar parts-bar" role="toolbar" aria-label="צביעת חלקים" style={{ left: place.x, top: place.y }}>
          {note === null ? (
            <>
              <div className="swatches" role="radiogroup" aria-label="צבע">
                {COLORS.slice(1).map((c) => (
                  <button key={c.value} role="radio" aria-checked={c.value === color} className={`swatch ${c.value === color ? "selected" : ""}`} style={{ background: c.value }} onClick={() => choose(c.value)} aria-label={c.name} title={c.name} />
                ))}
              </div>
              <button className={color === null ? "on" : ""} aria-pressed={color === null} title="לחיצה על חלק מחזירה אותו לצבע הרגיל" onClick={() => choose(null)}><Icon name="eraser" size={16} />בלי צבע</button>
              <button disabled={!marked} title={marked ? "חץ מהסבר קצר אל החלק המסומן" : "קודם לוחצים על חלק במשוואה"} onClick={() => setNote("")}><Icon name="plus" size={16} />חץ והסבר</button>
              {coloured && <button title="מחזיר את כל המשוואה לצבע הרגיל" onClick={() => { item.formulas.forEach((f, i) => { if (f.includes("\\textcolor")) colorable(read()?.el)?.change(api, i, withoutColors(f)); }); setPick(null); }}>נקה הכול</button>}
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
      )}
      {!pick && place && <p className="parts-hint" style={{ left: left + (el.width * zoom) / 2, top: top + el.height * zoom + 12 }}>לחיצה צובעת, ועוד לחיצה באותו מקום מרחיבה</p>}
    </>
  );
}
