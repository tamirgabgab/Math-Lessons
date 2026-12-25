import { useState } from "react";
import { deleteBoard, duplicateBoard, getBoard, type BoardMeta } from "../storage/db";
import { askConfirm, toast } from "../ui/dialogs";
import { Icon } from "../ui/icons";

export const formatDate = (t: number) =>
  new Date(t).toLocaleDateString("he-IL", { day: "numeric", month: "short", year: "numeric" });

/** Cards of lessons or templates, with their actions. */
export function LessonGrid({
  boards,
  showStudent = true,
  onOpen,
  onEdit,
  onUseTemplate,
  onChanged,
}: {
  boards: BoardMeta[];
  showStudent?: boolean;
  onOpen: (id: string) => void;
  onEdit: (board: BoardMeta) => void;
  onUseTemplate?: (board: BoardMeta) => void;
  onChanged: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const onDelete = async (b: BoardMeta) => {
    const kind = b.isTemplate ? "התבנית" : "השיעור";
    const ok = await askConfirm({
      title: `מחיקת ${kind} "${b.title}"`,
      message: `${b.pageCount} עמודים יימחקו, ואי אפשר לשחזר אותם בלי קובץ גיבוי.`,
      action: `מחק את ${kind}`,
      danger: true,
    });
    if (!ok) return;
    await deleteBoard(b.id);
    onChanged();
  };

  const onExportPdf = async (b: BoardMeta) => {
    setBusyId(b.id);
    try {
      const board = await getBoard(b.id);
      const { exportBoardPdf } = await import("../export/exportPdf"); // needs Excalidraw
      if (board) await exportBoardPdf(board.meta, board.content);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="board-grid">
      {boards.map((b) => (
        <article key={b.id} className={`board-card ${b.isTemplate ? "template" : ""}`}>
          <button className="board-card-preview" onClick={() => onOpen(b.id)} aria-label={`פתח את ${b.title}`}>
            {b.thumbnail ? <img src={b.thumbnail} alt="" /> : <span className="muted">לוח ריק</span>}
          </button>
          <div className="board-card-body">
            <h3 onClick={() => onOpen(b.id)}>{b.title}</h3>
            <p className="muted">{[showStudent && b.student, b.subject].filter(Boolean).join(" · ") || " "}</p>
            <p className="muted small">{b.pageCount === 1 ? "עמוד אחד" : `${b.pageCount} עמודים`} · עודכן {formatDate(b.updatedAt)}</p>
            {b.isTemplate && onUseTemplate && (
              <button className="btn small primary use-template" onClick={() => onUseTemplate(b)}>
                <Icon name="plus" size={16} /> שיעור מהתבנית
              </button>
            )}
          </div>
          <div className="board-card-actions">
            <button className="icon-btn" onClick={() => onEdit(b)} title="ערוך פרטים" aria-label="ערוך פרטים"><Icon name="edit" size={16} /></button>
            <button className="icon-btn" onClick={() => onExportPdf(b)} disabled={busyId === b.id} title="הורד PDF" aria-label="הורד PDF"><Icon name="download" size={16} /></button>
            <button className="icon-btn" onClick={() => duplicateBoard(b.id).then(onChanged)} title="שכפל" aria-label="שכפל"><Icon name="copy" size={16} /></button>
            <button className="icon-btn danger" onClick={() => onDelete(b)} title="מחק" aria-label="מחק"><Icon name="trash" size={16} /></button>
          </div>
        </article>
      ))}
    </div>
  );
}
