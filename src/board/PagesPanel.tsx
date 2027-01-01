import type { Page } from "../storage/db";
import { loadSetting, saveSetting, type PageBackground } from "../settings";
import { Icon, type IconName } from "../ui/icons";
import { Menu } from "../ui/Menu";
import { BACKGROUNDS, backgroundTitle } from "./background";
import { actionInfo, withKeys } from "./keys";
import { pageTitle } from "./pages";

export function PagesPanel({
  pages,
  current,
  onSelect,
  onAdd,
  onDuplicate,
  onDelete,
  onMove,
  deletedCount,
  onDeleted,
  onOverview,
  onBackground,
}: {
  pages: Page[];
  current: number;
  onSelect: (index: number) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMove: (delta: -1 | 1) => void;
  /** Pages in the trash of the lesson. */
  deletedCount: number;
  onDeleted: () => void;
  /** All the pages as big pictures. */
  onOverview: () => void;
  /** Squares, lines, dots or nothing behind the current page. */
  onBackground: (background: PageBackground) => void;
}) {
  const background = pages[current]?.background ?? "squares";
  // one page needs no pictures of pages
  const single = pages.length === 1;
  const folded = single || loadSetting("pagesFolded");
  const fold = (title: string, icon: IconName) => <button className="icon-btn" onClick={() => saveSetting("pagesFolded", !folded)} title={title} aria-label={title}><Icon name={icon} size={16} /></button>;
  return (
    <aside className={`pages-panel ${folded ? "folded" : ""}`} aria-label="עמודים">
      {folded && (
        <>
          <div className="pages-list">
            {pages.map((page, i) => (
              <button key={page.id} className={`page-mark ${i === current ? "active" : ""}`} aria-current={i === current || undefined} onClick={() => onSelect(i)} aria-label={pageTitle(page, i)}>{i + 1}</button>
            ))}
          </div>
          <div className="pages-actions">
            {single ? <button className="icon-btn" onClick={onAdd} title="עמוד חדש אחרי העמוד הנוכחי" aria-label="עמוד"><Icon name="plus" size={18} /></button> : fold("פתח את טור העמודים", "forward")}
          </div>
        </>
      )}
      <div className="pages-whole">
        <div className="pages-list">
          {pages.map((page, i) => (
            <button
              key={page.id}
              className={`page-thumb ${i === current ? "active" : ""}`}
              onClick={() => onSelect(i)}
              title={pageTitle(page, i)}
            >
              {page.thumbnail ? <img src={page.thumbnail} alt="" /> : <span className="page-empty" />}
              <span className="page-num"><bdi>{i + 1}</bdi>{page.name && ` · ${page.name}`}</span>
            </button>
          ))}
        </div>
        <div className="pages-actions">
          <div className="pages-actions-row">
            <button className="btn primary small" onClick={onAdd} title="עמוד חדש אחרי העמוד הנוכחי">
              <Icon name="plus" size={16} /> עמוד
            </button>
            {!single && fold(folded ? "השאר את הטור פתוח" : "קפל את הטור למספרים", folded ? "pin" : "back")}
          </div>
          <button className="btn small" onClick={onOverview} title={withKeys("כל העמודים בתמונות גדולות: סדר, שמות, שכפול ומחיקה של כמה יחד", "overview")}>
            <Icon name="pages" size={16} /> כל העמודים
          </button>
          <div className="pages-actions-row">
            <button className="icon-btn" onClick={() => onMove(-1)} disabled={current === 0} title="הזז את העמוד למעלה" aria-label="הזז את העמוד למעלה"><Icon name="up" size={16} /></button>
            <button className="icon-btn" onClick={() => onMove(1)} disabled={current === pages.length - 1} title="הזז את העמוד למטה" aria-label="הזז את העמוד למטה"><Icon name="down" size={16} /></button>
            <button className="icon-btn" onClick={onDuplicate} title="שכפל עמוד" aria-label="שכפל עמוד"><Icon name="copy" size={16} /></button>
            <button className="icon-btn danger" onClick={onDelete} disabled={pages.length <= 1} title="מחק עמוד" aria-label="מחק עמוד"><Icon name="trash" size={16} /></button>
          </div>
          <Menu
            title="רקע העמוד"
            className="link-btn small"
            button={<>רקע: {backgroundTitle(background)}</>}
            sections={[{ title: "רקע לעמוד הזה", items: BACKGROUNDS.map((b) => ({ id: b.id, label: b.title, icon: b.id === background ? "check" : actionInfo(b.id).icon, onSelect: () => onBackground(b.id) })) }]}
          />
          {deletedCount > 0 && (
            <button className="link-btn small" onClick={onDeleted} title={`עמודים שנמחקו ב-${loadSetting("trashDays")} הימים האחרונים`}>נמחקו ({deletedCount})</button>
          )}
        </div>
      </div>
    </aside>
  );
}
