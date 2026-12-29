import { useRef, useState, type PointerEvent as Pointer } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getParaData, upsertParagraph, wordPlaces } from "../para/insertParagraph";
import { tinted, type Span } from "../para/marker";
import { TintButtons } from "../para/TintButtons";
import { loadSetting } from "../settings";
import { keepFocus, passWheel, scenePoint, useInHand } from "./overlay";
import { overlaps, type Box, type Point } from "./placement";
import { onScreen } from "./useBarPlace";

interface Word { word: Span; box: Box }
/** Words of one paragraph, by their places in the list. */
interface Range { id: string; from: number; to: number }

const far = (p: Point, b: Box) => {
  const [dx, dy] = [Math.max(b.x - p.x, 0, p.x - b.x - b.width), Math.max(b.y - p.y, 0, p.y - b.y - b.height)];
  return dx + 3 * dy; // first the line, and then the word in it
};

/** A marker in the hand: a click on a word of a paragraph gives it the colour, and dragging gives it to all the words on the way, until Esc. */
export function WordsTool({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const [tint, setTint] = useState<number | null>(0);
  const [over, setOver] = useState<Range | null>(null);
  const start = useRef<Range | null>(null);
  const known = useRef(new Map<string, Word[]>()); // by the picture of the paragraph
  useInHand(api, onClose);

  /** The words of a paragraph, where they are on the board now. */
  const wordsIn = (el: ExcalidrawElement): Word[] => {
    const { fileId } = el as ExcalidrawImageElement;
    const data = getParaData(el)!;
    if (!known.current.has(fileId!)) known.current.set(fileId!, wordPlaces(data));
    const k = el.width / data.baseWidth;
    return known.current.get(fileId!)!.map(({ word, box }) => ({ word, box: { x: el.x + box.x * k, y: el.y + box.y * k, width: box.width * k, height: box.height * k } }));
  };
  const paragraph = (id: string) => api.getSceneElements().find((el) => el.id === id);
  const wordAt = (at: Point, id?: string): Range | null => {
    const el = id ? paragraph(id) : api.getSceneElements().filter((x) => getParaData(x) && !x.angle && !x.locked && overlaps(x, { ...at, width: 0, height: 0 })).at(-1);
    const near = el && wordsIn(el).map(({ box }, i) => ({ i, d: far(at, box) })).sort((a, b) => a.d - b.d)[0];
    return near && (id || near.d < 12) ? { id: el.id, from: near.i, to: near.i } : null;
  };
  const reach = (e: Pointer): Range | null => {
    const at = scenePoint(api, e);
    const from = start.current;
    const now = wordAt(at, from?.id);
    return from && now ? { id: from.id, from: Math.min(from.from, now.from), to: Math.max(from.from, now.to) } : now;
  };
  const release = (e: Pointer) => {
    const range = start.current && reach(e);
    start.current = null;
    setOver(null);
    const el = range && paragraph(range.id);
    const data = getParaData(el);
    if (!range || !el || !data) return;
    const words = wordsIn(el);
    const next = tinted(data.source, Boolean(data.page), words[range.from].word.from, words[range.to].word.to, tint);
    if (next && next.value !== data.source) upsertParagraph(api, { ...data, source: next.value }, el as ExcalidrawImageElement);
  };

  const shown = over && paragraph(over.id) ? wordsIn(paragraph(over.id)!).slice(over.from, over.to + 1) : [];
  return (
    <>
      <div
        className="hand-layer words"
        aria-label="לחיצה על מילה של פסקה צובעת אותה"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = wordAt(scenePoint(api, e));
        }}
        onPointerMove={(e) => setOver(e.buttons && !start.current ? null : reach(e))}
        onPointerUp={release}
        onPointerCancel={() => { start.current = null; setOver(null); }}
        onPointerLeave={() => setOver(null)}
        onWheel={(e) => { setOver(null); passWheel(e); }}
      >
        {shown.map(({ box }, i) => {
          const { x, y, width, height } = onScreen(api.getAppState(), box);
          return <span key={i} className="word-mark" style={{ left: x, top: y, width, height, background: tint === null ? undefined : loadSetting("tintColors")[tint] }} />;
        })}
      </div>
      <div className="hand-bar" role="status" onMouseDown={keepFocus}>
        <TintButtons chosen={tint} onPick={setTint} title="הצבע שהלחיצה הבאה נותנת" />
        <button type="button" className={tint === null ? "on" : ""} aria-pressed={tint === null} onClick={() => setTint(null)}>בלי צבע</button>
        <span className="divider" />
        <span>לוחצים על מילה, או גוררים על כמה</span>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
