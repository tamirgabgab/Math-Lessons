import { useEffect, useRef, useState } from "react";
import { exportToCanvas } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { replaceGraphsWithSnapshots } from "../export/snapshots";
import type { Theme } from "../theme/theme";
import { Icon } from "../ui/icons";
import { useFloating, type Place } from "../ui/useFloating";
import { keepFocus } from "./overlay";
import { unitsOf } from "./units";

/** A figure gets new elements when it's edited, and only its group stays. */
export const pinOf = (el: ExcalidrawElement) => (el.customData?.kind === "figure" && el.groupIds[0]) || el.id;
export const isPinOf = (el: ExcalidrawElement, pin?: string) => !!pin && (el.id === pin || el.groupIds.includes(pin));

const PADDING = 16;
const LEAST = 180;
/** Sharp also when the window is made bigger, but not a picture that takes a second to draw. */
const LONGEST = 2400;

// one place for the pinned items of all the pages, for the whole visit
const kept = { place: null as Place | null, width: null as number | null, folded: false };

/** A small window with a picture of one item of the page, which stays on the screen while the board is scrolled. The item itself stays where it is. */
export function PinnedItem({ api, id, theme, onClose }: { api: ExcalidrawImperativeAPI; id: string; theme: Theme; onClose: () => void }) {
  const [picture, setPicture] = useState<{ url: string; width: number } | null>(null);
  const [place, setPlace] = useState(kept.place);
  const [width, setWidth] = useState(kept.width);
  const [folded, setFolded] = useState(kept.folded);
  const { box, header } = useFloating(setPlace);
  const pull = useRef<{ x: number; width: number } | null>(null);
  Object.assign(kept, { place, width, folded });

  useEffect(() => {
    let timer = 0;
    let seen = "";
    let turn = 0;
    const draw = async () => {
      const mine = ++turn;
      const unit = [...unitsOf(api.getSceneElements()).values()].find((els) => els.some((el) => isPinOf(el, id)));
      const scene = unit && replaceGraphsWithSnapshots(unit, api.getFiles());
      if (!scene?.elements.length) return setPicture(null);
      let size = 0;
      try {
        const canvas = await exportToCanvas({
          ...scene,
          appState: { exportBackground: true, viewBackgroundColor: "#ffffff", exportWithDarkMode: theme === "dark" },
          exportPadding: PADDING,
          getDimensions: (w: number, h: number) => {
            const scale = Math.min(2, LONGEST / Math.max(w, h));
            size = w;
            return { width: w * scale, height: h * scale, scale };
          },
        });
        if (mine === turn) setPicture({ url: canvas.toDataURL(), width: size });
      } catch (e) {
        console.error(e);
      }
    };
    const look = () => {
      const scene = api.getSceneElements();
      const el = scene.find((x) => isPinOf(x, id));
      const group = el?.groupIds.at(-1);
      const now = scene.filter((x) => x === el || (group && x.groupIds.includes(group)) || ("containerId" in x && x.containerId === el?.id)).map((x) => `${x.id}${x.version}`).join();
      if (now === seen) return;
      seen = now;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void draw(), 150);
    };
    look();
    const off = api.onChange(look);
    return () => {
      off();
      window.clearTimeout(timer);
      turn = -1;
    };
  }, [api, id, theme]);

  const board = box.current?.offsetParent?.clientWidth ?? 800;
  // hidden and not missing while there is no picture, so that useFloating knows it from the start
  return (
    <section
      ref={box}
      className="pinned-item"
      aria-label="שאלה נעוצה"
      dir="rtl"
      style={{ width: width ?? Math.min(picture?.width ?? 0, board * 0.45), visibility: picture ? undefined : "hidden", ...(place ? { left: place.x, top: place.y } : {}) }}
      onMouseDown={keepFocus}
    >
      <header {...header}>
        <h2><Icon name="pin" size={15} /> שאלה נעוצה</h2>
        <button className="icon-btn small" aria-expanded={!folded} title={folded ? "פתח את השאלה" : "קפל את השאלה"} aria-label={folded ? "פתח את השאלה" : "קפל את השאלה"} onClick={() => setFolded(!folded)}><Icon name={folded ? "down" : "up"} size={16} /></button>
        <button className="icon-btn small" title="הסר נעיצה. הפריט עצמו נשאר בלוח" aria-label="הסר נעיצה" onClick={onClose}><Icon name="close" size={16} /></button>
      </header>
      {picture && !folded && <div className="pinned-picture"><img src={picture.url} alt="השאלה הנעוצה" draggable={false} /></div>}
      {!folded && (
        <div
          className="pinned-corner"
          title="גרור כדי לשנות את הגודל"
          onPointerDown={(e) => {
            pull.current = { x: e.clientX, width: box.current!.offsetWidth };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const from = pull.current;
            const el = box.current!;
            if (from) setWidth(Math.max(LEAST, Math.min(el.offsetParent!.clientWidth - el.offsetLeft - 4, from.width + e.clientX - from.x)));
          }}
          onPointerUp={() => (pull.current = null)}
          onPointerCancel={() => (pull.current = null)}
        />
      )}
    </section>
  );
}
