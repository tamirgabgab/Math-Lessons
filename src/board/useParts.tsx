import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { colorable, type Colorable } from "../math/colorable";
import type { Range } from "../math/parts";
import { COLORS } from "../ui/EditorDock";
import { focusBoard } from "./overlay";
import type { Box } from "./placement";

/** A part on the screen, relative to the corner of the picture. */
export interface Spot extends Box { formula: number; path: number[] }

/** The colour that parts get. It's kept for the next equation. null: clicks take the colour away. */
export const chosen: { color: string | null } = { color: COLORS[2].value };
/** The colour that is always one: for what changed in a line. */
export const partColor = () => chosen.color ?? COLORS[2].value;

const inside = (path: readonly number[], of: readonly number[]) => of.every((x, i) => path[i] === x);
const inRange = (s: Spot, formula: number, r: Range) => s.formula === formula && s.path.length > r.path.length && inside(s.path, r.path) && s.path[r.path.length] >= r.from && s.path[r.path.length] < r.to;

function union(spots: readonly Box[]): Box | null {
  if (!spots.length) return null;
  const x = Math.min(...spots.map((s) => s.x));
  const y = Math.min(...spots.map((s) => s.y));
  return { x, y, width: Math.max(...spots.map((s) => s.x + s.width)) - x, height: Math.max(...spots.map((s) => s.y + s.height)) - y };
}

/** The part under the mouse: the smallest letter there, or the nearest one. Between letters it's what holds them, such as a fraction. */
function spotAt(spots: readonly Spot[], x: number, y: number, reach = 24): Spot | null {
  const away = (s: Box) => Math.hypot(Math.max(s.x - x, 0, x - s.x - s.width), Math.max(s.y - y, 0, y - s.y - s.height));
  const letters = spots.filter((s) => !spots.some((o) => o !== s && o.formula === s.formula && o.path.length > s.path.length && inside(o.path, s.path)));
  const best = (list: readonly Spot[], reach: number) => list.filter((s) => away(s) <= reach).sort((a, b) => away(a) - away(b) || a.width * a.height - b.width * b.height)[0];
  return best(letters, 3) ?? best(spots, 0) ?? best(letters, reach) ?? null;
}

interface Mouse {
  onClick: (spot: Spot) => void;
  /** What a click takes. Without it, the part itself is what is lit under the mouse. */
  rangeOf?: (spot: Spot) => Range | null;
  /** From the part where the button went down to the one under the mouse now. The drag goes on outside the equation too. */
  onDrag?: (from: Spot, to: Spot) => void;
  /** The end of a drag. */
  onDrop?: () => void;
  /** What the mouse carries. */
  carried?: React.ReactNode;
}
interface Parts {
  el: ExcalidrawImageElement;
  item: Colorable;
  zoom: number;
  /** Where the element is on the board, in pixels. */
  left: number;
  top: number;
  /** How much bigger the element is than its picture at scale 1. */
  size: number;
  boxOf: (range: Range, formula?: number) => Box | null;
  /** The part that is nearest to a place on the screen. null: the places aren't measured yet. */
  spotAt: (at: { clientX: number; clientY: number }) => Spot | null;
  /** The layer over the element: an invisible copy of its picture, and the marks. Without `mouse` clicks go through it. */
  layer: (marks: readonly (Box | null)[], mouse?: Mouse) => React.ReactNode;
}

/**
 * The parts of an equation on the board, as places on the screen. An invisible copy of the picture, with an id on every part, lies on the element.
 * `alive` is asked after every change of the board, and when it isn't, `onClose` is called.
 */
