import { deleteBoards, untrashBoard, type BoardMeta } from "../storage/db";
import { askConfirm, toast } from "../ui/dialogs";
import { Icon } from "../ui/icons";
import { loadSetting } from "../settings";
import { daysLeft } from "./trash";

/** Lessons and templates that were deleted and can still come back. */
export function TrashList({ boards, onChanged }: { boards: BoardMeta[]; onChanged: () => void }) {
  const restore = async (b: BoardMeta) => {
    await untrashBoard(b.id);
    toast(`"${b.title}" חזר ללשונית ${b.isTemplate ? "התבניות" : "השיעורים"}.`);
    onChanged();
  };
  const remove = async (list: BoardMeta[], title: string) => {
    const ok = await askConfirm({ title, message: "אחרי זה אפשר להחזיר רק מקובץ גיבוי.", action: "מחק לצמיתות", danger: true });
    if (!ok) return;
    await deleteBoards(list.map((b) => b.id));
    onChanged();
  };

  return (
    <>
      <div className="trash-head">
        <span className="muted">מה שנמחק נשמר כאן {loadSetting("trashDays")} יום.</span>
        <button className="btn small" onClick={() => void remove(boards, boards.length === 1 ? "ריקון הסל: פריט אחד" : `ריקון הסל: ${boards.length} פריטים`)}>רוקן את הסל</button>
      </div>
      <ul className="trash-list">
        {boards.map((b) => (
          <li key={b.id}>
            <div>
              <b>{b.title}</b>
              <span className="muted small">
                {[b.isTemplate ? "תבנית" : b.student, b.pageCount === 1 ? "עמוד אחד" : `${b.pageCount} עמודים`, daysLeft(b.deletedAt!)].filter(Boolean).join(" · ")}
              </span>
            </div>
            <button className="btn small primary" onClick={() => void restore(b)}><Icon name="undo" size={16} /> החזר</button>
            <button className="icon-btn danger" onClick={() => void remove([b], `מחיקת "${b.title}" לצמיתות`)} title="מחק לצמיתות" aria-label={`מחק לצמיתות את ${b.title}`}><Icon name="trash" size={16} /></button>
          </li>
        ))}
      </ul>
    </>
  );
}
