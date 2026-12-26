import { daysLeft } from "../home/trash";
import type { DeletedPage } from "../storage/db";
import { Icon } from "../ui/icons";
import { Modal } from "../ui/Modal";

/** The pages of the lesson that were deleted and can still come back. */
export function DeletedPages({ pages, onRestore, onClose }: { pages: DeletedPage[]; onRestore: (id: string) => void; onClose: () => void }) {
  return (
    <Modal title="עמודים שנמחקו" onClose={onClose} className="deleted-pages">
      <div className="board-grid">
        {pages.map(({ page, deletedAt }) => (
          <article key={page.id} className="board-card">
            <span className="board-card-preview">{page.thumbnail ? <img src={page.thumbnail} alt="" /> : <span className="muted">בלי תמונה</span>}</span>
            <div className="board-card-body">
              {page.name && <h3>{page.name}</h3>}
              <p className="muted small">{daysLeft(deletedAt)}</p>
              <button className="btn small primary" onClick={() => onRestore(page.id)}><Icon name="undo" size={16} /> החזר לשיעור</button>
            </div>
          </article>
        ))}
      </div>
    </Modal>
  );
}