export function useParts(api: ExcalidrawImperativeAPI, id: string, alive: () => boolean, onClose: () => void): Parts | null {
  const read = () => {
    const el = api.getSceneElements().find((x) => x.id === id);
    return el && alive() ? { el: el as ExcalidrawImageElement, s: api.getAppState() } : null;
  };
  const [view, setView] = useState<{ el: ExcalidrawImageElement; s: AppState } | null>(read);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [over, setOver] = useState<Spot | null>(null);
  const copy = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const press = useRef<{ from: Spot; moved: boolean } | null>(null);
  const [hand, setHand] = useState({ x: 0, y: 0 });
  const latest = useRef({ read, onClose });
  latest.current = { read, onClose };

  useEffect(() => {
    const update = () => {
      const next = latest.current.read();
      if (!next) latest.current.onClose();
      else setView((old) => (old && old.el === next.el && ["scrollX", "scrollY", "width", "height"].every((k) => old.s[k as "scrollX"] === next.s[k as "scrollX"]) && old.s.zoom.value === next.s.zoom.value ? old : next));
    };
    update();
    const off = [api.onChange(update), api.onScrollChange(() => queueMicrotask(update))];
    return () => off.forEach((f) => f());
  }, [api, id]);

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
        const [, formula, path] = /^p(\d+)_([\d-]*)b?$/.exec(g.id) ?? [];
        const b = g.getBoundingClientRect();
        return path && b.width + b.height > 0 ? [{ formula: Number(formula), path: path.split("-").map(Number), x: b.left - frame.left, y: b.top - frame.top, width: b.width, height: b.height }] : [];
      }),
    );
  }, [picture, scale]);

  if (!view || !el || !item || !picture) return null;
  const [left, top] = [(el.x + view.s.scrollX) * zoom, (el.y + view.s.scrollY) * zoom];
  const under = (e: { clientX: number; clientY: number }, reach?: number) => {
    const frame = area.current!.getBoundingClientRect();
    return spotAt(spots, e.clientX - frame.left, e.clientY - frame.top, reach);
  };
  const boxOf = (range: Range, formula = 0) => union(spots.filter((s) => inRange(s, formula, range)));
  const events = ({ onClick, onDrag, onDrop }: Mouse): React.HTMLAttributes<HTMLDivElement> => ({
    onPointerDown: (e) => onDrag && e.currentTarget.setPointerCapture(e.pointerId),
    onMouseDown: (e) => {
      e.preventDefault(); // a field that has the focus keeps it
      const from = e.button === 0 ? under(e) : null;
      press.current = from && { from, moved: false };
    },
    onMouseMove: (e) => {
      if (!(e.buttons & 1)) press.current = null;
      const held = press.current;
      const spot = under(e, held ? Infinity : undefined);
      setOver(spot);
      const frame = area.current!.getBoundingClientRect();
      if (held) setHand({ x: e.clientX - frame.left, y: e.clientY - frame.top });
      if (!onDrag || !held || !spot || (!held.moved && spot.path.join() === held.from.path.join())) return;
      held.moved = true;
      onDrag(held.from, spot);
    },
    onMouseUp: () => press.current?.moved && onDrop?.(),
    onMouseLeave: () => setOver(null),
    onClick: (e) => {
      const spot = under(e);
      if (spot && !press.current?.moved) onClick(spot);
      press.current = null; // a drag that comes from somewhere else isn't of this part
    },
    onWheel: (e) => document.querySelector(".excalidraw canvas.interactive")?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent)),
  });
  return {
    el, item, zoom, left, top,
    size: el.width / picture.width,
    boxOf,
    spotAt: (at) => (spots.length ? under(at, Infinity) : null),
    layer: (marks, mouse) => {
      const range = over && mouse?.rangeOf?.(over);
      const lit = range ? boxOf(range, over!.formula) : mouse ? over : null;
      return (
      <div ref={area} className="parts-area" style={{ left, top, width: el.width * zoom, height: el.height * zoom, ...(mouse ? { cursor: over ? "pointer" : "default" } : { pointerEvents: "none" }) }} {...(mouse && events(mouse))}>
        <div ref={copy} className="parts-copy" style={{ width: picture.width, height: picture.height, transform: `scale(${scale})` }} />
        {lit && <span className="part-over" style={{ left: lit.x - 2, top: lit.y - 2, width: lit.width + 4, height: lit.height + 4 }} />}
        {mouse?.carried && <span className="part-carried" style={{ left: hand.x, top: hand.y }}>{mouse.carried}</span>}
        {marks.map((m, i) => m && <span key={i} className="part-marked" style={{ left: m.x - 4, top: m.y - 4, width: m.width + 8, height: m.height + 8 }} />)}
      </div>
      );
    },
  };
}

/** When a bar closes the keyboard goes back to the board, for Ctrl+Z, unless the bar went on to the next line. */
export function useBoardFocus() {
  useEffect(() => () => { if (!document.activeElement?.closest(".substitute-bar")) focusBoard(); }, []);
}

/** Esc closes, before the board gets it. */
export function useEscape(onEscape: () => void) {
  const latest = useRef(onEscape);
  latest.current = onEscape;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      latest.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}
