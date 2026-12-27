import { useEffect, useRef, useState } from "react";
import { getBoard, type BoardMeta } from "../storage/db";
import { tagsOf } from "../storage/tags";
import { toast } from "../ui/dialogs";
import { Modal } from "../ui/Modal";
import { formatDate } from "./LessonGrid";

/** Chooses which lessons of a student go into one PDF, from the first lesson to the last. */
export function NotebookDialog({ student, lessons, onClose }: { student: string; lessons: BoardMeta[]; onClose: () => void }) {
  const list = [...lessons].sort((a, b) => a.createdAt - b.createdAt);
  const tags = tagsOf(list);
  const [chosen, setChosen] = useState(() => new Set(list.map((b) => b.id)));
  /** The lesson that is being drawn now. */
  const [at, setAt] = useState<number | null>(null);
  const work = useRef<AbortController>(null);
  useEffect(() => () => work.current?.abort(), []);

  const choose = (of: BoardMeta[]) => setChosen(new Set(of.map((b) => b.id)));
  const picked = list.filter((b) => chosen.has(b.id));
  const isExactly = (of: BoardMeta[]) => of.length === picked.length && of.every((b) => chosen.has(b.id));
  const withTag = (tag: string) => list.filter((b) => b.tags?.includes(tag));

  const save = async () => {
    setAt(0);
    const { signal } = (work.current = new AbortController());
    try {
      const { exportNotebook } = await import("../export/exportPdf"); // needs Excalidraw
      const count = await exportNotebook(`המחברת של ${student}`, picked, async (id) => (await getBoard(id))?.content, setAt, signal);
      if (!count) return;
      const empty = picked.length - count;
      toast(`${count === 1 ? "המחברת מוכנה, עם שיעור אחד." : `המחברת מוכנה, עם ${count} שיעורים.`}${empty ? ` ${empty === 1 ? "שיעור ריק אחד לא נכנס." : `${empty} שיעורים ריקים לא נכנסו.`}` : ""}`);
      onClose();
    } catch (e) {
      if (signal.aborted) return;
      toast((e as Error).message, "error");
      setAt(null);
    }
  };

  return (
    <Modal
      title={`מחברת של ${student}`}
      onClose={onClose}
      className="small-dialog"
      footer={
        <>
          <button className="btn" onClick={onClose}>ביטול</button>
          <button className="btn primary" disabled={!picked.length || at !== null} onClick={() => void save()}>
            {at !== null ? `מכין שיעור ${at + 1} מתוך ${picked.length}…` : picked.length === 1 ? "הורד PDF עם שיעור אחד" : `הורד PDF עם ${picked.length} שיעורים`}
          </button>
        </>
      }
    >
      <p className="muted small">קובץ אחד, מהשיעור הראשון לאחרון. בעמוד הראשון תוכן עניינים, ולחיצה על שורה בו מובילה לשיעור.</p>
      <div className="chips" role="group" aria-label="אילו שיעורים">
        <button className={`chip-btn ${isExactly(list) ? "on" : ""}`} aria-pressed={isExactly(list)} onClick={() => choose(list)}>כל השיעורים</button>
        {tags.map((t) => <button key={t} className={`chip-btn ${isExactly(withTag(t)) ? "on" : ""}`} aria-pressed={isExactly(withTag(t))} title={`רק השיעורים עם התגית ${t}`} onClick={() => choose(withTag(t))}>{t}</button>)}
        <button className="chip-btn" disabled={!picked.length} onClick={() => choose([])}>נקה</button>
      </div>
      <div className="notebook-lessons">
        {list.map((b) => (
          <label key={b.id} className="check-label">
            <input type="checkbox" checked={chosen.has(b.id)} onChange={(e) => choose(list.filter((x) => (x === b ? e.target.checked : chosen.has(x.id))))} />
            <span>{b.title}</span>
            <small className="muted">{[b.subject, ...(b.tags ?? []), formatDate(b.createdAt)].filter(Boolean).join(" · ")}</small>
          </label>
        ))}
      </div>
    </Modal>
  );
}
