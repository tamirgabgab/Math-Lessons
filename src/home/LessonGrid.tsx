import { useState } from "react";
import { duplicateBoard, getBoard, trashBoard, untrashBoard, type BoardMeta } from "../storage/db";
import type { TextMatch } from "../storage/searchText";
import { toast } from "../ui/dialogs";
import { Icon } from "../ui/icons";

export const formatDate = (t: number) =>
  new Date(t).toLocaleDateString("he-IL", { day: "numeric", month: "short", year: "numeric" });

/** Cards of lessons or templates, with their actions. */
export function LessonGrid({
  boards,
  matches,
  showStudent = true,
  onOpen,
  onEdit,
  onUseTemplate,
  onChanged,
}: {
  boards: BoardMeta[];
  /** Where the searched words are, for lessons that were found by what is written in them. */
  matches?: Map<string, TextMatch>;
  showStudent?: boolean;
  onOpen: (id: string, page?: number) => void;
  onEdit: (board: BoardMeta) => void;
  onUseTemplate?: (board: BoardMeta) => void;
  onChanged: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const onDelete = async (b: BoardMeta) => {
    await trashBoard(b.id);
    onChanged();
    toast(`"${b.title}" הועבר לסל המיחזור.`, "info", { label: "בטל", run: () => void untrashBoard(b.id).then(onChanged) });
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
            {b.tags && b.tags.length > 0 && <p className="chips card-tags" aria-label="תגיות">{b.tags.map((t) => <span key={t} className="chip">{t}</span>)}</p>}
            <p className="muted small">{b.pageCount === 1 ? "עמוד אחד" : `${b.pageCount} עמודים`} · עודכן {formatDate(b.updatedAt)}</p>
            {matches?.has(b.id) && (
              <button className="text-match" onClick={() => onOpen(b.id, matches.get(b.id)!.page + 1)} title="פתח בעמוד הזה">
                <b>עמוד {matches.get(b.id)!.page + 1}</b> <bdi>{matches.get(b.id)!.line}</bdi>
              </button>
            )}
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
            <button className="icon-btn danger" onClick={() => onDelete(b)} title="העבר לסל המיחזור" aria-label="מחק"><Icon name="trash" size={16} /></button>
          </div>
        </article>
      ))}
    </div>
  );
}
