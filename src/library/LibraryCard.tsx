import { useMemo, useState } from "react";
import { installFonts, textFont } from "../fonts/fonts";
import { latexToSvg } from "../math/latexToSvg";
import { parseParagraph } from "../para/parse";
import { paragraphHtml } from "../para/renderParagraph";
import { CARD_SIMS, SIMS } from "../sim";
import { Icon } from "../ui/icons";
import type { PanelActions } from "./KnowledgePanel";
import { KIND_TITLE } from "./search";
import type { LibraryItem } from "./types";

const htmlCache = new Map<string, string>();

/** The item's content as HTML. Text is escaped by paragraphHtml; formulas are MathJax SVG. */
export function itemHtml(item: LibraryItem): string {
  installFonts();
  const key = item.kind + textFont() + item.body;
  let html = htmlCache.get(key);
  if (html === undefined) {
    try {
      html =
        item.kind === "formula"
          ? latexToSvg(item.body, { fontSize: 17, color: "currentColor" }).svg
          : paragraphHtml(parseParagraph(item.body), { fontSize: 14, color: "currentColor" });
    } catch {
      html = "";
    }
    htmlCache.set(key, html);
  }
  return html;
}

export function LibraryCard({
  item,
  from,
  pinned,
  onPin,
  onInsert,
  onSimulate,
  onEdit,
  onEditSnippet,
  onDeleteSnippet,
}: PanelActions & {
  item: LibraryItem;
  /** Where a search result belongs. */
  from?: string;
  pinned: boolean;
  onPin?: () => void;
}) {
  // long texts start closed: the title is enough to recognise them
  const folds = item.kind === "method" || item.kind === "theorem";
  const [open, setOpen] = useState(!folds);
  const sim = CARD_SIMS[item.id];
  const html = useMemo(() => (open ? itemHtml(item) : ""), [open, item]);

  return (
    <article className={`lib-card ${item.kind}`}>
      <header>
        {folds ? (
          <button className="lib-title" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {item.title} <span className="chevron" aria-hidden="true" />
          </button>
        ) : (
          <span className="lib-title">{item.title}</span>
        )}
      </header>
      {open && (
        <button className="lib-content" onClick={() => onInsert(item)} title="לחץ כדי להוסיף ללוח" aria-label={`הוסף ללוח: ${item.title}`}>
          <span className={item.kind === "formula" ? "rich formula" : "rich"} dangerouslySetInnerHTML={{ __html: html }} />
        </button>
      )}
      <footer>
        <span className="muted small">
          {[item.kind !== "formula" && KIND_TITLE[item.kind], !item.builtin && "שלי", from].filter(Boolean).join(" · ")}
        </span>
        <span className="spacer" />
        {!item.builtin && onEditSnippet && (
          <button className="icon-btn small" onClick={() => onEditSnippet(item)} title="ערוך את פרטי הקטע" aria-label="ערוך את פרטי הקטע"><Icon name="settings" size={15} /></button>
        )}
        {!item.builtin && onDeleteSnippet && (
          <button className="icon-btn small danger" onClick={() => onDeleteSnippet(item)} title="מחק מהספרייה" aria-label="מחק מהספרייה"><Icon name="trash" size={15} /></button>
        )}
        {sim && onSimulate && (
          <button className="chip-btn" onClick={() => onSimulate(sim.sim, sim.state)} title={`מוסיף ללוח את ההדמיה: ${SIMS[sim.sim].title}`}><Icon name="play" size={13} /> הדמיה</button>
        )}
        {onPin && (
          <button className={`icon-btn small ${pinned ? "on" : ""}`} aria-pressed={pinned} onClick={onPin} title={pinned ? "הסר הצמדה" : "הצמד לתלמיד"} aria-label={pinned ? "הסר הצמדה" : "הצמד לתלמיד"}><Icon name="pin" size={15} /></button>
        )}
        {onEdit && (
          <button className="icon-btn small" onClick={() => onEdit(item)} title="פתח בעורך לפני ההוספה" aria-label="פתח בעורך"><Icon name="edit" size={15} /></button>
        )}
        <button className="icon-btn small add" onClick={() => onInsert(item)} title="הוסף ללוח" aria-label={`הוסף ללוח: ${item.title}`}><Icon name="plus" size={16} /></button>
      </footer>
    </article>
  );
}
