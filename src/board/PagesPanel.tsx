import type { Page } from "../storage/db";
import { Icon } from "../ui/icons";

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
}) {
  return (
    <aside className="pages-panel" aria-label="עמודים">
      <div className="pages-list">
        {pages.map((page, i) => (
          <button
            key={page.id}
            className={`page-thumb ${i === current ? "active" : ""}`}
            onClick={() => onSelect(i)}
            title={`עמוד ${i + 1}`}
          >
            {page.thumbnail ? <img src={page.thumbnail} alt="" /> : <span className="page-empty" />}
            <span className="page-num">{i + 1}</span>
          </button>
        ))}
      </div>
      <div className="pages-actions">
        <button className="btn primary small" onClick={onAdd} title="עמוד חדש אחרי העמוד הנוכחי">
          <Icon name="plus" size={16} /> עמוד
        </button>
        <div className="pages-actions-row">
          <button className="icon-btn" onClick={() => onMove(-1)} disabled={current === 0} title="הזז את העמוד למעלה" aria-label="הזז את העמוד למעלה"><Icon name="up" size={16} /></button>
          <button className="icon-btn" onClick={() => onMove(1)} disabled={current === pages.length - 1} title="הזז את העמוד למטה" aria-label="הזז את העמוד למטה"><Icon name="down" size={16} /></button>
          <button className="icon-btn" onClick={onDuplicate} title="שכפל עמוד" aria-label="שכפל עמוד"><Icon name="copy" size={16} /></button>
          <button className="icon-btn danger" onClick={onDelete} disabled={pages.length <= 1} title="מחק עמוד" aria-label="מחק עמוד"><Icon name="trash" size={16} /></button>
        </div>
        {deletedCount > 0 && (
          <button className="link-btn small" onClick={onDeleted} title="עמודים שנמחקו ב-30 הימים האחרונים">נמחקו ({deletedCount})</button>
        )}
      </div>
    </aside>
  );
}
