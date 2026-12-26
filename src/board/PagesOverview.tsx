import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import { usePagePicture } from "../export/pagePicture";
import type { PageBackground } from "../settings";
import type { Page } from "../storage/db";
import { Icon } from "../ui/icons";
import { Menu } from "../ui/Menu";
import { Modal } from "../ui/Modal";
import { BACKGROUNDS, backgroundTitle } from "./background";
import { actionInfo } from "./keys";
import { chosen, pageTitle, type Ids } from "./pages";

export interface PagesActions {
  open: (index: number) => void;
  /** The chosen pages go before the page that is in place `to` now. */
  move: (ids: Ids, to: number) => void;
  shift: (ids: Ids, by: -1 | 1) => void;
  /** Returns the ids of the copies. */
  duplicate: (ids: Ids) => Promise<string[]>;
  remove: (ids: Ids) => void;
  background: (ids: Ids, background: PageBackground) => void;
  rename: (id: string, name: string) => void;
}

/** All the pages as big pictures: drag to change the order, choose several and do something to all of them. */
export function PagesOverview({ pages, current, files, on, onClose }: { pages: Page[]; current: number; files: BinaryFiles; on: PagesActions; onClose: () => void }) {
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const anchor = useRef<string | null>(null);
  const [dragged, setDragged] = useState<ReadonlySet<string> | null>(null);
  const [drop, setDrop] = useState<number | null>(null);
  const order = pages.map((p) => p.id);
  // a page that was deleted isn't chosen any more
  const ids = new Set(order.filter((id) => marked.has(id)));
  const all = ids.size === pages.length;

  const click = (id: string, index: number, e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => {
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey) return on.open(index);
    mark(id, e.shiftKey ? "range" : "toggle");
  };
  const mark = (id: string, how: "toggle" | "range") => {
    setMarked(chosen(order, ids, id, how, anchor.current));
    anchor.current = id;
  };
  const finish = () => {
    setDragged(null);
    setDrop(null);
  };
  const place = (e: DragEvent<HTMLElement>, index: number) => {
    if (!dragged) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const box = e.currentTarget.getBoundingClientRect();
    // the pages go from right to left, so the left half is after the page
    setDrop(e.clientX < box.left + box.width / 2 ? index + 1 : index);
  };
  const count = ids.size === 1 ? "עמוד אחד מסומן" : `${ids.size} עמודים מסומנים`;

  return (
    <Modal title="כל העמודים" onClose={onClose} className="overview">
      <div className="overview-bar" role="toolbar" aria-label="פעולות על העמודים המסומנים">
        <button className="btn small" onClick={() => setMarked(all ? new Set() : new Set(order))}>{all ? "בטל את הסימון" : "סמן הכול"}</button>
        <span className="muted small" role="status">{ids.size ? count : "לחיצה על תמונה פותחת את העמוד. גרירה משנה את הסדר."}</span>
        {ids.size > 0 && (
          <span className="overview-actions">
            <button className="icon-btn" onClick={() => on.shift(ids, -1)} title="הזז מקום אחד קודם" aria-label="הזז מקום אחד קודם"><Icon name="back" size={16} /></button>
            <button className="icon-btn" onClick={() => on.shift(ids, 1)} title="הזז מקום אחד אחרי" aria-label="הזז מקום אחד אחרי"><Icon name="forward" size={16} /></button>
            <button className="btn small" onClick={() => void on.duplicate(ids).then((copies) => setMarked(new Set(copies)))}><Icon name="copy" size={16} /> שכפל</button>
            <Menu
              title="רקע לעמודים המסומנים"
              className="btn small"
              button={<><Icon name="grid" size={16} /> רקע</>}
              sections={[{ title: "רקע לעמודים המסומנים", items: BACKGROUNDS.map((b) => ({ id: b.id, label: b.title, icon: actionInfo(b.id).icon, onSelect: () => on.background(ids, b.id) })) }]}
            />
            <button className="btn small danger" disabled={all} title={all ? "בשיעור נשאר תמיד לפחות עמוד אחד" : undefined} onClick={() => on.remove(ids)}><Icon name="trash" size={16} /> מחק</button>
          </span>
        )}
      </div>
      <ul className="overview-grid" onDragOver={(e) => dragged && e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (dragged && drop !== null) on.move(dragged, drop); finish(); }}>
        {pages.map((page, i) => (
          <li
            key={page.id}
            className={`overview-page ${ids.has(page.id) ? "marked" : ""} ${dragged?.has(page.id) ? "dragged" : ""} ${drop === i ? "drop-before" : ""} ${drop === pages.length && i === pages.length - 1 ? "drop-after" : ""}`}
            draggable
            onDragStart={(e) => {
              // a drag inside the name selects its text
              if ((e.target as HTMLElement).closest?.("input")) return e.preventDefault();
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", pageTitle(page, i));
              setDragged(ids.has(page.id) ? ids : new Set([page.id]));
            }}
            onDragOver={(e) => place(e, i)}
            onDragEnd={finish}
          >
            <PageCard page={page} index={i} current={i === current} files={files} marked={ids.has(page.id)} onClick={(e) => click(page.id, i, e)} onMark={(range) => mark(page.id, range ? "range" : "toggle")} onRename={(name) => on.rename(page.id, name)} />
          </li>
        ))}
      </ul>
    </Modal>
  );
}

function PageCard({ page, index, current, files, marked, onClick, onMark, onRename }: { page: Page; index: number; current: boolean; files: BinaryFiles; marked: boolean; onClick: (e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => void; onMark: (range: boolean) => void; onRename: (name: string) => void }) {
  const { url } = usePagePicture(page, files, 640);
  const [name, setName] = useState(page.name ?? "");
  useEffect(() => setName(page.name ?? ""), [page.name]);
  const save = () => name.trim() !== (page.name ?? "") && onRename(name);
  const latest = useRef(save);
  latest.current = save;
  // the window can be closed with Esc while the name is being written
  useEffect(() => () => void latest.current(), []);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter") (e.target as HTMLInputElement).blur();
  };
  return (
    <>
      <button type="button" className="overview-picture" data-autofocus={current || undefined} onClick={onClick} aria-label={`פתח את ${pageTitle(page, index)}`} aria-current={current ? "page" : undefined}>
        {url ? <img src={url} alt="" draggable={false} /> : <span className="muted small">עמוד ריק</span>}
      </button>
      <label className="overview-mark" title="סימון. Shift ולחיצה מסמנים את כל העמודים עד כאן">
        <input type="checkbox" checked={marked} aria-label={`סמן את עמוד ${index + 1}`} onChange={(e) => onMark((e.nativeEvent as unknown as MouseEvent).shiftKey)} />
      </label>
      <div className="overview-name">
        <span className={`overview-num ${current ? "here" : ""}`} title={current ? "העמוד שעל הלוח" : undefined}>{index + 1}</span>
        <input value={name} placeholder="שם, למשל שאלה 3 סעיף ב" aria-label={`שם לעמוד ${index + 1}`} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={save} onKeyDown={onKey} />
        {page.background && <span className="muted small" title={`רקע: ${backgroundTitle(page.background)}`}><Icon name={actionInfo(page.background).icon} size={14} /></span>}
      </div>
    </>
  );
}
